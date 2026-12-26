import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  MessageSquare,
  Send,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatCurrency,
  formatDateTimeShort,
  formatMonthLabel,
  getCurrentMonthISO,
  shiftMonth,
} from '../utils/date';
import { formatPhoneDisplay, openNativeSms, renderTemplate } from '../utils/sms';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';

interface PendingItem {
  studentId: string;
  name: string;
  mobile: string;
  parentName?: string;
  classId: string;
  className: string;
  monthlyFee: number;
  amountPaid: number;
  balance: number;
  status: 'unpaid' | 'partial';
  lastRemindedAt?: string;
}

export const RemindersPage: React.FC = () => {
  const { state, markFeeReminded, openSmsPreview, showToast } = useApp();
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [classFilter, setClassFilter] = useState('all');
  const [onlyUnreminded, setOnlyUnreminded] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [queueIndex, setQueueIndex] = useState(0);

  const pendingList = useMemo<PendingItem[]>(() => {
    const items: PendingItem[] = [];
    for (const stu of state.students) {
      if (classFilter !== 'all' && stu.classId !== classFilter) continue;
      const cls = state.classes.find((c) => c.id === stu.classId);
      if (!cls) continue;
      const rec = state.fees.find(
        (f) => f.classId === cls.id && f.studentId === stu.id && f.month === month
      );
      if (rec?.status === 'paid') continue;

      const paid = rec?.amountPaid || 0;
      const balance = Math.max(0, cls.monthlyFee - paid);
      if (onlyUnreminded && rec?.lastRemindedAt) continue;

      items.push({
        studentId: stu.id,
        name: stu.name,
        mobile: stu.mobile,
        parentName: stu.parentName,
        classId: cls.id,
        className: cls.name,
        monthlyFee: cls.monthlyFee,
        amountPaid: paid,
        balance,
        status: rec?.status === 'partial' ? 'partial' : 'unpaid',
        lastRemindedAt: rec?.lastRemindedAt,
      });
    }
    return items.sort((a, b) => a.className.localeCompare(b.className) || a.name.localeCompare(b.name));
  }, [state.students, state.classes, state.fees, classFilter, month, onlyUnreminded]);

  const totalPendingAmount = pendingList.reduce((sum, item) => sum + item.balance, 0);

  const buildReminderMessage = (item: PendingItem) =>
    renderTemplate(state.templates.feeReminder, {
      studentName: item.name,
      parentName: item.parentName || 'Parent',
      className: item.className,
      month: formatMonthLabel(month),
      amount: formatCurrency(item.amountPaid, state.profile.currency),
      balance: formatCurrency(item.balance, state.profile.currency),
      teacherName: state.profile.teacherName,
      appName: state.profile.appName,
    });

  const handleCopyNumbers = async () => {
    const uniqueNumbers = Array.from(new Set(pendingList.map((p) => p.mobile)));
    if (uniqueNumbers.length === 0) return;
    try {
      await navigator.clipboard.writeText(uniqueNumbers.join(', '));
      showToast({
        message: `Copied ${uniqueNumbers.length} mobile number(s)`,
        tone: 'success',
      });
    } catch {
      showToast({ message: 'Could not copy numbers.', tone: 'error' });
    }
  };

  const currentQueueItem = pendingList[queueIndex];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-slate-900">Fee Reminders</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Quickly remind unpaid students using your phone SIM SMS package (Mobitel / etc.).
          </p>
        </div>

        {pendingList.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyNumbers}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Numbers
            </button>
            <button
              type="button"
              onClick={() => {
                setQueueIndex(0);
                setQueueOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm shadow-indigo-200 cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              Start Reminder Queue ({pendingList.length})
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="all">All Classes</option>
          {state.classes.map((cls) => (
            <option key={cls.id} value={cls.id}>
              {cls.name}
            </option>
          ))}
        </select>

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

        <label className="flex items-center gap-2.5 rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyUnreminded}
            onChange={(e) => setOnlyUnreminded(e.target.checked)}
            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
          />
          Hide already reminded
        </label>
      </div>

      {/* Summary Banner */}
      {pendingList.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display font-bold text-amber-950 text-sm">
                {pendingList.length} pending {pendingList.length === 1 ? 'student' : 'students'} for{' '}
                {formatMonthLabel(month)}
              </p>
              <p className="text-xs text-amber-800/80">
                Use Reminder Queue to tap through each student smoothly with your SIM SMS package.
              </p>
            </div>
          </div>
          <p className="font-display font-extrabold text-amber-900 text-lg shrink-0">
            {formatCurrency(totalPendingAmount, state.profile.currency)} due
          </p>
        </div>
      )}

      {/* Pending List */}
      {pendingList.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />}
          title="All caught up!"
          description={`No pending fee reminders found for ${formatMonthLabel(month)}.`}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {pendingList.map((item) => (
            <div
              key={`${item.classId}_${item.studentId}`}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-slate-50/60 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold text-slate-900 text-sm">{item.name}</h3>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      item.status === 'partial'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {item.status}
                  </span>
                  {item.lastRemindedAt && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                      Reminded {formatDateTimeShort(item.lastRemindedAt)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {item.className} · {formatPhoneDisplay(item.mobile)}
                </p>
                <p className="text-xs font-semibold text-slate-700 mt-1">
                  Balance due: {formatCurrency(item.balance, state.profile.currency)}
                </p>
              </div>

              <div className="flex items-center gap-2 sm:shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    openSmsPreview({
                      title: 'Class Fee Reminder SMS',
                      recipientName: item.name,
                      phone: item.mobile,
                      message: buildReminderMessage(item),
                      onSent: () => markFeeReminded(item.classId, item.studentId, month),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Send Reminder SMS
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Guided Reminder Queue Modal */}
      <Modal
        open={queueOpen && Boolean(currentQueueItem)}
        onClose={() => setQueueOpen(false)}
        title="Fee Reminder Queue"
        subtitle={`${queueIndex + 1} of ${pendingList.length} · ${formatMonthLabel(month)}`}
      >
        {currentQueueItem && (
          <div className="space-y-4">
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all"
                style={{ width: `${((queueIndex + 1) / pendingList.length) * 100}%` }}
              />
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display font-bold text-slate-900 text-base">
                    {currentQueueItem.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{currentQueueItem.className}</p>
                </div>
                <span className="font-display font-extrabold text-amber-700 text-sm">
                  {formatCurrency(currentQueueItem.balance, state.profile.currency)}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-700 mt-2">
                {formatPhoneDisplay(currentQueueItem.mobile)}
              </p>
              <div className="mt-3 text-xs text-slate-600 bg-white rounded-lg p-3 border border-slate-200 whitespace-pre-wrap">
                {buildReminderMessage(currentQueueItem)}
              </div>
            </div>

            <p className="text-xs text-slate-500">
              1) Tap <strong>Open SMS App</strong> & send with your Mobitel SIM. 2) Come back and tap{' '}
              <strong>Next Student</strong>.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  openNativeSms(
                    currentQueueItem.mobile,
                    buildReminderMessage(currentQueueItem),
                    state.profile.defaultCountryCode
                  );
                  markFeeReminded(currentQueueItem.classId, currentQueueItem.studentId, month);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Open SMS App
              </button>
              <button
                type="button"
                onClick={() => {
                  if (queueIndex + 1 < pendingList.length) {
                    setQueueIndex(queueIndex + 1);
                  } else {
                    setQueueOpen(false);
                    showToast({ message: 'All reminders in queue completed!', tone: 'success' });
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
              >
                {queueIndex + 1 < pendingList.length ? 'Next Student' : 'Finish Queue'}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
