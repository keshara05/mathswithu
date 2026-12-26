import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  MessageSquare,
  Plus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Student } from '../types';
import {
  formatCurrency,
  formatMonthLabel,
  getCurrentMonthISO,
  shiftMonth,
} from '../utils/date';
import { formatPhoneDisplay, renderTemplate } from '../utils/sms';
import { downloadFeesPdf } from '../utils/pdf';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';

export const FeesPage: React.FC = () => {
  const {
    state,
    selectedClassId,
    setSelectedClassId,
    setFeeStatus,
    markFeeSmsSent,
    openSmsPreview,
    showToast,
    setActiveTab,
  } = useApp();

  const [month, setMonth] = useState(getCurrentMonthISO());
  const [partialStudent, setPartialStudent] = useState<Student | null>(null);
  const [partialAmount, setPartialAmount] = useState('');
  const [partialNote, setPartialNote] = useState('');

  const currentClass = state.classes.find((c) => c.id === selectedClassId);
  const expectedFee = currentClass?.monthlyFee || 0;

  const students = useMemo(
    () =>
      state.students
        .filter((s) => s.classId === selectedClassId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [state.students, selectedClassId]
  );

  const getFeeRecord = (studentId: string) =>
    state.fees.find(
      (f) => f.classId === selectedClassId && f.studentId === studentId && f.month === month
    );

  const buildFeeMessage = (stu: Student, status: 'paid' | 'partial' | 'unpaid', amountPaid: number) => {
    const balance = Math.max(0, expectedFee - amountPaid);
    const template =
      status === 'paid'
        ? state.templates.feePaid
        : status === 'partial'
          ? state.templates.feePartial
          : state.templates.feeReminder;

    return renderTemplate(template, {
      studentName: stu.name,
      parentName: stu.parentName || 'Parent',
      className: currentClass?.name || 'Maths class',
      month: formatMonthLabel(month),
      amount: formatCurrency(amountPaid, state.profile.currency),
      balance: formatCurrency(balance, state.profile.currency),
      teacherName: state.profile.teacherName,
      appName: state.profile.appName,
    });
  };

  const handleMarkPaid = (stu: Student) => {
    if (!currentClass) return;
    setFeeStatus(currentClass.id, stu.id, month, 'paid', expectedFee);
    const msg = buildFeeMessage(stu, 'paid', expectedFee);

    if (state.autoPromptSmsOnFeePaid) {
      openSmsPreview({
        title: 'Fee Paid Receipt SMS',
        recipientName: stu.name,
        phone: stu.mobile,
        message: msg,
        onSent: () => markFeeSmsSent(currentClass.id, stu.id, month),
      });
    } else {
      showToast({
        message: `${stu.name} marked PAID`,
        tone: 'success',
        actionLabel: 'Send SMS',
        onAction: () =>
          openSmsPreview({
            title: 'Fee Paid Receipt SMS',
            recipientName: stu.name,
            phone: stu.mobile,
            message: msg,
            onSent: () => markFeeSmsSent(currentClass.id, stu.id, month),
          }),
      });
    }
  };

  const handleMarkUnpaid = (stu: Student) => {
    if (!currentClass) return;
    setFeeStatus(currentClass.id, stu.id, month, 'unpaid', 0);
    showToast({ message: `${stu.name} marked unpaid`, tone: 'info' });
  };

  const openPartialModal = (stu: Student) => {
    const rec = getFeeRecord(stu.id);
    setPartialStudent(stu);
    setPartialAmount(rec?.amountPaid ? String(rec.amountPaid) : String(Math.round(expectedFee / 2)));
    setPartialNote(rec?.note || '');
  };

  const handleSavePartial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentClass || !partialStudent) return;
    const paid = Math.max(0, Number(partialAmount) || 0);
    const status = paid >= expectedFee ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
    setFeeStatus(currentClass.id, partialStudent.id, month, status, paid, partialNote.trim() || undefined);
    const stu = partialStudent;
    setPartialStudent(null);

    const msg = buildFeeMessage(stu, status, paid);
    showToast({
      message: `Saved ${formatCurrency(paid, state.profile.currency)} for ${stu.name}`,
      tone: 'success',
      actionLabel: 'Send SMS',
      onAction: () =>
        openSmsPreview({
          title: status === 'paid' ? 'Fee Paid Receipt SMS' : 'Partial Fee SMS',
          recipientName: stu.name,
          phone: stu.mobile,
          message: msg,
          onSent: () => markFeeSmsSent(currentClass.id, stu.id, month),
        }),
    });
  };

  const summary = students.reduce(
    (acc, stu) => {
      const rec = getFeeRecord(stu.id);
      if (rec?.status === 'paid') {
        acc.paid += 1;
        acc.collected += rec.amountPaid;
      } else if (rec?.status === 'partial') {
        acc.partial += 1;
        acc.collected += rec.amountPaid;
      } else {
        acc.unpaid += 1;
      }
      return acc;
    },
    { paid: 0, partial: 0, unpaid: 0, collected: 0 }
  );

  if (state.classes.length === 0) {
    return (
      <div className="space-y-5">
        <h1 className="font-display font-extrabold text-2xl text-slate-900">Class Fees</h1>
        <EmptyState
          icon={<CreditCard className="w-6 h-6" />}
          title="No classes available"
          description="Create a class and add students to start tracking monthly fees."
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
          <h1 className="font-display font-extrabold text-2xl text-slate-900">Class Fees</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Mark monthly payments and instantly send an SMS receipt from your phone.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {students.length > 0 && currentClass && (
            <button
              type="button"
              onClick={() => {
                downloadFeesPdf({
                  appName: state.profile.appName,
                  teacherName: state.profile.teacherName,
                  currency: state.profile.currency,
                  tuitionClass: currentClass,
                  monthISO: month,
                  students,
                  fees: state.fees,
                });
                showToast({ message: 'Class Fees PDF downloaded!', tone: 'success' });
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('reminders')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
          >
            Send Unpaid Reminders
          </button>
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
              {cls.name} ({formatCurrency(cls.monthlyFee, state.profile.currency)})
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
      </div>

      {/* Summary */}
      {students.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-emerald-200/80 p-3.5">
            <p className="font-display font-extrabold text-xl text-emerald-600">{summary.paid}</p>
            <p className="text-xs text-slate-500">Paid</p>
          </div>
          <div className="bg-white rounded-xl border border-amber-200/80 p-3.5">
            <p className="font-display font-extrabold text-xl text-amber-600">{summary.partial}</p>
            <p className="text-xs text-slate-500">Partial</p>
          </div>
          <div className="bg-white rounded-xl border border-rose-200/80 p-3.5">
            <p className="font-display font-extrabold text-xl text-rose-600">{summary.unpaid}</p>
            <p className="text-xs text-slate-500">Unpaid</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-3.5">
            <p className="font-display font-extrabold text-lg text-slate-900 truncate">
              {formatCurrency(summary.collected, state.profile.currency)}
            </p>
            <p className="text-xs text-slate-500">Collected</p>
          </div>
        </div>
      )}

      {/* Student Fee List */}
      {students.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="w-6 h-6" />}
          title="No students in this class"
          description="Add students to start recording class fees."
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
            const rec = getFeeRecord(stu.id);
            const status = rec?.status || 'unpaid';
            const paidAmount = rec?.amountPaid || 0;
            const balance = Math.max(0, expectedFee - paidAmount);

            return (
              <div
                key={stu.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-slate-900 text-sm">{stu.name}</h3>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                        status === 'paid'
                          ? 'bg-emerald-100 text-emerald-700'
                          : status === 'partial'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {status}
                    </span>
                    {rec?.smsSentAt && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                        Receipt sent
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {formatPhoneDisplay(stu.mobile)}
                    {status === 'paid' && ` · Paid ${formatCurrency(paidAmount, state.profile.currency)}`}
                    {status === 'partial' &&
                      ` · Paid ${formatCurrency(paidAmount, state.profile.currency)} (Balance ${formatCurrency(balance, state.profile.currency)})`}
                    {status === 'unpaid' && ` · Due ${formatCurrency(expectedFee, state.profile.currency)}`}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleMarkPaid(stu)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                      status === 'paid'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    Paid
                  </button>
                  <button
                    type="button"
                    onClick={() => openPartialModal(stu)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                      status === 'partial'
                        ? 'bg-amber-500 text-white'
                        : 'bg-amber-50 hover:bg-amber-100 text-amber-800'
                    }`}
                  >
                    Partial
                  </button>
                  {status !== 'unpaid' && (
                    <button
                      type="button"
                      onClick={() => handleMarkUnpaid(stu)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer transition-colors"
                    >
                      Unpaid
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      openSmsPreview({
                        title:
                          status === 'paid'
                            ? 'Fee Paid Receipt SMS'
                            : status === 'partial'
                              ? 'Partial Fee SMS'
                              : 'Fee Reminder SMS',
                        recipientName: stu.name,
                        phone: stu.mobile,
                        message: buildFeeMessage(stu, status, paidAmount),
                        onSent: () => {
                          if (currentClass && status !== 'unpaid') {
                            markFeeSmsSent(currentClass.id, stu.id, month);
                          }
                        },
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer transition-colors"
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

      {/* Partial Fee Modal */}
      <Modal
        open={Boolean(partialStudent)}
        onClose={() => setPartialStudent(null)}
        title="Record Partial / Custom Fee"
        subtitle={
          partialStudent
            ? `${partialStudent.name} · Class fee: ${formatCurrency(expectedFee, state.profile.currency)}`
            : undefined
        }
      >
        <form onSubmit={handleSavePartial} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Amount Paid ({state.profile.currency})
            </label>
            <input
              type="number"
              min="0"
              required
              autoFocus
              value={partialAmount}
              onChange={(e) => setPartialAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Note (optional)
            </label>
            <input
              type="text"
              value={partialNote}
              onChange={(e) => setPartialNote(e.target.value)}
              placeholder="e.g. Will pay balance next week"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setPartialStudent(null)}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
            >
              Save Payment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
