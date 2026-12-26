import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  AppState,
  AttendanceRecord,
  AttendanceStatus,
  FeeRecord,
  FeeStatus,
  NavTab,
  SmsPreviewPayload,
  SmsTemplates,
  Student,
  TeacherProfile,
  TuitionClass,
} from '../types';
import { createEmptyState, DEFAULT_PROFILE, DEFAULT_TEMPLATES } from '../data/seed';
import { generateId, loadState, saveState } from '../utils/storage';
import { getTodayISO } from '../utils/date';

const TOKEN_STORAGE_KEY = 'maths_with_u_auth_token_v1';

export type SyncStatus = 'connecting' | 'synced' | 'saving' | 'offline';

export interface AuthUser {
  username: string;
  displayName: string;
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'success' | 'info' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

interface AppContextValue {
  state: AppState;
  authLoading: boolean;
  authHasUsers: boolean;
  authUser: AuthUser | null;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  setupAccount: (
    username: string,
    password: string,
    displayName: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  retrySync: () => void;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  smsPreview: SmsPreviewPayload | null;
  openSmsPreview: (payload: SmsPreviewPayload) => void;
  closeSmsPreview: () => void;
  toast: ToastItem | null;
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: () => void;

  // Classes
  addClass: (data: Omit<TuitionClass, 'id' | 'createdAt'>) => { ok: boolean; error?: string; item?: TuitionClass };
  updateClass: (id: string, data: Partial<Omit<TuitionClass, 'id' | 'createdAt'>>) => { ok: boolean; error?: string };
  deleteClass: (id: string) => void;
  isClassNameTaken: (name: string, excludeId?: string) => boolean;

  // Students
  addStudent: (data: Omit<Student, 'id' | 'createdAt'>) => Student;
  updateStudent: (id: string, data: Partial<Omit<Student, 'id' | 'createdAt'>>) => void;
  deleteStudent: (id: string) => void;

  // Attendance
  setAttendance: (classId: string, studentId: string, date: string, status: AttendanceStatus) => AttendanceRecord;
  clearAttendance: (classId: string, studentId: string, date: string) => void;
  markAllPresent: (classId: string, date: string) => void;
  markAttendanceSmsSent: (classId: string, studentId: string, date: string) => void;

  // Fees
  setFeeStatus: (
    classId: string,
    studentId: string,
    month: string,
    status: FeeStatus,
    amountPaid: number,
    note?: string
  ) => FeeRecord;
  markFeeSmsSent: (classId: string, studentId: string, month: string) => void;
  markFeeReminded: (classId: string, studentId: string, month: string) => void;

  // Settings & Data
  updateProfile: (profile: Partial<TeacherProfile>) => void;
  updateTemplates: (templates: Partial<SmsTemplates>) => void;
  resetTemplates: () => void;
  setAutoPromptSmsOnAbsent: (val: boolean) => void;
  setAutoPromptSmsOnFeePaid: (val: boolean) => void;
  importState: (newState: AppState) => void;
  clearAllData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => {
    const saved = loadState();
    if (saved) {
      return {
        ...createEmptyState(),
        ...saved,
        profile: { ...DEFAULT_PROFILE, ...(saved.profile || {}) },
        templates: { ...DEFAULT_TEMPLATES, ...(saved.templates || {}) },
      };
    }
    return createEmptyState();
  });

  const [authToken, setAuthToken] = useState<string>(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [authLoading, setAuthLoading] = useState(true);
  const [authHasUsers, setAuthHasUsers] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedClassId, setSelectedClassId] = useState<string>(() => state.classes[0]?.id || '');
  const [smsPreview, setSmsPreview] = useState<SmsPreviewPayload | null>(null);
  const [toast, setToast] = useState<ToastItem | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('connecting');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const skipNextSyncRef = useRef(false);
  const stateRef = useRef(state);
  const tokenRef = useRef(authToken);

  useEffect(() => {
    tokenRef.current = authToken;
  }, [authToken]);

  useEffect(() => {
    stateRef.current = state;
    if (authUser) {
      saveState(state);
    }
  }, [state, authUser]);

