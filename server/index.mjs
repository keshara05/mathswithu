import { app, connectDb } from './app.mjs';

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  try {
    const conn = await connectDb();
    console.log(`Connected to MongoDB Atlas database: ${conn.name}`);
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Maths with U API listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('MongoDB connection failed:', err);
    process.exit(1);
  }
}

start();
