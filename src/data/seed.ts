import { AppState, SmsTemplates, TeacherProfile } from '../types';

export const DEFAULT_PROFILE: TeacherProfile = {
  appName: 'Maths with U',
  teacherName: 'Uditha Sir',
  contactNumber: '071 000 0000',
  currency: 'Rs.',
  defaultCountryCode: '+94',
};

export const DEFAULT_TEMPLATES: SmsTemplates = {
  attendancePresent:
    'Dear Parent, {studentName} attended {className} on {date}. - {appName}',
  attendanceAbsent:
    'Dear Parent, {studentName} was ABSENT for {className} on {date}. Please contact {teacherName}. - {appName}',
  attendanceLate:
    'Dear Parent, {studentName} arrived late to {className} on {date}. - {appName}',
  feePaid:
    'Thank you! Class fee {amount} for {studentName} ({className}) for {month} is received. - {appName}',
  feePartial:
    'Received {amount} (partial fee) for {studentName} ({className}) for {month}. Balance due: {balance}. - {appName}',
  feeReminder:
    'Friendly reminder: {studentName} class fee ({balance}) for {className} ({month}) is pending. Please settle soon. Thank you! - {appName}',
};

export const CLASS_COLORS = [
  '#4f46e5', // indigo
  '#0ea5e9', // sky
  '#10b981', // emerald
  '#8b5cf6', // violet
  '#f59e0b', // amber
  '#ec4899', // pink
  '#14b8a6', // teal
  '#f97316', // orange
];

export function createEmptyState(): AppState {
  return {
    profile: { ...DEFAULT_PROFILE },
    templates: { ...DEFAULT_TEMPLATES },
    autoPromptSmsOnAbsent: true,
    autoPromptSmsOnFeePaid: true,
    classes: [],
    students: [],
    attendance: [],
    fees: [],
  };
}
