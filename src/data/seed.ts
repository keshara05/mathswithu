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

export const SINGLISH_TEMPLATES: SmsTemplates = {
  attendancePresent:
    '{studentName} ada ({date}) {className} panthiyata sahabagi viya. - {appName}',
  attendanceAbsent:
    '{studentName} ada ({date}) {className} panthiyata nopamiyeya. Karunakara {teacherName} amathanna. - {appName}',
  attendanceLate:
    '{studentName} ada ({date}) {className} panthiyata pramadawa pamiyeya. - {appName}',
  feePaid:
    'Sthuthiyi! {studentName} ({className}) {month} masa gasthuwa {amount} labagathimi. - {appName}',
  feePartial:
    '{studentName} ({className}) {month} gasthuwen {amount} labagathimi. Ithiri mudala: {balance}. - {appName}',
  feeReminder:
    'Sihikandawima: {studentName} ge {className} ({month}) masa gasthuwa {balance} gewimata atha. - {appName}',
};

export const SINHALA_TEMPLATES: SmsTemplates = {
  attendancePresent:
    '{studentName} අද ({date}) {className} පන්තියට සහභාගී විය. - {appName}',
  attendanceAbsent:
    '{studentName} අද ({date}) {className} පන්තියට නොපැමිණියේය. කරුණාකර {teacherName} අමතන්න. - {appName}',
  attendanceLate:
    '{studentName} අද ({date}) {className} පන්තියට ප්‍රමාද වී පැමිණියේය. - {appName}',
  feePaid:
    'ස්තුතියි! {studentName} ({className}) {month} මාසික ගාස්තුව {amount} ලැබුණි. - {appName}',
  feePartial:
    '{studentName} ({className}) {month} ගාස්තුවෙන් {amount} ලැබුණි. ඉතිරි මුදල: {balance}. - {appName}',
  feeReminder:
    'සිහිකැඳවීම: {studentName} ගේ {className} ({month}) ගාස්තුව {balance} ගෙවීමට ඇත. - {appName}',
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
