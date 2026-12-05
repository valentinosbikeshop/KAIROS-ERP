'use client';

import * as React from 'react';
import { Input, type InputProps } from '@/components/ui/input';
import {
  clampAndRoundChilean,
  formatChileanNumber,
  parseChileanInputDraft,
  parseChileanNumber,
  processChileanInputChange,
  processChileanInputPaste,
  sanitizeChileanDraft,
  type ChileanInputOptions,
  type ChileanInputResolution,
} from '@/lib/chilean-number';

export {
  clampAndRoundChilean,
  parseChileanInputDraft,
  processChileanInputChange,
  processChileanInputPaste,
  sanitizeChileanDraft,
  type ChileanInputOptions,
  type ChileanInputResolution,
};

export interface ChileanNumberInputProps
  extends Omit<InputProps, 'type' | 'value' | 'defaultValue' | 'onChange'> {
  value: number | string | null | undefined;
  onValueChange: (value: number | null) => void;
  decimals?: number;
  allowNegative?: boolean;
  min?: number;
  max?: number;
  step?: number;
  emptyWhenZero?: boolean;
  onCommit?: (value: number | null) => void;
}

function toNumericOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : parseChileanNumber(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatForDisplay(
  value: number | string | null | undefined,
  decimals: number,
  emptyWhenZero: boolean
): string {
  const num = toNumericOrNull(value);
  if (num === null) return '';
  if (emptyWhenZero && num === 0) return '';
  return formatChileanNumber(num, decimals);
}

export const ChileanNumberInput = React.forwardRef<
  HTMLInputElement,
  ChileanNumberInputProps
>(
  (
    {
      value,
      onValueChange,
      decimals = 0,
      allowNegative = false,
      min,
      max,
      step,
      emptyWhenZero = false,
      onCommit,
      onFocus,
      onBlur,
      onKeyDown,
      onPaste,
      disabled,
      readOnly,
      ...props
    },
    ref
  ) => {
    const [isFocused, setIsFocused] = React.useState(false);
    const [draft, setDraft] = React.useState<string>(() =>
      formatForDisplay(value, decimals, emptyWhenZero)
    );

    React.useEffect(() => {
      if (!isFocused) {
        setDraft(formatForDisplay(value, decimals, emptyWhenZero));
      }
    }, [value, decimals, emptyWhenZero, isFocused]);

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(true);
      setDraft(formatForDisplay(value, decimals, emptyWhenZero));
      onFocus?.(e);
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
      onPaste?.(e);
      if (e.defaultPrevented || disabled || readOnly) return;

      const pastedText = e.clipboardData?.getData('text');
      if (typeof pastedText !== 'string' || pastedText.length === 0) return;

      const inputEl = e.currentTarget;
      const result = processChileanInputPaste(
        pastedText,
        draft,
        inputEl.selectionStart,
        inputEl.selectionEnd,
        { decimals, allowNegative, min, max }
      );

      e.preventDefault();
      if (!result) return;

      setDraft(result.draft);
      if (result.mode === 'empty' || result.value !== null) {
        onValueChange(result.value);
      }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const result = processChileanInputChange(e.target.value, {
        decimals,
        allowNegative,
        min,
        max,
      });
      setDraft(result.draft);

      if (result.mode === 'empty') {
        onValueChange(null);
        return;
      }

      if (result.value !== null) {
        onValueChange(result.value);
      }
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(false);
      const trimmed = draft.trim();
      let finalVal: number | null = null;

      if (trimmed !== '' && trimmed !== '-') {
        const parsed = parseChileanInputDraft(trimmed, decimals);
        if (Number.isFinite(parsed)) {
          let adjusted = parsed;
          if (!allowNegative && adjusted < 0) adjusted = 0;
          finalVal = clampAndRoundChilean(adjusted, decimals, min, max);
        }
      }

      const currentNum = toNumericOrNull(value);
      if (finalVal !== currentNum) {
        onValueChange(finalVal);
      }

      setDraft(formatForDisplay(finalVal, decimals, emptyWhenZero));
      onCommit?.(finalVal);
      onBlur?.(e);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!disabled && !readOnly && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const defaultStep =
          step ?? (decimals === 0 ? 1 : Number((1 / Math.pow(10, decimals)).toFixed(decimals)));
        const delta = e.key === 'ArrowUp' ? defaultStep : -defaultStep;
        const current = parseChileanInputDraft(draft, decimals);
        const base = Number.isFinite(current) ? current : (toNumericOrNull(value) ?? 0);
        let next = base + delta;
        if (!allowNegative && next < 0) next = 0;
        const clamped = clampAndRoundChilean(next, decimals, min, max);
        setDraft(formatForDisplay(clamped, decimals, emptyWhenZero));
        onValueChange(clamped);
      }
      onKeyDown?.(e);
    };

    return (
      <Input
        ref={ref}
        type="text"
        inputMode={decimals > 0 ? 'decimal' : 'numeric'}
        value={isFocused ? draft : formatForDisplay(value, decimals, emptyWhenZero)}
        onFocus={handleFocus}
        onPaste={handlePaste}
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        readOnly={readOnly}
        {...props}
      />
    );
  }
);

ChileanNumberInput.displayName = 'ChileanNumberInput';
