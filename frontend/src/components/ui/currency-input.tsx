import * as React from 'react';
import { Input } from './input';
import { cn } from '@/lib/utils';
import {
  formatCurrencyInput,
  formatCurrencyOnBlur,
  parseCurrencyInput,
} from '@/utils/currency';

export interface CurrencyInputProps
  extends Omit<
    React.ComponentProps<'input'>,
    'value' | 'onChange' | 'type' | 'defaultValue'
  > {
  value: number | string | null | undefined;
  onValueChange: (value: number | '') => void;
  showPrefix?: boolean;
}

export const CurrencyInput = React.forwardRef<HTMLInputElement, CurrencyInputProps>(
  (
    {
      value,
      onValueChange,
      onBlur,
      onFocus,
      className,
      placeholder = '0.00',
      showPrefix = true,
      ...props
    },
    ref,
  ) => {
    const [displayValue, setDisplayValue] = React.useState<string>(() =>
      formatCurrencyOnBlur(value),
    );
    const isFocusedRef = React.useRef(false);

    // Sync display value when external value changes (e.g. form.reset in edit/create mode)
    React.useEffect(() => {
      if (!isFocusedRef.current) {
        setDisplayValue(formatCurrencyOnBlur(value));
      }
    }, [value]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const inputEl = e.target;
      const raw = inputEl.value;

      // If user deleted the last integer digit leaving only ".00", clear the field
      if (!raw || raw === '.00' || raw === ',00') {
        setDisplayValue('');
        onValueChange('');
        return;
      }

      const selectionEnd = inputEl.selectionEnd ?? raw.length;
      const digitsBeforeCaret = raw
        .slice(0, selectionEnd)
        .replace(/[^0-9.]/g, '').length;

      const baseFormatted = formatCurrencyInput(raw);
      let formatted = '';
      if (baseFormatted) {
        if (baseFormatted.includes('.')) {
          const [intPart, decPart = ''] = baseFormatted.split('.');
          formatted = `${intPart}.${decPart.padEnd(2, '0')}`;
        } else {
          formatted = `${baseFormatted}.00`;
        }
      }
      const numeric = parseCurrencyInput(formatted);

      setDisplayValue(formatted);
      onValueChange(numeric);

      // Restore caret smoothly after inserting/removing thousands commas
      requestAnimationFrame(() => {
        if (!isFocusedRef.current) return;
        let seen = 0;
        let nextCaret = formatted.length;
        for (let i = 0; i < formatted.length; i++) {
          if (/[0-9.]/.test(formatted[i])) {
            seen++;
          }
          if (seen === digitsBeforeCaret) {
            nextCaret = i + 1;
            break;
          }
        }
        if (digitsBeforeCaret === 0) nextCaret = 0;
        try {
          inputEl.setSelectionRange(nextCaret, nextCaret);
        } catch {
          // Ignore if input is no longer selectable
        }
      });
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if ((e.key === '.' || e.key === ',') && displayValue.includes('.')) {
        e.preventDefault();
        const dotIndex = displayValue.indexOf('.');
        e.currentTarget.setSelectionRange(dotIndex + 1, displayValue.length);
      }
      props.onKeyDown?.(e);
    };

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      isFocusedRef.current = true;
      e.target.select();
      onFocus?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      isFocusedRef.current = false;
      const numeric = parseCurrencyInput(displayValue);
      setDisplayValue(formatCurrencyOnBlur(numeric));
      onValueChange(numeric);
      onBlur?.(e);
    };

    return (
      <div className="relative w-full">
        {showPrefix && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
            $
          </span>
        )}
        <Input
          ref={ref}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          value={displayValue}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          onBlur={handleBlur}
          className={cn(
            'font-mono tabular-nums',
            showPrefix && 'pl-7',
            className,
          )}
          {...props}
        />
      </div>
    );
  },
);
CurrencyInput.displayName = 'CurrencyInput';
