import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  Grid3X3,
  List,
  MessageSquare,
  Plus,
  Send,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AttendanceStatus, Student } from '../types';
import {
  formatDateLabel,
  formatMonthLabel,
  getCurrentMonthISO,
  getTodayISO,
  shiftMonth,
} from '../utils/date';
import { formatPhoneDisplay, openNativeSms, renderTemplate } from '../utils/sms';
import { downloadAttendancePdf } from '../utils/pdf';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';

const SLOT_COUNT = 5;

function getDefaultMonthDates(monthISO: string, existingDates: string[]): string[] {
  const uniqueExisting = Array.from(new Set(existingDates)).sort();
  if (uniqueExisting.length >= SLOT_COUNT) {
    return uniqueExisting.slice(0, SLOT_COUNT);
  }

  const [yStr, mStr] = monthISO.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

  const result = [...uniqueExisting];
  const candidates = [1, 8, 15, 22, Math.min(29, daysInMonth)].map(
    (d) => `${monthISO}-${String(d).padStart(2, '0')}`
  );

  for (const c of candidates) {
    if (result.length >= SLOT_COUNT) break;
    if (!result.includes(c)) result.push(c);
  }

  let dayCursor = 1;
  while (result.length < SLOT_COUNT && dayCursor <= daysInMonth) {
    const candidate = `${monthISO}-${String(dayCursor).padStart(2, '0')}`;
    if (!result.includes(candidate)) result.push(candidate);
    dayCursor += 1;
  }

  return result.sort();
}