  const authHeaders = useCallback((tokenOverride?: string): Record<string, string> => {
    const tok = tokenOverride !== undefined ? tokenOverride : tokenRef.current;
    return tok
      ? { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` }
      : { 'Content-Type': 'application/json' };
  }, []);

  const pushToCloud = useCallback(
    async (payload: AppState, tokenOverride?: string) => {
      const tok = tokenOverride !== undefined ? tokenOverride : tokenRef.current;
      if (!tok) return;
      setSyncStatus('saving');
      try {
        const res = await fetch('/api/sync', {
          method: 'PUT',
          headers: authHeaders(tok),
          body: JSON.stringify(payload),
        });
        if (res.status === 401) {
          setAuthUser(null);
          setAuthToken('');
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          return;
        }
        if (!res.ok) throw new Error('Sync failed');
        const data = (await res.json()) as { syncedAt?: string };
        setSyncStatus('synced');
        setLastSyncedAt(data.syncedAt || new Date().toISOString());
      } catch {
        setSyncStatus('offline');
      }
    },
    [authHeaders]
  );

  const loadFromCloud = useCallback(
    async (token: string) => {
      try {
        const res = await fetch('/api/bootstrap', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          setAuthUser(null);
          setAuthToken('');
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          return;
        }
        if (!res.ok) throw new Error('Bootstrap failed');
        const data = (await res.json()) as { exists: boolean; state: AppState | null };

        if (data.exists && data.state) {
          skipNextSyncRef.current = true;
          setState({
            ...createEmptyState(),
            ...data.state,
            profile: { ...DEFAULT_PROFILE, ...(data.state.profile || {}) },
            templates: { ...DEFAULT_TEMPLATES, ...(data.state.templates || {}) },
          });
          setSyncStatus('synced');
          setLastSyncedAt(new Date().toISOString());
        } else {
          skipNextSyncRef.current = true;
          const empty = createEmptyState();
          setState(empty);
          await pushToCloud(empty, token);
        }
      } catch {
        setSyncStatus('offline');
      } finally {
        hydratedRef.current = true;
      }
    },
    [pushToCloud]
  );

  const retrySync = useCallback(() => {
    void pushToCloud(stateRef.current);
  }, [pushToCloud]);

  // Check authentication status on app startup
  useEffect(() => {
    let cancelled = false;
    async function checkAuth() {
      try {
        const res = await fetch('/api/auth/status', {
          headers: tokenRef.current ? { Authorization: `Bearer ${tokenRef.current}` } : {},
        });
        if (!res.ok) throw new Error('Auth check failed');
        const data = (await res.json()) as {
          hasUsers: boolean;
          authenticated: boolean;
          user: AuthUser | null;
        };
        if (cancelled) return;
        setAuthHasUsers(data.hasUsers);
        if (data.authenticated && data.user && tokenRef.current) {
          setAuthUser(data.user);
          await loadFromCloud(tokenRef.current);
        } else {
          setAuthUser(null);
          if (!data.authenticated && tokenRef.current) {
            setAuthToken('');
            localStorage.removeItem(TOKEN_STORAGE_KEY);
          }
        }
      } catch {
        if (!cancelled) {
          setSyncStatus('offline');
        }
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    }
    void checkAuth();
    return () => {
      cancelled = true;
    };
  }, [loadFromCloud]);

  const login = useCallback(
    async (username: string, password: string) => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = (await res.json()) as { token?: string; user?: AuthUser; error?: string };
        if (!res.ok || !data.token || !data.user) {
          return { ok: false, error: data.error || 'Invalid username or password.' };
        }
        localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
        tokenRef.current = data.token;
        setAuthToken(data.token);
        setAuthUser(data.user);
        setAuthHasUsers(true);
        hydratedRef.current = false;
        await loadFromCloud(data.token);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Cannot reach server. Make sure backend is running.' };
      }
    },
    [loadFromCloud]
  );

  const setupAccount = useCallback(
    async (username: string, password: string, displayName: string) => {
      try {
        const res = await fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, displayName }),
        });
        const data = (await res.json()) as { token?: string; user?: AuthUser; error?: string };
        if (!res.ok || !data.token || !data.user) {
          return { ok: false, error: data.error || 'Failed to create account.' };
        }
        localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
        tokenRef.current = data.token;
        setAuthToken(data.token);
        setAuthUser(data.user);
        setAuthHasUsers(true);
        hydratedRef.current = false;
        await loadFromCloud(data.token);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Cannot reach server. Make sure backend is running.' };
      }
    },
    [loadFromCloud]
  );

  const logout = useCallback(async () => {
    try {
      if (tokenRef.current) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenRef.current}` },
        });
      }
    } catch {
      // Ignore network errors on logout
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    tokenRef.current = '';
    setAuthToken('');
    setAuthUser(null);
    hydratedRef.current = false;
    setActiveTab('dashboard');
  }, []);

  // Debounced sync to MongoDB Atlas whenever state changes
  useEffect(() => {
    if (!authUser || !hydratedRef.current) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void pushToCloud(state);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [state, authUser, pushToCloud]);

  // Keep selectedClassId pointing to an existing class
  useEffect(() => {
    if (state.classes.length === 0) {
      if (selectedClassId) setSelectedClassId('');
      return;
    }
    const exists = state.classes.some((c) => c.id === selectedClassId);
    if (!exists) {
      setSelectedClassId(state.classes[0].id);
    }
  }, [state.classes, selectedClassId]);

  const showToast = useCallback((item: Omit<ToastItem, 'id'>) => {
    const id = generateId('toast');
    setToast({ ...item, id });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((curr) => (curr?.id === toast.id ? null : curr));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const isClassNameTaken = useCallback(
    (name: string, excludeId?: string) => {
      const normalized = name.trim().toLowerCase();
      if (!normalized) return false;
      return state.classes.some(
        (c) => c.id !== excludeId && c.name.trim().toLowerCase() === normalized
      );
    },
    [state.classes]
  );

  const addClass = useCallback(
    (data: Omit<TuitionClass, 'id' | 'createdAt'>) => {
      const trimmed = data.name.trim();
      if (!trimmed) {
        return { ok: false, error: 'Please enter a class name.' };
      }
      if (state.classes.some((c) => c.name.trim().toLowerCase() === trimmed.toLowerCase())) {
        return {
          ok: false,
          error: `A class named "${trimmed}" already exists. Class names must be unique.`,
        };
      }
      const item: TuitionClass = {
        ...data,
        name: trimmed,
        grade: data.grade.trim(),
        schedule: data.schedule.trim(),
        id: generateId('cls'),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, classes: [item, ...prev.classes] }));
      setSelectedClassId(item.id);
      return { ok: true, item };
    },
    [state.classes]
  );

  const updateClass = useCallback(
    (id: string, data: Partial<Omit<TuitionClass, 'id' | 'createdAt'>>) => {
      if (data.name !== undefined) {
        const trimmed = data.name.trim();
        if (!trimmed) {
          return { ok: false, error: 'Please enter a class name.' };
        }
        if (
          state.classes.some(
            (c) => c.id !== id && c.name.trim().toLowerCase() === trimmed.toLowerCase()
          )
        ) {
          return {
            ok: false,
            error: `A class named "${trimmed}" already exists. Please use a unique name.`,
          };
        }
      }
      setState((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === id
            ? {
                ...c,
                ...data,
                name: data.name !== undefined ? data.name.trim() : c.name,
                grade: data.grade !== undefined ? data.grade.trim() : c.grade,
                schedule: data.schedule !== undefined ? data.schedule.trim() : c.schedule,
              }
            : c
        ),
      }));
      return { ok: true };
    },
    [state.classes]
  );

  const deleteClass = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      classes: prev.classes.filter((c) => c.id !== id),
      students: prev.students.filter((s) => s.classId !== id),
      attendance: prev.attendance.filter((a) => a.classId !== id),
      fees: prev.fees.filter((f) => f.classId !== id),
    }));
  }, []);

  const addStudent = useCallback((data: Omit<Student, 'id' | 'createdAt'>) => {
    const item: Student = {
      ...data,
      name: data.name.trim(),
      mobile: data.mobile.trim(),
      parentName: data.parentName?.trim() || undefined,
      note: data.note?.trim() || undefined,
      id: generateId('stu'),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, students: [...prev.students, item] }));
    return item;
  }, []);

  const updateStudent = useCallback(
    (id: string, data: Partial<Omit<Student, 'id' | 'createdAt'>>) => {
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === id
            ? {
                ...s,
                ...data,
                name: data.name !== undefined ? data.name.trim() : s.name,
                mobile: data.mobile !== undefined ? data.mobile.trim() : s.mobile,
                parentName:
                  data.parentName !== undefined ? data.parentName.trim() || undefined : s.parentName,
                note: data.note !== undefined ? data.note.trim() || undefined : s.note,
              }
            : s
        ),
      }));
    },
    []
  );

  const deleteStudent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== id),
      attendance: prev.attendance.filter((a) => a.studentId !== id),
      fees: prev.fees.filter((f) => f.studentId !== id),
    }));
  }, []);

  const setAttendance = useCallback(
    (classId: string, studentId: string, date: string, status: AttendanceStatus): AttendanceRecord => {
      let updatedRecord: AttendanceRecord = {
        id: generateId('att'),
        classId,
        studentId,
        date,
        status,
      };
      setState((prev) => {
        const idx = prev.attendance.findIndex(
          (a) => a.classId === classId && a.studentId === studentId && a.date === date
        );
        if (idx >= 0) {
          const next = [...prev.attendance];
          updatedRecord = { ...next[idx], status };
          next[idx] = updatedRecord;
          return { ...prev, attendance: next };
        }
        return { ...prev, attendance: [...prev.attendance, updatedRecord] };
      });
      return updatedRecord;
    },
    []
  );

  const clearAttendance = useCallback((classId: string, studentId: string, date: string) => {
    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.filter(
        (a) => !(a.classId === classId && a.studentId === studentId && a.date === date)
      ),
    }));
  }, []);

  const markAllPresent = useCallback((classId: string, date: string) => {
    setState((prev) => {
      const classStudents = prev.students.filter((s) => s.classId === classId);
      const next = [...prev.attendance];
      for (const stu of classStudents) {
        const idx = next.findIndex(
          (a) => a.classId === classId && a.studentId === stu.id && a.date === date
        );
        if (idx >= 0) {
          next[idx] = { ...next[idx], status: 'present' };
        } else {
          next.push({
            id: generateId('att'),
            classId,
            studentId: stu.id,
            date,
            status: 'present',
          });
        }
      }
      return { ...prev, attendance: next };
    });
  }, []);

  const markAttendanceSmsSent = useCallback((classId: string, studentId: string, date: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.map((a) =>
        a.classId === classId && a.studentId === studentId && a.date === date
          ? { ...a, smsSentAt: nowIso }
          : a
      ),
    }));
  }, []);

  const setFeeStatus = useCallback(
    (
      classId: string,
      studentId: string,
      month: string,
      status: FeeStatus,
      amountPaid: number,
      note?: string
    ): FeeRecord => {
      const paidDate = status === 'unpaid' ? undefined : getTodayISO();
      let updated: FeeRecord = {
        id: generateId('fee'),
        classId,
        studentId,
        month,
        status,
        amountPaid: status === 'unpaid' ? 0 : amountPaid,
        paidDate,
        note,
      };
      setState((prev) => {
        const idx = prev.fees.findIndex(
          (f) => f.classId === classId && f.studentId === studentId && f.month === month
        );
        if (idx >= 0) {
          const next = [...prev.fees];
          updated = {
            ...next[idx],
            status,
            amountPaid: status === 'unpaid' ? 0 : amountPaid,
            paidDate: status === 'unpaid' ? undefined : next[idx].paidDate || paidDate,
            note: note !== undefined ? note : next[idx].note,
          };
          next[idx] = updated;
          return { ...prev, fees: next };
        }
        return { ...prev, fees: [...prev.fees, updated] };
      });
      return updated;
    },
    []
  );

  const markFeeSmsSent = useCallback((classId: string, studentId: string, month: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const idx = prev.fees.findIndex(
        (f) => f.classId === classId && f.studentId === studentId && f.month === month
      );
      if (idx >= 0) {
        const next = [...prev.fees];
        next[idx] = { ...next[idx], smsSentAt: nowIso };
        return { ...prev, fees: next };
      }
      return prev;
    });
  }, []);

  const markFeeReminded = useCallback((classId: string, studentId: string, month: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const idx = prev.fees.findIndex(
        (f) => f.classId === classId && f.studentId === studentId && f.month === month
      );
      if (idx >= 0) {
        const next = [...prev.fees];
        next[idx] = { ...next[idx], lastRemindedAt: nowIso };
        return { ...prev, fees: next };
      }
      return {
        ...prev,
        fees: [
          ...prev.fees,
          {
            id: generateId('fee'),
            classId,
            studentId,
            month,
            status: 'unpaid',
            amountPaid: 0,
            lastRemindedAt: nowIso,
          },
        ],
      };
    });
  }, []);

  const updateProfile = useCallback((profile: Partial<TeacherProfile>) => {
    setState((prev) => ({ ...prev, profile: { ...prev.profile, ...profile } }));
  }, []);

  const updateTemplates = useCallback((templates: Partial<SmsTemplates>) => {
    setState((prev) => ({ ...prev, templates: { ...prev.templates, ...templates } }));
  }, []);

  const resetTemplates = useCallback(() => {
    setState((prev) => ({ ...prev, templates: { ...DEFAULT_TEMPLATES } }));
  }, []);

  const setAutoPromptSmsOnAbsent = useCallback((val: boolean) => {
    setState((prev) => ({ ...prev, autoPromptSmsOnAbsent: val }));
  }, []);

  const setAutoPromptSmsOnFeePaid = useCallback((val: boolean) => {
    setState((prev) => ({ ...prev, autoPromptSmsOnFeePaid: val }));
  }, []);

  const importState = useCallback((newState: AppState) => {
    setState({
      ...createEmptyState(),
      ...newState,
      profile: { ...DEFAULT_PROFILE, ...(newState.profile || {}) },
      templates: { ...DEFAULT_TEMPLATES, ...(newState.templates || {}) },
    });
  }, []);

  const clearAllData = useCallback(() => {
    const empty = createEmptyState();
    setState(empty);
    setSelectedClassId('');
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      authLoading,
      authHasUsers,
      authUser,
      login,
      setupAccount,
      logout,
      syncStatus,
      lastSyncedAt,
      retrySync,
      activeTab,
      setActiveTab,
      selectedClassId,
      setSelectedClassId,
      smsPreview,
      openSmsPreview: setSmsPreview,
      closeSmsPreview: () => setSmsPreview(null),
      toast,
      showToast,
      dismissToast,
      addClass,
      updateClass,
      deleteClass,
      isClassNameTaken,
      addStudent,
      updateStudent,
      deleteStudent,
      setAttendance,
      clearAttendance,
      markAllPresent,
      markAttendanceSmsSent,
      setFeeStatus,
      markFeeSmsSent,
      markFeeReminded,
      updateProfile,
      updateTemplates,
      resetTemplates,
      setAutoPromptSmsOnAbsent,
      setAutoPromptSmsOnFeePaid,
      importState,
      clearAllData,
    }),
    [
      state,
      authLoading,
      authHasUsers,
      authUser,
      login,
      setupAccount,
      logout,
      syncStatus,
      lastSyncedAt,
      retrySync,
      activeTab,
      selectedClassId,
      smsPreview,
      toast,
      showToast,
      dismissToast,
      addClass,
      updateClass,
      deleteClass,
      isClassNameTaken,
      addStudent,
      updateStudent,
      deleteStudent,
      setAttendance,
      clearAttendance,
      markAllPresent,
      markAttendanceSmsSent,
      setFeeStatus,
      markFeeSmsSent,
      markFeeReminded,
      updateProfile,
      updateTemplates,
      resetTemplates,
      setAutoPromptSmsOnAbsent,
      setAutoPromptSmsOnFeePaid,
      importState,
      clearAllData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
