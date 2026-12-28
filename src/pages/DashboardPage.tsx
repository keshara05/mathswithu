import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  BookOpen,
  CalendarCheck2,
  CreditCard,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatMonthLabel, getCurrentMonthISO, getTodayISO } from '../utils/date';
import { EmptyState } from '../components/EmptyState';

export const DashboardPage: React.FC = () => {
  const { state, setActiveTab, setSelectedClassId } = useApp();
  const [globalQuery, setGlobalQuery] = useState('');
  const today = getTodayISO();
  const currentMonth = getCurrentMonthISO();

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return null;
    const classes = state.classes.filter(
      (c) => c.name.toLowerCase().includes(q) || c.grade.toLowerCase().includes(q)
    );
    const students = state.students.filter(
      (s) => s.name.toLowerCase().includes(q) || s.mobile.toLowerCase().includes(q)
    );
    return { classes, students };
  }, [globalQuery, state.classes, state.students]);

  const totalClasses = state.classes.length;
  const totalStudents = state.students.length;

  const todayRecords = state.attendance.filter((a) => a.date === today);
  const presentToday = todayRecords.filter((a) => a.status === 'present').length;
  const absentToday = todayRecords.filter((a) => a.status === 'absent').length;

  const monthFeeStats = state.students.reduce(
    (acc, stu) => {
      const cls = state.classes.find((c) => c.id === stu.classId);
      const expected = cls?.monthlyFee || 0;
      const rec = state.fees.find(
        (f) => f.classId === stu.classId && f.studentId === stu.id && f.month === currentMonth
      );
      if (rec?.status === 'paid') {
        acc.paidCount += 1;
        acc.collected += rec.amountPaid;
      } else if (rec?.status === 'partial') {
        acc.pendingCount += 1;
        acc.collected += rec.amountPaid;
        acc.pendingAmount += Math.max(0, expected - rec.amountPaid);
      } else {
        acc.pendingCount += 1;
        acc.pendingAmount += expected;
      }
      return acc;
    },
    { paidCount: 0, pendingCount: 0, collected: 0, pendingAmount: 0 }
  );

  const openClassSection = (classId: string, tab: 'attendance' | 'fees' | 'students') => {
    setSelectedClassId(classId);
    setActiveTab(tab);
  };

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 text-white p-6 sm:p-7 shadow-lg shadow-indigo-200/70">
        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/10 blur-xl" />
        <div className="absolute -left-8 -bottom-16 w-44 h-44 rounded-full bg-amber-400/20 blur-2xl" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-indigo-100 text-xs font-semibold uppercase tracking-wider">
              {formatMonthLabel(currentMonth)}
            </p>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl mt-1">
              Welcome, {state.profile.teacherName}
            </h1>
            <p className="text-indigo-100/90 text-sm mt-1.5 max-w-xl">
              Manage your {state.profile.appName} classes, mark attendance & fees, and jump straight
              to your phone SIM SMS app to message parents.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-indigo-700 font-semibold text-sm hover:bg-indigo-50 transition-colors shadow-sm cursor-pointer"
            >
              <CalendarCheck2 className="w-4 h-4" />
              Mark Attendance
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reminders')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 font-semibold text-sm transition-colors cursor-pointer"
            >
              <BellRing className="w-4 h-4" />
              Fee Reminders
            </button>
          </div>
        </div>
      </div>

      {/* Global Search */}
      {(state.classes.length > 0 || state.students.length > 0) && (
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Search any student, mobile number, or class..."
            className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white border border-slate-200/90 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-xs"
          />
          {searchResults && (
            <div className="mt-2 rounded-2xl bg-white border border-slate-200 shadow-lg p-3 space-y-2">
              {searchResults.classes.length === 0 && searchResults.students.length === 0 ? (
                <p className="text-xs text-slate-500 px-2 py-1">No matching classes or students.</p>
              ) : (
                <>
                  {searchResults.classes.slice(0, 4).map((cls) => (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => openClassSection(cls.id, 'attendance')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 text-left cursor-pointer"
                    >
                      <span className="text-sm font-semibold text-slate-900">{cls.name}</span>
                      <span className="text-[11px] font-semibold text-indigo-600">Class →</span>
                    </button>
                  ))}
                  {searchResults.students.slice(0, 6).map((stu) => {
                    const cls = state.classes.find((c) => c.id === stu.classId);
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => openClassSection(stu.classId, 'students')}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{stu.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {cls?.name || 'Class'} · {stu.mobile}
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-600 shrink-0 ml-2">
                          Student →
                        </span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('classes')}
          className="text-left bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
            <BookOpen className="w-5 h-5" />
          </div>
          <p className="text-2xl font-display font-extrabold text-slate-900">{totalClasses}</p>
          <p className="text-xs font-medium text-slate-500 mt-0.5">Active Classes</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('students')}
          className="text-left bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 hover:border-sky-300 hover:shadow-sm transition-all cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-3">
            <Users className="w-5 h-5" />
          </div>
          <p className="text-2xl font-display font-extrabold text-slate-900">{totalStudents}</p>
          <p className="text-xs font-medium text-slate-500 mt-0.5">Total Students</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('attendance')}
          className="text-left bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 hover:border-emerald-300 hover:shadow-sm transition-all cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <CalendarCheck2 className="w-5 h-5" />
          </div>
          <p className="text-2xl font-display font-extrabold text-slate-900">{presentToday}</p>
          <p className="text-xs font-medium text-slate-500 mt-0.5">
            Present Today {absentToday > 0 ? `· ${absentToday} absent` : ''}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reminders')}
          className="text-left bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 hover:border-amber-300 hover:shadow-sm transition-all cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
            <CreditCard className="w-5 h-5" />
          </div>
          <p className="text-2xl font-display font-extrabold text-slate-900">
            {monthFeeStats.pendingCount}
          </p>
          <p className="text-xs font-medium text-slate-500 mt-0.5">
            Unpaid Fees · {formatCurrency(monthFeeStats.pendingAmount, state.profile.currency)}
          </p>
        </button>
      </div>

      {/* Collection Summary Bar */}
      {totalStudents > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display font-bold text-slate-900 text-base">
                {formatMonthLabel(currentMonth)} Fee Collection
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {monthFeeStats.paidCount} of {totalStudents} students fully paid
              </p>
            </div>
            <div className="text-right">
              <p className="text-lg font-display font-extrabold text-emerald-600">
                {formatCurrency(monthFeeStats.collected, state.profile.currency)}
              </p>
              <p className="text-[11px] text-slate-500">Collected so far</p>
            </div>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
              style={{
                width: `${totalStudents ? Math.round((monthFeeStats.paidCount / totalStudents) * 100) : 0}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Classes Quick List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-slate-900 text-lg">Your Classes</h2>
          <button
            type="button"
            onClick={() => setActiveTab('classes')}
            className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            Manage all
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {state.classes.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6" />}
            title="No classes yet"
            description="Create your first mathematics class with a unique name to start adding students."
            action={
              <button
                type="button"
                onClick={() => setActiveTab('classes')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add First Class
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.classes.map((cls) => {
              const clsStudents = state.students.filter((s) => s.classId === cls.id);
              const pending = clsStudents.filter((stu) => {
                const rec = state.fees.find(
                  (f) => f.classId === cls.id && f.studentId === stu.id && f.month === currentMonth
                );
                return !rec || rec.status !== 'paid';
              }).length;

              return (
                <div
                  key={cls.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4 hover:shadow-sm transition-shadow"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="w-3 h-3 rounded-full mt-1.5 shrink-0"
                        style={{ backgroundColor: cls.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="font-display font-bold text-slate-900 truncate">
                          {cls.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {cls.grade || 'Mathematics'} · {cls.schedule || 'Schedule not set'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 mt-4 text-xs">
                      <span className="font-semibold text-slate-700">
                        {clsStudents.length} students
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="font-semibold text-slate-700">
                        {formatCurrency(cls.monthlyFee, state.profile.currency)}/mo
                      </span>
                      {pending > 0 && (
                        <>
                          <span className="text-slate-400">•</span>
                          <span className="font-semibold text-amber-700">{pending} unpaid</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openClassSection(cls.id, 'attendance')}
                      className="px-2 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Attendance
                    </button>
                    <button
                      type="button"
                      onClick={() => openClassSection(cls.id, 'fees')}
                      className="px-2 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Fees
                    </button>
                    <button
                      type="button"
                      onClick={() => openClassSection(cls.id, 'students')}
                      className="px-2 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Students
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
