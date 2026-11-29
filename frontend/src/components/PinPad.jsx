import React, { useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Delete, Lock } from 'lucide-react';

export default function PinPad({
  pin = '',
  onChange,
  onComplete,
  error = '',
  title = 'Masukkan 6 Digit PIN',
  subtitle = 'PIN diperlukan untuk mengamankan transaksi ini',
  disabled = false,
}) {
  const handleDigit = useCallback(
    (digit) => {
      if (disabled || pin.length >= 6) return;
      const nextPin = pin + digit;
      onChange(nextPin);
      if (nextPin.length === 6 && onComplete) {
        onComplete(nextPin);
      }
    },
    [pin, disabled, onChange, onComplete]
  );

  const handleBackspace = useCallback(() => {
    if (disabled || pin.length === 0) return;
    onChange(pin.slice(0, -1));
  }, [pin, disabled, onChange]);

  // Keyboard accessibility
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (disabled) return;
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleDigit, handleBackspace, disabled]);

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'delete'];

  return (
    <div className="w-full max-w-xs mx-auto flex flex-col items-center">
      <div className="w-12 h-12 bg-teal-50 dark:bg-teal-950/70 text-teal-600 dark:text-teal-400 rounded-2xl flex items-center justify-center mb-3 shadow-inner">
        <Lock className="w-6 h-6" />
      </div>

      <h4 className="text-base font-bold text-slate-900 dark:text-white text-center">
        {title}
      </h4>
      {subtitle && (
        <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1 mb-4">
          {subtitle}
        </p>
      )}

      {/* 6 Dots Indicator */}
      <motion.div
        animate={error ? { x: [-10, 10, -8, 8, -4, 4, 0] } : {}}
        transition={{ duration: 0.4 }}
        className="flex items-center gap-4 my-4"
      >
        {[0, 1, 2, 3, 4, 5].map((idx) => {
          const filled = pin.length > idx;
          return (
            <div
              key={idx}
              className={`w-3.5 h-3.5 rounded-full transition-all duration-200 ${
                filled
                  ? 'bg-teal-600 dark:bg-teal-400 scale-125 shadow-sm'
                  : 'bg-slate-200 dark:bg-slate-700'
              }`}
            />
          );
        })}
      </motion.div>

      {error && (
        <p className="text-xs text-rose-500 font-medium text-center mb-2 px-2">
          {error}
        </p>
      )}

      {/* Number Pad Grid */}
      <div className="grid grid-cols-3 gap-3 w-full mt-2">
        {keys.map((k, index) => {
          if (k === '') {
            return <div key={`empty-${index}`} />;
          }

          if (k === 'delete') {
            return (
              <button
                key="del"
                type="button"
                onClick={handleBackspace}
                disabled={disabled || pin.length === 0}
                className="h-14 rounded-2xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 active:scale-95 transition-all"
                aria-label="Hapus Digit"
              >
                <Delete className="w-5 h-5" />
              </button>
            );
          }

          return (
            <button
              key={k}
              type="button"
              onClick={() => handleDigit(k)}
              disabled={disabled || pin.length >= 6}
              className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-800/80 hover:bg-teal-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xl font-bold shadow-sm border border-slate-200/60 dark:border-slate-700 active:scale-95 transition-all"
            >
              {k}
            </button>
          );
        })}
      </div>
    </div>
  );
}
