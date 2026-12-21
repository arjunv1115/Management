import { create } from 'zustand';
import { isSimulateFailureEnabled, setSimulateFailureEnabled } from '@/api/mock/errors';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

interface UIState {
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  simulateApiFailure: boolean;
  toasts: ToastMessage[];
  toggleSidebar: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  toggleSimulateApiFailure: () => void;
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  removeToast: (id: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  simulateApiFailure: isSimulateFailureEnabled(),
  toasts: [],
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
  toggleSimulateApiFailure: () =>
    set((s) => {
      const next = !s.simulateApiFailure;
      setSimulateFailureEnabled(next);
      return { simulateApiFailure: next };
    }),
  addToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
