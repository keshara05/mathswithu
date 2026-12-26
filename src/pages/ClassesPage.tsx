import React, { useState } from 'react';
import {
  BookOpen,
  CalendarCheck2,
  CreditCard,
  Edit3,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { CLASS_COLORS } from '../data/seed';
import { TuitionClass } from '../types';
import { formatCurrency } from '../utils/date';

export const ClassesPage: React.FC = () => {
  const {
    state,
    addClass,
    updateClass,
    deleteClass,
    isClassNameTaken,
    setSelectedClassId,
    setActiveTab,
    showToast,
  } = useApp();

  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TuitionClass | null>(null);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [schedule, setSchedule] = useState('');
  const [monthlyFee, setMonthlyFee] = useState('2000');
  const [whatsappGroupLink, setWhatsappGroupLink] = useState('');
  const [color, setColor] = useState(CLASS_COLORS[0]);
  const [error, setError] = useState('');

  const filtered = state.classes.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.grade.toLowerCase().includes(q) ||
      c.schedule.toLowerCase().includes(q)
    );
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setGrade('');
    setSchedule('');
    setMonthlyFee('2000');
    setWhatsappGroupLink('');
    setColor(CLASS_COLORS[state.classes.length % CLASS_COLORS.length]);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (cls: TuitionClass) => {
    setEditing(cls);
    setName(cls.name);
    setGrade(cls.grade);
    setSchedule(cls.schedule);
    setMonthlyFee(String(cls.monthlyFee));
    setWhatsappGroupLink(cls.whatsappGroupLink || '');
    setColor(cls.color);
    setError('');
    setModalOpen(true);
  };

  const liveDuplicate =
    name.trim().length > 0 && isClassNameTaken(name, editing?.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fee = Math.max(0, Number(monthlyFee) || 0);
    const cleanWaLink = whatsappGroupLink.trim();
    if (editing) {
      const res = updateClass(editing.id, {
        name,
        grade,
        schedule,
        monthlyFee: fee,
        color,
        whatsappGroupLink: cleanWaLink,
      });
      if (!res.ok) {
        setError(res.error || 'Could not update class.');
        return;
      }
      showToast({ message: `Updated "${name.trim()}"`, tone: 'success' });
    } else {
      const res = addClass({
        name,
        grade,
        schedule,
        monthlyFee: fee,
        color,
        whatsappGroupLink: cleanWaLink,
      });
      if (!res.ok) {
        setError(res.error || 'Could not create class.');
        return;
      }
      showToast({ message: `Created class "${name.trim()}"`, tone: 'success' });
    }
    setModalOpen(false);
  };

  const handleDelete = (cls: TuitionClass) => {
    const count = state.students.filter((s) => s.classId === cls.id).length;
    const msg =
      count > 0
        ? `Delete "${cls.name}" and its ${count} student(s), attendance, and fee records?`
        : `Delete "${cls.name}"?`;
    if (window.confirm(msg)) {
      deleteClass(cls.id);
      showToast({ message: `Deleted "${cls.name}"`, tone: 'info' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-slate-900">Classes</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Each class must have a unique name to keep attendance and fees organized.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm shadow-indigo-200 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add New Class
        </button>
      </div>

      {state.classes.length > 0 && (
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search classes by name, grade, or schedule..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title={state.classes.length === 0 ? 'No classes added yet' : 'No matching classes'}
          description={
            state.classes.length === 0
              ? 'Tap "Add New Class" to create your first tuition class with a unique name.'
              : 'Try a different search keyword.'
          }
          action={
            state.classes.length === 0 ? (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add First Class
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((cls) => {
            const stuCount = state.students.filter((s) => s.classId === cls.id).length;
            return (
              <div
                key={cls.id}
                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col justify-between hover:shadow-sm transition-shadow"
              >
                <div className="h-1.5" style={{ backgroundColor: cls.color }} />
                <div className="p-5 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 mb-2">
                        {cls.grade || 'Mathematics'}
                      </span>
                      <h3 className="font-display font-bold text-slate-900 text-base leading-snug">
                        {cls.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {cls.schedule || 'Schedule not specified'}
                      </p>
                      {cls.whatsappGroupLink && (
                        <a
                          href={cls.whatsappGroupLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full hover:bg-emerald-100"
                        >
                          WhatsApp Group Ready
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(cls)}
                        aria-label={`Edit ${cls.name}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cls)}
                        aria-label={`Delete ${cls.name}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-sm bg-slate-50 rounded-xl px-3.5 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                      <Users className="w-4 h-4 text-slate-400" />
                      {stuCount} {stuCount === 1 ? 'student' : 'students'}
                    </span>
                    <span className="font-display font-bold text-slate-900">
                      {formatCurrency(cls.monthlyFee, state.profile.currency)}/mo
                    </span>
                  </div>
                </div>

                <div className="px-5 pb-4 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setActiveTab('students');
                    }}
                    className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Students
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setActiveTab('attendance');
                    }}
                    className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
                  >
                    <CalendarCheck2 className="w-3.5 h-3.5" />
                    Attend
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setActiveTab('fees');
                    }}
                    className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    Fees
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Class' : 'Add New Class'}
        subtitle="Use a unique name (e.g., Grade 11 O/L Maths - Batch A)"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Unique Class Name *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g. 2027 A/L Combined Maths - Theory"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                liveDuplicate || error
                  ? 'border-rose-400 focus:ring-rose-500 focus:border-rose-500'
                  : 'border-slate-300 focus:ring-indigo-500 focus:border-indigo-500'
              }`}
            />
            {(liveDuplicate || error) && (
              <p className="text-xs font-medium text-rose-600 mt-1.5">
                {error || 'This class name is already in use. Please pick a unique name.'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Grade / Batch
              </label>
              <input
                type="text"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                placeholder="e.g. Grade 11"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Monthly Class Fee ({state.profile.currency})
              </label>
              <input
                type="number"
                min="0"
                step="50"
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(e.target.value)}
                placeholder="2000"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Day & Time Schedule
            </label>
            <input
              type="text"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              placeholder="e.g. Saturday 8:00 AM - 10:30 AM"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              WhatsApp Group Invite Link (optional)
            </label>
            <input
              type="url"
              value={whatsappGroupLink}
              onChange={(e) => setWhatsappGroupLink(e.target.value)}
              placeholder="https://chat.whatsapp.com/..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              When you add a student to this class, you can send this group link directly via WhatsApp.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">Card Color</label>
            <div className="flex flex-wrap gap-2.5">
              {CLASS_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Select color ${c}`}
                  className={`w-8 h-8 rounded-full transition-transform cursor-pointer ${
                    color === c ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={liveDuplicate}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-sm font-semibold shadow-sm cursor-pointer disabled:cursor-not-allowed"
            >
              {editing ? 'Save Changes' : 'Create Class'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
