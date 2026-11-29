import React from 'react';
import { formatRupiah } from '../utils/formatters';

const PRESET_AMOUNTS = [10000, 20000, 50000, 100000, 200000, 500000];

export default function AmountInput({
  value,
  onChange,
  presets = PRESET_AMOUNTS,
  min = 1000,
  max,
  label = 'Nominal Transaksi',
  error,
}) {
  const handleChange = (e) => {
    // Only numbers
    const raw = e.target.value.replace(/\D/g, '');
    const num = raw === '' ? '' : parseInt(raw, 10);
    onChange(num);
  };

  const handlePreset = (val) => {
    onChange(val);
  };

  const formattedDisplay = value ? new Intl.NumberFormat('id-ID').format(value) : '';

  return (
    <div className="w-full">
      {label && (
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
          {label}
        </label>
      )}

      <div className="relative flex items-center bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl px-4 py-3 shadow-inner focus-within:ring-2 focus-within:ring-teal-500/20 focus-within:border-teal-500 transition-all">
        <span className="text-xl font-bold text-teal-600 dark:text-teal-400 mr-2 select-none">
          Rp
        </span>
        <input
          type="text"
          inputMode="numeric"
          placeholder="0"
          value={formattedDisplay}
          onChange={handleChange}
          className="w-full bg-transparent text-2xl font-extrabold text-slate-900 dark:text-white placeholder-slate-300 dark:placeholder-slate-600 focus:outline-none"
        />
        {value > 0 && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ml-2 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            Reset
          </button>
        )}
      </div>

      {min && value > 0 && value < min && (
        <p className="mt-1.5 text-xs text-rose-500 font-medium">
          Minimal nominal adalah {formatRupiah(min)}
        </p>
      )}
      {max && value > max && (
        <p className="mt-1.5 text-xs text-rose-500 font-medium">
          Maksimal nominal adalah {formatRupiah(max)}
        </p>
      )}
      {error && <p className="mt-1.5 text-xs text-rose-500 font-medium">{error}</p>}

      {presets && presets.length > 0 && (
        <div className="mt-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-2 font-medium">Pilihan Cepat:</p>
          <div className="grid grid-cols-3 gap-2">
            {presets.map((preset) => {
              const active = Number(value) === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePreset(preset)}
                  className={`py-2 px-3 text-xs font-semibold rounded-xl border transition-all ${
                    active
                      ? 'bg-teal-500 text-white border-teal-500 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-teal-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {formatRupiah(preset)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
