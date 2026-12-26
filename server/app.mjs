import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import {
  AttendanceModel,
  FeeModel,
  SessionModel,
  SettingsModel,
  StudentModel,
  TuitionClassModel,
  UserModel,
} from './models.mjs';

let connectPromise = null;

export async function connectDb() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Missing MONGODB_URI environment variable.');
  }
  if (!connectPromise) {
    connectPromise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 10000,
        bufferCommands: false,
      })
      .then((m) => m.connection)
      .catch((err) => {
        connectPromise = null;
        throw err;
      });
  }
  return connectPromise;
}

export const app = express();

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Ensure DB connection is ready for every API request (especially on Vercel serverless)
app.use(async (_req, res, next) => {
  try {
    await connectDb();
    next();
  } catch (err) {
    console.error('MongoDB connection error:', err);
    res.status(500).json({ error: 'Database connection failed. Check MONGODB_URI env variable.' });
  }
});

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function extractToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

async function getSession(req) {
  const token = extractToken(req);
  if (!token) return null;
  return SessionModel.findOne({ token }, { _id: 0 }).lean();
}

async function requireAuth(req, res, next) {
  try {
    const session = await getSession(req);
    if (!session) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    req.user = { username: session.username, displayName: session.displayName };
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Authentication check failed.' });
  }
}

async function replaceCollection(Model, docs) {
  const incomingIds = docs.map((d) => d.id).filter(Boolean);
  if (docs.length === 0) {
    await Model.deleteMany({});
    return;
  }

  const ops = docs.map((doc) => ({
    replaceOne: {
      filter: { id: doc.id },
      replacement: doc,
      upsert: true,
    },
  }));

  await Model.bulkWrite(ops, { ordered: false });
  await Model.deleteMany({ id: { $nin: incomingIds } });
}

app.get('/api/health', (_req, res) => {
  const readyState = mongoose.connection.readyState;
  res.json({
    ok: readyState === 1,
    status: readyState === 1 ? 'connected' : 'disconnected',
    database: mongoose.connection.name || null,
  });
});

app.get('/api/auth/status', async (req, res) => {
  try {
    const userCount = await UserModel.countDocuments();
    const session = await getSession(req);
    res.json({
      hasUsers: userCount > 0,
      authenticated: Boolean(session),
      user: session ? { username: session.username, displayName: session.displayName } : null,
    });
  } catch (err) {
    console.error('GET /api/auth/status error:', err);
    res.status(500).json({ error: 'Failed to check auth status.' });
  }
});

app.post('/api/auth/setup', async (req, res) => {
  try {
    const existingCount = await UserModel.countDocuments();
    if (existingCount > 0) {
      res.status(403).json({ error: 'Account already exists. Please sign in.' });
      return;
    }

    const username = String(req.body?.username || '').trim().toLowerCase();
    const displayName = String(req.body?.displayName || '').trim() || 'Uditha Sir';
    const password = String(req.body?.password || '');

    if (username.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 characters.' });
      return;
    }
    if (password.length < 4) {
      res.status(400).json({ error: 'Password must be at least 4 characters.' });
      return;
    }

    await UserModel.create({
      username,
      displayName,
      passwordHash: hashPassword(password),
    });

    const token = crypto.randomBytes(32).toString('hex');
    await SessionModel.create({ token, username, displayName });

    res.status(201).json({
      token,
      user: { username, displayName },
    });
  } catch (err) {
    console.error('POST /api/auth/setup error:', err);
    res.status(500).json({ error: 'Failed to create teacher account.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      res.status(400).json({ error: 'Please enter both username and password.' });
      return;
    }

    const user = await UserModel.findOne({ username }).lean();
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    await SessionModel.create({
      token,
      username: user.username,
      displayName: user.displayName,
    });

    res.json({
      token,
      user: { username: user.username, displayName: user.displayName },
    });
  } catch (err) {
    console.error('POST /api/auth/login error:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    const token = extractToken(req);
    if (token) {
      await SessionModel.deleteOne({ token });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/auth/logout error:', err);
    res.status(500).json({ error: 'Logout failed.' });
  }
});

app.get('/api/bootstrap', requireAuth, async (_req, res) => {
  try {
    const [classes, students, attendance, fees, settings] = await Promise.all([
      TuitionClassModel.find({}, { _id: 0 }).lean(),
      StudentModel.find({}, { _id: 0 }).lean(),
      AttendanceModel.find({}, { _id: 0 }).lean(),
      FeeModel.find({}, { _id: 0 }).lean(),
      SettingsModel.findOne({ key: 'main' }, { _id: 0 }).lean(),
    ]);

    const hasData =
      classes.length > 0 ||
      students.length > 0 ||
      attendance.length > 0 ||
      fees.length > 0 ||
      Boolean(settings);

    if (!hasData) {
      res.json({ exists: false, state: null });
      return;
    }

    res.json({
      exists: true,
      state: {
        classes,
        students,
        attendance,
        fees,
        profile: settings?.profile || undefined,
        templates: settings?.templates || undefined,
        autoPromptSmsOnAbsent: settings?.autoPromptSmsOnAbsent ?? true,
        autoPromptSmsOnFeePaid: settings?.autoPromptSmsOnFeePaid ?? true,
      },
    });
  } catch (err) {
    console.error('GET /api/bootstrap error:', err);
    res.status(500).json({ error: 'Failed to load data from MongoDB.' });
  }
});

app.put('/api/sync', requireAuth, async (req, res) => {
  try {
    const body = req.body;
    if (!body || !Array.isArray(body.classes) || !Array.isArray(body.students)) {
      res.status(400).json({ error: 'Invalid state payload.' });
      return;
    }

    await Promise.all([
      replaceCollection(TuitionClassModel, body.classes),
      replaceCollection(StudentModel, body.students),
      replaceCollection(AttendanceModel, Array.isArray(body.attendance) ? body.attendance : []),
      replaceCollection(FeeModel, Array.isArray(body.fees) ? body.fees : []),
      SettingsModel.findOneAndUpdate(
        { key: 'main' },
        {
          $set: {
            key: 'main',
            profile: body.profile || {},
            templates: body.templates || {},
            autoPromptSmsOnAbsent: Boolean(body.autoPromptSmsOnAbsent),
            autoPromptSmsOnFeePaid: Boolean(body.autoPromptSmsOnFeePaid),
            updatedAt: new Date().toISOString(),
          },
        },
        { upsert: true, new: true }
      ),
    ]);

    res.json({ ok: true, syncedAt: new Date().toISOString() });
  } catch (err) {
    console.error('PUT /api/sync error:', err);
    res.status(500).json({ error: 'Failed to sync data to MongoDB.' });
  }
});

export default app;
