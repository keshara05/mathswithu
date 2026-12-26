import React, { useState } from 'react';
import {
  Edit3,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { Student } from '../types';
import {
  buildWhatsAppUrl,
  detectCarrierHint,
  formatPhoneDisplay,
  isValidMobile,
} from '../utils/sms';

export const StudentsPage: React.FC = () => {
  const {
    state,
    selectedClassId,
    setSelectedClassId,
    addStudent,
    updateStudent,
    deleteStudent,
    openSmsPreview,
    showToast,
    setActiveTab,
  } = useApp();

  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [classId, setClassId] = useState(selectedClassId);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [parentName, setParentName] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const currentClass = state.classes.find((c) => c.id === selectedClassId);

  const students = state.students
    .filter((s) => (selectedClassId ? s.classId === selectedClassId : true))
    .filter((s) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.mobile.toLowerCase().includes(q) ||
        (s.parentName || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const openCreate = () => {
    setEditing(null);
    setClassId(selectedClassId || state.classes[0]?.id || '');
    setName('');
    setMobile('');
    setParentName('');
    setNote('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (stu: Student) => {
    setEditing(stu);
    setClassId(stu.classId);
    setName(stu.name);
    setMobile(stu.mobile);
    setParentName(stu.parentName || '');
    setNote(stu.note || '');
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classId) {
      setError('Please select a class.');
      return;
    }
    if (!name.trim()) {
      setError('Please enter the student name.');
      return;
    }
    if (!isValidMobile(mobile)) {
      setError('Please enter a valid mobile number (e.g. 071 234 5678).');
      return;
    }

    if (editing) {
      updateStudent(editing.id, { classId, name, mobile, parentName, note });
      showToast({ message: `Updated ${name.trim()}`, tone: 'success' });
    } else {
      addStudent({ classId, name, mobile, parentName, note });
      setSelectedClassId(classId);
      const targetClass = state.classes.find((c) => c.id === classId);
      if (targetClass?.whatsappGroupLink) {
        const waMsg = `Hello ${name.trim()}, welcome to ${targetClass.name}! Join our WhatsApp group here: ${targetClass.whatsappGroupLink} - ${state.profile.appName}`;
        const waUrl = buildWhatsAppUrl(mobile, waMsg, state.profile.defaultCountryCode);
        showToast({
          message: `Added ${name.trim()}! Send WhatsApp group link?`,
          tone: 'success',
          actionLabel: 'Send WA Link',
          onAction: () => window.open(waUrl, '_blank', 'noopener,noreferrer'),
        });
      } else {
        showToast({ message: `Added ${name.trim()} to class`, tone: 'success' });
      }
    }
    setModalOpen(false);
  };

  const handleDelete = (stu: Student) => {
    if (window.confirm(`Remove "${stu.name}" from this class?`)) {
      deleteStudent(stu.id);
      showToast({ message: `Removed ${stu.name}`, tone: 'info' });
    }
  };

  if (state.classes.length === 0) {
    return (
      <div className="space-y-5">
        <h1 className="font-display font-extrabold text-2xl text-slate-900">Students</h1>
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="Create a class first"
          description="Add a unique mathematics class before adding students."
          action={
            <button
              type="button"
              onClick={() => setActiveTab('classes')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Go to Classes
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
          <h1 className="font-display font-extrabold text-2xl text-slate-900">Students</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {currentClass ? `${currentClass.name} · ${students.length} students` : 'Manage students and parent mobile numbers.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm shadow-indigo-200 transition-colors cursor-pointer shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Add Student
        </button>
      </div>

      {/* Filters */}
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

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or mobile number..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {students.length === 0 ? (
        <EmptyState
          icon={<UserPlus className="w-6 h-6" />}
          title="No students in this class"
          description="Add student names and their Mobitel or other mobile numbers to mark attendance and send SMS."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Add First Student
            </button>
          }
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
          {students.map((stu) => {
            const carrier = detectCarrierHint(stu.mobile);
            return (
              <div
                key={stu.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-display font-bold text-sm flex items-center justify-center shrink-0">
                    {stu.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900 text-sm truncate">{stu.name}</h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                      <span className="font-medium text-slate-700">
                        {formatPhoneDisplay(stu.mobile)}
                      </span>
                      {carrier && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600">
                          {carrier}
                        </span>
                      )}
                      {stu.parentName && <span>· Parent: {stu.parentName}</span>}
                    </div>
                    {stu.note && (
                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">{stu.note}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:shrink-0 pl-13 sm:pl-0 flex-wrap">
                  {currentClass?.whatsappGroupLink && (
                    <a
                      href={buildWhatsAppUrl(
                        stu.mobile,
                        `Hello ${stu.name}, welcome to ${currentClass.name}! Join our class WhatsApp group: ${currentClass.whatsappGroupLink} - ${state.profile.appName}`,
                        state.profile.defaultCountryCode
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors"
                      title="Send WhatsApp Group Link"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WA Link
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      openSmsPreview({
                        title: 'Quick SMS Message',
                        recipientName: stu.name,
                        phone: stu.mobile,
                        message: `Hello ${stu.parentName || stu.name}, regarding ${currentClass?.name || 'class'}: - ${state.profile.appName}`,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    SMS
                  </button>
                  <a
                    href={`tel:${stu.mobile}`}
                    className="inline-flex items-center justify-center p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                    aria-label={`Call ${stu.name}`}
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => openEdit(stu)}
                    className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                    aria-label={`Edit ${stu.name}`}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(stu)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    aria-label={`Delete ${stu.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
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
        title={editing ? 'Edit Student' : 'Add Student'}
        subtitle="Add the student's name and parent/student mobile number"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Class *</label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {state.classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Student Name *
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
              placeholder="e.g. Kasun Perera"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mobile Number (for SMS) *
            </label>
            <input
              type="tel"
              required
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value);
                setError('');
              }}
              placeholder="e.g. 071 234 5678"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {mobile && detectCarrierHint(mobile) && (
              <p className="text-[11px] font-medium text-indigo-600 mt-1">
                Detected network: {detectCarrierHint(mobile)}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Parent / Guardian Name (optional)
            </label>
            <input
              type="text"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              placeholder="e.g. Mr. Perera"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Note (optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. School or extra note"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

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
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              {editing ? 'Save Changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
