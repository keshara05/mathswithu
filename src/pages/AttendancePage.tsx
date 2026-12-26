import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCheck,
  ChevronRight,
  MessageSquare,
  Plus,
  Send,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AttendanceStatus, Student } from '../types';
import { formatDateLabel, getTodayISO } from '../utils/date';
import { formatPhoneDisplay, openNativeSms, renderTemplate } from '../utils/sms';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';

export const AttendancePage: React.FC = () => {
  const {
    state,
    selectedClassId,
    setSelectedClassId,
    setAttendance,
    markAllPresent,
    markAttendanceSmsSent,
    openSmsPreview,
    showToast,
    setActiveTab,
  } = useApp();

  const [date, setDate] = useState(getTodayISO());
  const [queueOpen, setQueueOpen] = useState(false);
  const [queueIndex, setQueueIndex] = useState(0);

  const currentClass = state.classes.find((c) => c.id === selectedClassId);

  const students = useMemo(
    () =>
      state.students
        .filter((s) => s.classId === selectedClassId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [state.students, selectedClassId]
  );

  const getRecord = (studentId: string) =>
    state.attendance.find(
      (a) => a.classId === selectedClassId && a.studentId === studentId && a.date === date
    );

  const buildMessage = (stu: Student, status: AttendanceStatus) => {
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
      date: formatDateLabel(date),
      teacherName: state.profile.teacherName,
      appName: state.profile.appName,
    });
  };

  const handleMark = (stu: Student, status: AttendanceStatus) => {
    if (!currentClass) return;
    setAttendance(currentClass.id, stu.id, date, status);

    const msg = buildMessage(stu, status);
    const sendAction = () => {
      openNativeSms(stu.mobile, msg, state.profile.defaultCountryCode);
      markAttendanceSmsSent(currentClass.id, stu.id, date);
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
            onSent: () => markAttendanceSmsSent(currentClass.id, stu.id, date),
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

  const handleQuickSms = (stu: Student, status: AttendanceStatus) => {
    if (!currentClass) return;
    const msg = buildMessage(stu, status);
    openSmsPreview({
      title: `${status.charAt(0).toUpperCase() + status.slice(1)} SMS`,
      recipientName: stu.name,
      phone: stu.mobile,
      message: msg,
      onSent: () => markAttendanceSmsSent(currentClass.id, stu.id, date),
    });
  };

  const stats = students.reduce(
    (acc, stu) => {
      const rec = getRecord(stu.id);
      if (!rec) acc.unmarked += 1;
      else acc[rec.status] += 1;
      return acc;
    },
    { present: 0, absent: 0, late: 0, unmarked: 0 }
  );

  const absentStudents = students.filter((s) => getRecord(s.id)?.status === 'absent');
  const currentQueueStudent = absentStudents[queueIndex];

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-slate-900">Attendance</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Mark Present, Absent, or Late and jump straight to your phone SMS app.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {students.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!currentClass) return;
                markAllPresent(currentClass.id, date);
                showToast({ message: 'All students marked present', tone: 'success' });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold cursor-pointer transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
              Mark All Present
            </button>
          )}
          {absentStudents.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQueueIndex(0);
                setQueueOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              Absent SMS Queue ({absentStudents.length})
            </button>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Summary Pills */}
      {students.length > 0 && (
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          <div className="bg-white rounded-xl border border-emerald-200/80 px-3 py-2.5 text-center">
            <p className="font-display font-extrabold text-lg text-emerald-600">{stats.present}</p>
            <p className="text-[11px] font-medium text-slate-500">Present</p>
          </div>
          <div className="bg-white rounded-xl border border-rose-200/80 px-3 py-2.5 text-center">
            <p className="font-display font-extrabold text-lg text-rose-600">{stats.absent}</p>
            <p className="text-[11px] font-medium text-slate-500">Absent</p>
          </div>
          <div className="bg-white rounded-xl border border-amber-200/80 px-3 py-2.5 text-center">
            <p className="font-display font-extrabold text-lg text-amber-600">{stats.late}</p>
            <p className="text-[11px] font-medium text-slate-500">Late</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-3 py-2.5 text-center">
            <p className="font-display font-extrabold text-lg text-slate-600">{stats.unmarked}</p>
            <p className="text-[11px] font-medium text-slate-500">Unmarked</p>
          </div>
        </div>
      )}

      {/* Attendance List */}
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
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {students.map((stu) => {
            const rec = getRecord(stu.id);
            const status = rec?.status;

            return (
              <div
                key={stu.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-slate-900 text-sm truncate">{stu.name}</h3>
                    {rec?.smsSentAt && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 shrink-0">
                        SMS opened
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{formatPhoneDisplay(stu.mobile)}</p>
                </div>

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
                          onClick={() => handleMark(stu, opt)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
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
                    onClick={() => handleQuickSms(stu, status || 'present')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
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
      )}

      {/* Absent SMS Queue Modal for Mobitel SMS Package */}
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
                {buildMessage(currentQueueStudent, 'absent')}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (!currentClass) return;
                  openNativeSms(
                    currentQueueStudent.mobile,
                    buildMessage(currentQueueStudent, 'absent'),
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
