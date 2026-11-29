import React, { createContext, useContext, useCallback } from 'react';
import toast, { Toaster } from 'react-hot-toast';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const showToast = useCallback((message, type = 'success') => {
    if (type === 'error') {
      toast.error(message, {
        duration: 4000,
        className: 'dark:bg-slate-800 dark:text-slate-100 text-sm font-medium shadow-soft-lg',
      });
    } else {
      toast.success(message, {
        duration: 3500,
        className: 'dark:bg-slate-800 dark:text-slate-100 text-sm font-medium shadow-soft-lg',
      });
    }
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, toast }}>
      {children}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            borderRadius: '1rem',
            padding: '12px 16px',
            fontSize: '14px',
          },
        }}
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