export const AttendancePage: React.FC = () => {
  const {
    state,
    selectedClassId,
    setSelectedClassId,
    setAttendance,
    clearAttendance,
    markAllPresent,
    markAttendanceSmsSent,
    openSmsPreview,
    showToast,
    setActiveTab,
  } = useApp();

  const [viewMode, setViewMode] = useState<'monthly' | 'daily'>('monthly');
  const [date, setDate] = useState(getTodayISO());
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [sessionDates, setSessionDates] = useState<string[]>([]);
  const [queueOpen, setQueueOpen] = useState(false);
  const [queueIndex, setQueueIndex] = useState(0);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickIndex, setQuickIndex] = useState(0);
  const [quickDate, setQuickDate] = useState(getTodayISO());

  const currentClass = state.classes.find((c) => c.id === selectedClassId);

  const students = useMemo(
    () =>
      state.students
        .filter((s) => s.classId === selectedClassId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [state.students, selectedClassId]
  );

  // Sync the 5 session date slots whenever class or month changes
  useEffect(() => {
    const existingDates = state.attendance
      .filter((a) => a.classId === selectedClassId && a.date.startsWith(`${month}-`))
      .map((a) => a.date);
    setSessionDates(getDefaultMonthDates(month, existingDates));
  }, [selectedClassId, month, state.attendance.length]);

  const getRecord = (studentId: string, targetDate: string) =>
    state.attendance.find(
      (a) => a.classId === selectedClassId && a.studentId === studentId && a.date === targetDate
    );

  const buildMessage = (stu: Student, status: AttendanceStatus, targetDate: string) => {
    const template =
      status === 'present'
        ? state.templates.attendancePresent
        : status === 'absent'
          ? state.templates.attendanceAbsent
          : state.templates.attendanceLate;
    return renderTemplate(template, {
      studentName: stu.name,
      parentName: stu.parentName || 'Parent',
      className: currentClass?.name || 'Maths class',
      date: formatDateLabel(targetDate),
      teacherName: state.profile.teacherName,
      appName: state.profile.appName,
    });
  };

  const handleMark = (stu: Student, status: AttendanceStatus, targetDate = date) => {
    if (!currentClass) return;
    setAttendance(currentClass.id, stu.id, targetDate, status);

    const msg = buildMessage(stu, status, targetDate);
    const sendAction = () => {
      openNativeSms(stu.mobile, msg, state.profile.defaultCountryCode);
      markAttendanceSmsSent(currentClass.id, stu.id, targetDate);
    };

    if (status === 'absent' && state.autoPromptSmsOnAbsent) {
      showToast({
        message: `${stu.name} marked ABSENT`,
        tone: 'info',
        actionLabel: 'Send SMS',
        onAction: () =>
          openSmsPreview({
            title: 'Absent Attendance SMS',
            recipientName: stu.name,
            phone: stu.mobile,
            message: msg,
            onSent: () => markAttendanceSmsSent(currentClass.id, stu.id, targetDate),
          }),
      });
    } else {
      showToast({
        message: `${stu.name} marked ${status.toUpperCase()}`,
        tone: status === 'present' ? 'success' : 'info',
        actionLabel: 'SMS',
        onAction: sendAction,
      });
    }
  };

  const handleCycleCell = (stu: Student, targetDate: string) => {
    if (!currentClass) return;
    const rec = getRecord(stu.id, targetDate);
    if (!rec) {
      setAttendance(currentClass.id, stu.id, targetDate, 'present');
    } else if (rec.status === 'present') {
      setAttendance(currentClass.id, stu.id, targetDate, 'absent');
    } else if (rec.status === 'absent') {
      setAttendance(currentClass.id, stu.id, targetDate, 'late');
    } else {
      clearAttendance(currentClass.id, stu.id, targetDate);
    }
  };

  const handleQuickSms = (stu: Student, status: AttendanceStatus, targetDate = date) => {
    if (!currentClass) return;
    const msg = buildMessage(stu, status, targetDate);
    openSmsPreview({
      title: `${status.charAt(0).toUpperCase() + status.slice(1)} SMS`,
      recipientName: stu.name,
      phone: stu.mobile,
      message: msg,
      onSent: () => markAttendanceSmsSent(currentClass.id, stu.id, targetDate),
    });
  };

  const handleDownloadPdf = () => {
    if (!currentClass) return;
    downloadAttendancePdf({
      appName: state.profile.appName,
      teacherName: state.profile.teacherName,
      tuitionClass: currentClass,
      monthISO: month,
      sessionDates,
      students,
      attendance: state.attendance,
    });
    showToast({ message: 'Attendance PDF downloaded!', tone: 'success' });
  };

  const dailyStats = students.reduce(
    (acc, stu) => {
      const rec = getRecord(stu.id, date);
      if (!rec) acc.unmarked += 1;
      else acc[rec.status] += 1;
      return acc;
    },
    { present: 0, absent: 0, late: 0, unmarked: 0 }
  );

  const absentStudents = students.filter((s) => getRecord(s.id, date)?.status === 'absent');
  const currentQueueStudent = absentStudents[queueIndex];
  const currentQuickStudent = students[quickIndex];

  if (state.classes.length === 0) {
    return (
      <div className="space-y-5">
        <h1 className="font-display font-extrabold text-2xl text-slate-900">Attendance</h1>
        <EmptyState
          icon={<CalendarCheck2 className="w-6 h-6" />}
          title="No classes available"
          description="Create a class and add students first to mark attendance."
          action={
            <button
              type="button"
              onClick={() => setActiveTab('classes')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Class
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-slate-900">Attendance</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track 5 classes per month, Quick Mark one-by-one, or download PDF reports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {students.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setQuickDate(viewMode === 'daily' ? date : getTodayISO());
                  setQuickIndex(0);
                  setQuickOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm cursor-pointer transition-colors"
              >
                <Zap className="w-3.5 h-3.5" />
                Quick Mark
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* Class Selector + View Toggle */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <select
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {state.classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              {cls.name}
            </option>
          ))}
        </select>

        {viewMode === 'monthly' ? (
          <div className="flex items-center justify-between rounded-xl bg-white border border-slate-200 px-2 py-1.5">
            <button
              type="button"
              onClick={() => setMonth(shiftMonth(month, -1))}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-slate-900">{formatMonthLabel(month)}</span>
            <button
              type="button"
              onClick={() => setMonth(shiftMonth(month, 1))}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        )}

        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setViewMode('monthly')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'monthly'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            5 Classes Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'daily'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Daily + SMS
          </button>
        </div>
      </div>

      {/* Empty Students */}
      {students.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck2 className="w-6 h-6" />}
          title="No students in this class"
          description="Add students to this class before marking attendance."
          action={
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Students
            </button>
          }
        />
      ) : viewMode === 'monthly' ? (
        /* MONTHLY 5-CLASS MATRIX */
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Tap any cell to cycle: <strong className="text-emerald-600">P</strong> →{' '}
              <strong className="text-rose-600">A</strong> →{' '}
              <strong className="text-amber-600">L</strong> → Clear
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const [yStr, mStr] = month.split('-');
                  const last = sessionDates[sessionDates.length - 1];
                  const daysInMonth = new Date(Number(yStr), Number(mStr), 0).getDate();
                  let nextDay = last ? Math.min(daysInMonth, Number(last.split('-')[2]) + 1) : 1;
                  let candidate = `${month}-${String(nextDay).padStart(2, '0')}`;
                  while (sessionDates.includes(candidate) && nextDay < daysInMonth) {
                    nextDay += 1;
                    candidate = `${month}-${String(nextDay).padStart(2, '0')}`;
                  }
                  if (sessionDates.includes(candidate)) {
                    showToast({ message: 'All days in this month are already added.', tone: 'info' });
                    return;
                  }
                  setSessionDates((prev) => [...prev, candidate].sort());
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Day
              </button>
              {sessionDates.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSessionDates((prev) => prev.slice(0, -1))}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold cursor-pointer"
                >
                  − Remove Last
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-3 sm:px-4 py-3 font-semibold text-slate-700 sticky left-0 bg-slate-50 z-10 min-w-[130px] sm:min-w-[170px]">
                    Student
                  </th>
                  {sessionDates.map((d, idx) => (
                    <th key={idx} className="px-1 sm:px-2 py-2.5 text-center font-semibold text-slate-700">
                      <div className="text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                        D{idx + 1}
                      </div>
                      <label className="relative inline-flex items-center justify-center cursor-pointer">
                        <span className="text-[10px] sm:text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg px-1.5 py-1 hover:border-indigo-400 whitespace-nowrap">
                          {d.slice(5).replace('-', '/')}
                        </span>
                        <input
                          type="date"
                          value={d}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) return;
                            setSessionDates((prev) =>
                              prev.map((item, i) => (i === idx ? val : item))
                            );
                          }}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                          aria-label={`Change Day ${idx + 1} date`}
                        />
                      </label>
                    </th>
                  ))}
                  <th className="px-2 sm:px-3 py-3 text-center font-semibold text-slate-700 whitespace-nowrap text-xs">
                    P/A/L
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((stu) => {
                  let p = 0;
                  let a = 0;
                  let l = 0;
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3 sm:px-4 py-2.5 sticky left-0 bg-white z-10">
                        <p className="font-semibold text-slate-900 text-xs sm:text-sm truncate max-w-[125px] sm:max-w-[180px]">
                          {stu.name}
                        </p>
                        <p className="text-[10px] sm:text-[11px] text-slate-500">{formatPhoneDisplay(stu.mobile)}</p>
                      </td>
                      {sessionDates.map((d, idx) => {
                        const rec = getRecord(stu.id, d);
                        if (rec?.status === 'present') p += 1;
                        if (rec?.status === 'absent') a += 1;
                        if (rec?.status === 'late') l += 1;

                        const cellStyle = !rec
                          ? 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'
                          : rec.status === 'present'
                            ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                            : rec.status === 'absent'
                              ? 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700'
                              : 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600';

                        const label = !rec
                          ? '—'
                          : rec.status === 'present'
                            ? 'P'
                            : rec.status === 'absent'
                              ? 'A'
                              : 'L';

                        return (
                          <td key={`${stu.id}_${idx}`} className="px-1 sm:px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleCycleCell(stu, d)}
                              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border font-bold text-xs transition-all cursor-pointer ${cellStyle}`}
                              title={`${stu.name} on ${formatDateLabel(d)}`}
                            >
                              {label}
                            </button>
                          </td>
                        );
                      })}
                      <td className="px-2 sm:px-3 py-2.5 text-center whitespace-nowrap text-xs font-bold">
                        <span className="text-emerald-600">{p}</span>
                        <span className="text-slate-300 mx-0.5">/</span>
                        <span className="text-rose-600">{a}</span>
                        <span className="text-slate-300 mx-0.5">/</span>
                        <span className="text-amber-600">{l}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* DAILY LIST VIEW WITH INSTANT SMS */
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (!currentClass) return;
                markAllPresent(currentClass.id, date);
                showToast({ message: 'All students marked present', tone: 'success' });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold cursor-pointer transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
              Mark All Present
            </button>
            {absentStudents.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQueueIndex(0);
                  setQueueOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Absent SMS Queue ({absentStudents.length})
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            <div className="bg-white rounded-xl border border-emerald-200/80 px-3 py-2.5 text-center">
              <p className="font-display font-extrabold text-lg text-emerald-600">
                {dailyStats.present}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Present</p>
            </div>
            <div className="bg-white rounded-xl border border-rose-200/80 px-3 py-2.5 text-center">
              <p className="font-display font-extrabold text-lg text-rose-600">
                {dailyStats.absent}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Absent</p>
            </div>
            <div className="bg-white rounded-xl border border-amber-200/80 px-3 py-2.5 text-center">
              <p className="font-display font-extrabold text-lg text-amber-600">
                {dailyStats.late}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Late</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 px-3 py-2.5 text-center">
              <p className="font-display font-extrabold text-lg text-slate-600">
                {dailyStats.unmarked}
              </p>
              <p className="text-[11px] font-medium text-slate-500">Unmarked</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
            {students.map((stu) => {
              const rec = getRecord(stu.id, date);
              const status = rec?.status;

              return (
                <div
                  key={stu.id}
                  className="flex flex-wrap items-center gap-3 p-3.5 sm:px-4 hover:bg-slate-50/60 transition-colors"
                >
                  {/* Student Name & Number */}
                  <div className="min-w-[150px] sm:w-[210px] shrink-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-slate-900 text-sm truncate">{stu.name}</h3>
                      {rec?.smsSentAt && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 shrink-0">
                          SMS sent
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{formatPhoneDisplay(stu.mobile)}</p>
                  </div>

                  {/* Quick Attendance Buttons RIGHT NEXT TO student name */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
                      {(['present', 'absent', 'late'] as AttendanceStatus[]).map((opt) => {
                        const active = status === opt;
                        const activeClass =
                          opt === 'present'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : opt === 'absent'
                              ? 'bg-rose-600 text-white shadow-sm'
                              : 'bg-amber-500 text-white shadow-sm';
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleMark(stu, opt, date)}
                            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                              active ? activeClass : 'text-slate-600 hover:bg-white/70'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleQuickSms(stu, status || 'present', date)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        status === 'absent'
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                          : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      SMS
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Mark Rapid Mode Modal */}
      <Modal
        open={quickOpen && Boolean(currentQuickStudent)}
        onClose={() => setQuickOpen(false)}
        title="Quick Attendance Mark"
        subtitle={`${currentClass?.name || ''} · Student ${quickIndex + 1} of ${students.length}`}
      >
        {currentQuickStudent && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Class Date
              </label>
              <input
                type="date"
                value={quickDate}
                onChange={(e) => setQuickDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all"
                style={{ width: `${((quickIndex + 1) / students.length) * 100}%` }}
              />
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center">
              <div className="w-14 h-14 rounded-full bg-indigo-100 text-indigo-700 font-display font-extrabold text-xl flex items-center justify-center mx-auto mb-3">
                {currentQuickStudent.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <h3 className="font-display font-extrabold text-xl text-slate-900">
                {currentQuickStudent.name}
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                {formatPhoneDisplay(currentQuickStudent.mobile)}
              </p>
              {getRecord(currentQuickStudent.id, quickDate) && (
                <p className="inline-block mt-2 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 capitalize">
                  Currently: {getRecord(currentQuickStudent.id, quickDate)?.status}
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {(['present', 'absent', 'late'] as AttendanceStatus[]).map((opt) => {
                const btnStyle =
                  opt === 'present'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : opt === 'absent'
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-amber-500 hover:bg-amber-600 text-white';
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      if (!currentClass) return;
                      setAttendance(currentClass.id, currentQuickStudent.id, quickDate, opt);
                      if (quickIndex + 1 < students.length) {
                        setQuickIndex(quickIndex + 1);
                      } else {
                        setQuickOpen(false);
                        setDate(quickDate);
                        showToast({
                          message: `Quick attendance complete for ${students.length} students!`,
                          tone: 'success',
                        });
                      }
                    }}
                    className={`py-4 rounded-2xl font-display font-bold text-sm capitalize shadow-sm cursor-pointer transition-transform active:scale-95 ${btnStyle}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={quickIndex === 0}
                onClick={() => setQuickIndex(Math.max(0, quickIndex - 1))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => handleQuickSms(currentQuickStudent, 'absent', quickDate)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                SMS
              </button>
              <button
                type="button"
                onClick={() => {
                  if (quickIndex + 1 < students.length) setQuickIndex(quickIndex + 1);
                  else setQuickOpen(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Skip
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Absent SMS Queue Modal */}
      <Modal
        open={queueOpen && Boolean(currentQueueStudent)}
        onClose={() => setQueueOpen(false)}
        title="Absent SMS Queue"
        subtitle={`Student ${queueIndex + 1} of ${absentStudents.length} · ${formatDateLabel(date)}`}
      >
        {currentQueueStudent && (
          <div className="space-y-4">
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all"
                style={{ width: `${((queueIndex + 1) / absentStudents.length) * 100}%` }}
              />
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="font-display font-bold text-slate-900">{currentQueueStudent.name}</p>
              <p className="text-sm text-slate-600 mt-0.5">
                {formatPhoneDisplay(currentQueueStudent.mobile)}
              </p>
              <p className="text-xs text-slate-500 mt-3 whitespace-pre-wrap bg-white rounded-lg p-3 border border-slate-200">
                {buildMessage(currentQueueStudent, 'absent', date)}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (!currentClass) return;
                  openNativeSms(
                    currentQueueStudent.mobile,
                    buildMessage(currentQueueStudent, 'absent', date),
                    state.profile.defaultCountryCode
                  );
                  markAttendanceSmsSent(currentClass.id, currentQueueStudent.id, date);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Open SMS App
              </button>
              <button
                type="button"
                onClick={() => {
                  if (queueIndex + 1 < absentStudents.length) {
                    setQueueIndex(queueIndex + 1);
                  } else {
                    setQueueOpen(false);
                    showToast({ message: 'Finished absent SMS queue!', tone: 'success' });
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
              >
                {queueIndex + 1 < absentStudents.length ? 'Next Student' : 'Done'}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
