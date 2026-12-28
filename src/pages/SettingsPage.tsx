import React, { useRef } from 'react';
import {
  Database,
  Download,
  LogOut,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { exportStateAsJson } from '../utils/storage';
import { DEFAULT_TEMPLATES, SINGLISH_TEMPLATES, SINHALA_TEMPLATES } from '../data/seed';
import { AppState, SmsTemplates } from '../types';

const TEMPLATE_FIELDS: Array<{ key: keyof SmsTemplates; label: string; hint: string }> = [
  {
    key: 'attendancePresent',
    label: 'Attendance — Present',
    hint: 'Variables: {studentName}, {className}, {date}, {teacherName}, {appName}',
  },
  {
    key: 'attendanceAbsent',
    label: 'Attendance — Absent',
    hint: 'Variables: {studentName}, {className}, {date}, {teacherName}, {appName}',
  },
  {
    key: 'attendanceLate',
    label: 'Attendance — Late',
    hint: 'Variables: {studentName}, {className}, {date}, {teacherName}, {appName}',
  },
  {
    key: 'feePaid',
    label: 'Fee Paid Receipt',
    hint: 'Variables: {studentName}, {className}, {month}, {amount}, {appName}',
  },
  {
    key: 'feePartial',
    label: 'Partial Fee Receipt',
    hint: 'Variables: {studentName}, {className}, {month}, {amount}, {balance}, {appName}',
  },
  {
    key: 'feeReminder',
    label: 'Class Fee Reminder',
    hint: 'Variables: {studentName}, {className}, {month}, {balance}, {teacherName}, {appName}',
  },
];

export const SettingsPage: React.FC = () => {
  const {
    state,
    updateProfile,
    updateTemplates,
    resetTemplates,
    setAutoPromptSmsOnAbsent,
    setAutoPromptSmsOnFeePaid,
    importState,
    clearAllData,
    logout,
    authUser,
    showToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (!Array.isArray(parsed.classes) || !Array.isArray(parsed.students)) {
          throw new Error('Invalid backup format');
        }
        importState(parsed);
        showToast({ message: 'Backup restored successfully!', tone: 'success' });
      } catch {
        showToast({ message: 'Invalid JSON backup file.', tone: 'error' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-slate-900">Settings & SMS</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Customize your class profile, SMS templates, and backup your data safely.
        </p>
      </div>

      {/* Install as Mobile App Tip */}
      <div className="rounded-2xl bg-indigo-50 border border-indigo-200/80 p-4 flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5" />
        </div>
        <div className="text-sm">
          <p className="font-display font-bold text-indigo-950">Use as a Mobile App</p>
          <p className="text-indigo-800/85 text-xs mt-1 leading-relaxed">
            Open this site on your phone browser (Chrome on Android or Safari on iPhone) and tap{' '}
            <strong>"Add to Home Screen"</strong> or <strong>"Install App"</strong>. It works offline
            and opens your SIM SMS app directly for Mobitel SMS packages.
          </p>
        </div>
      </div>

      {/* Profile */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
        <h2 className="font-display font-bold text-slate-900 text-base">Teacher & App Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">App Name</label>
            <input
              type="text"
              value={state.profile.appName}
              onChange={(e) => updateProfile({ appName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Teacher Name</label>
            <input
              type="text"
              value={state.profile.teacherName}
              onChange={(e) => updateProfile({ teacherName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Currency Label
            </label>
            <input
              type="text"
              value={state.profile.currency}
              onChange={(e) => updateProfile({ currency: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Country Code (for SMS)
            </label>
            <input
              type="text"
              value={state.profile.defaultCountryCode}
              onChange={(e) => updateProfile({ defaultCountryCode: e.target.value })}
              placeholder="+94"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="pt-2 space-y-2.5 border-t border-slate-100">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-sm text-slate-700 font-medium">
              Show SMS prompt automatically after marking student Absent
            </span>
            <input
              type="checkbox"
              checked={state.autoPromptSmsOnAbsent}
              onChange={(e) => setAutoPromptSmsOnAbsent(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
          </label>
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-sm text-slate-700 font-medium">
              Open SMS Receipt preview immediately after marking Fee Paid
            </span>
            <input
              type="checkbox"
              checked={state.autoPromptSmsOnFeePaid}
              onChange={(e) => setAutoPromptSmsOnFeePaid(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
          </label>
        </div>
      </section>

      {/* SMS Templates */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-slate-900 text-base">SMS Templates</h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                updateTemplates(DEFAULT_TEMPLATES);
                showToast({ message: 'Switched to English SMS templates', tone: 'success' });
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold cursor-pointer"
            >
              English
            </button>
            <button
              type="button"
              onClick={() => {
                updateTemplates(SINGLISH_TEMPLATES);
                showToast({ message: 'Switched to Singlish SMS templates', tone: 'success' });
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold cursor-pointer"
            >
              Singlish
            </button>
            <button
              type="button"
              onClick={() => {
                updateTemplates(SINHALA_TEMPLATES);
                showToast({ message: 'Switched to සිංහල SMS templates', tone: 'success' });
              }}
              className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
            >
              සිංහල
            </button>
            <button
              type="button"
              onClick={() => {
                resetTemplates();
                showToast({ message: 'Reset SMS templates to default', tone: 'info' });
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-700 px-2 py-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {TEMPLATE_FIELDS.map((field) => (
            <div key={field.key}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {field.label}
              </label>
              <textarea
                rows={2}
                value={state.templates[field.key]}
                onChange={(e) => updateTemplates({ [field.key]: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">{field.hint}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Data Backup & Restore */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-indigo-600" />
          <h2 className="font-display font-bold text-slate-900 text-base">Backup & Data</h2>
        </div>
        <p className="text-xs text-slate-500">
          All data is stored privately on this device. Export a backup file occasionally so you never
          lose student records if you change phones.
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              exportStateAsJson(state);
              showToast({ message: 'Backup JSON downloaded', tone: 'success' });
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Backup
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Import Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => {
              if (window.confirm('Are you sure? This will permanently erase all classes, students, attendance, and fee records on this device.')) {
                clearAllData();
                showToast({ message: 'All data cleared', tone: 'info' });
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Clear All Data
          </button>

          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out {authUser ? `(${authUser.username})` : ''}
          </button>
        </div>
      </section>
    </div>
  );
};
