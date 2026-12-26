import mongoose from 'mongoose';

const tuitionClassSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    grade: { type: String, default: '' },
    schedule: { type: String, default: '' },
    monthlyFee: { type: Number, default: 0 },
    color: { type: String, default: '#4f46e5' },
    whatsappGroupLink: { type: String, default: '' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const studentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    classId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    parentName: { type: String, default: undefined },
    note: { type: String, default: undefined },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    classId: { type: String, required: true, index: true },
    studentId: { type: String, required: true, index: true },
    date: { type: String, required: true, index: true },
    status: { type: String, enum: ['present', 'absent', 'late'], required: true },
    smsSentAt: { type: String, default: undefined },
  },
  { versionKey: false }
);

const feeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    classId: { type: String, required: true, index: true },
    studentId: { type: String, required: true, index: true },
    month: { type: String, required: true, index: true },
    status: { type: String, enum: ['paid', 'partial', 'unpaid'], required: true },
    amountPaid: { type: Number, default: 0 },
    paidDate: { type: String, default: undefined },
    smsSentAt: { type: String, default: undefined },
    lastRemindedAt: { type: String, default: undefined },
    note: { type: String, default: undefined },
  },
  { versionKey: false }
);

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'main' },
    profile: { type: mongoose.Schema.Types.Mixed, required: true },
    templates: { type: mongoose.Schema.Types.Mixed, required: true },
    autoPromptSmsOnAbsent: { type: Boolean, default: true },
    autoPromptSmsOnFeePaid: { type: Boolean, default: true },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false }
);

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    displayName: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false }
);

const sessionSchema = new mongoose.Schema(
  {
    token: { type: String, required: true, unique: true, index: true },
    username: { type: String, required: true },
    displayName: { type: String, required: true },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 }, // 30 days
  },
  { versionKey: false }
);

export const TuitionClassModel =
  mongoose.models.TuitionClass || mongoose.model('TuitionClass', tuitionClassSchema, 'classes');

export const StudentModel =
  mongoose.models.Student || mongoose.model('Student', studentSchema, 'students');

export const AttendanceModel =
  mongoose.models.Attendance || mongoose.model('Attendance', attendanceSchema, 'attendance');

export const FeeModel =
  mongoose.models.Fee || mongoose.model('Fee', feeSchema, 'fees');

export const SettingsModel =
  mongoose.models.Settings || mongoose.model('Settings', settingsSchema, 'settings');

export const UserModel =
  mongoose.models.User || mongoose.model('User', userSchema, 'users');

export const SessionModel =
  mongoose.models.Session || mongoose.model('Session', sessionSchema, 'sessions');
