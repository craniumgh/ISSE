'use client';

import { useEffect } from 'react';

interface ToastProps {
  open: boolean;
  message: string;
  type?: 'success' | 'error' | 'info' | 'warning';
  onClose: () => void;
  duration?: number;
}

export function Toast({
  open,
  message,
  type = 'info',
  onClose,
  duration = 3000,
}: ToastProps) {
  useEffect(() => {
    if (open && duration > 0) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [open, duration, onClose]);

  if (!open) return null;

  const typeStyles = {
    success: {
      bg: 'bg-green-light-7 dark:bg-green-900/20',
      border: 'border-green',
      icon: (
        <svg className="h-5 w-5 text-green" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ),
    },
    error: {
      bg: 'bg-red-light-5 dark:bg-red-900/20',
      border: 'border-red',
      icon: (
        <svg className="h-5 w-5 text-red" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      ),
    },
    warning: {
      bg: 'bg-orange-light-5 dark:bg-orange-900/20',
      border: 'border-orange',
      icon: (
        <svg className="h-5 w-5 text-orange" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      ),
    },
    info: {
      bg: 'bg-blue-light-5 dark:bg-blue-900/20',
      border: 'border-blue',
      icon: (
        <svg className="h-5 w-5 text-blue" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
  };

  const styles = typeStyles[type];

  return (
    <div className="fixed top-4 right-4 z-[999999] animate-slide-in">
      <div className={`flex items-center gap-3 rounded-lg border-l-4 ${styles.bg} ${styles.border} px-4 py-3 shadow-lg min-w-[300px] max-w-md`}>
        <div className="flex-shrink-0">
          {styles.icon}
        </div>
        <p className="flex-1 text-body-sm font-medium text-dark dark:text-white">
          {message}
        </p>
        <button
          onClick={onClose}
          className="flex-shrink-0 text-dark-4 hover:text-dark dark:text-dark-6 dark:hover:text-white"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

