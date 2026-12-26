export type NavTab =
  | 'dashboard'
  | 'classes'
  | 'students'
  | 'attendance'
  | 'fees'
  | 'reminders'
  | 'settings';

export type AttendanceStatus = 'present' | 'absent' | 'late';

export type FeeStatus = 'paid' | 'partial' | 'unpaid';

export interface TuitionClass {
  id: string;
  name: string;
  grade: string;
  schedule: string;
  monthlyFee: number;
  color: string;
  whatsappGroupLink?: string;
  createdAt: string;
}

export interface Student {
  id: string;
  classId: string;
  name: string;
  mobile: string;
  parentName?: string;
  note?: string;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  classId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  smsSentAt?: string;
}

export interface FeeRecord {
  id: string;
  classId: string;
  studentId: string;
  month: string; // YYYY-MM
  status: FeeStatus;
  amountPaid: number;
  paidDate?: string; // YYYY-MM-DD
  smsSentAt?: string;
  lastRemindedAt?: string;
  note?: string;
}

export interface SmsTemplates {
  attendancePresent: string;
  attendanceAbsent: string;
  attendanceLate: string;
  feePaid: string;
  feePartial: string;
  feeReminder: string;
}

export interface TeacherProfile {
  appName: string;
  teacherName: string;
  contactNumber: string;
  currency: string;
  defaultCountryCode: string;
}

export interface AppState {
  classes: TuitionClass[];
  students: Student[];
  attendance: AttendanceRecord[];
  fees: FeeRecord[];
  templates: SmsTemplates;
  profile: TeacherProfile;
  autoPromptSmsOnAbsent: boolean;
  autoPromptSmsOnFeePaid: boolean;
}

export interface SmsPreviewPayload {
  title: string;
  recipientName: string;
  phone: string;
  message: string;
  onSent?: () => void;
}
