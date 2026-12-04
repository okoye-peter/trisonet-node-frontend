'use client';

import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { sanitizeAmount, formatAmount, significantBefore, caretFromSignificant } from '@/lib/money';

/**
 * Naira amount input: shows ₦ and thousands separators while typing (50000 -> ₦ 50,000),
 * accepts only digits and one decimal point (max 2 decimals), and keeps the caret where the user is typing.
 * `value` / `onChange` use the raw string without commas ("50000.5"); send Number(value) to the API.
 */
export function MoneyInput({
    value,
    onChange,
    className,
    id,
    placeholder = '0',
    required,
    disabled,
    'aria-describedby': describedBy,
}: {
    value: string;
    onChange: (raw: string) => void;
    className?: string;
    id?: string;
    placeholder?: string;
    required?: boolean;
    disabled?: boolean;
    'aria-describedby'?: string;
}) {
    const ref = useRef<HTMLInputElement>(null);
    const pendingCaret = useRef<number | null>(null);
    const display = formatAmount(value);

    // Put the caret back after React re-renders the reformatted text.
    useLayoutEffect(() => {
        if (pendingCaret.current !== null && ref.current && document.activeElement === ref.current) {
            ref.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
        }
        pendingCaret.current = null;
    }, [display]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const el = e.target;
        let typed = el.value;
        let caret = el.selectionStart ?? typed.length;

        // Backspace/delete on a comma only: remove the digit next to it instead, so the key isn't a no-op.
        const inputType = (e.nativeEvent as InputEvent).inputType;
        if (sanitizeAmount(typed) === value && typed.length < display.length) {
            if (inputType === 'deleteContentBackward' && caret > 0) {
                typed = typed.slice(0, caret - 1) + typed.slice(caret);
                caret -= 1;
            } else if (inputType === 'deleteContentForward') {
                typed = typed.slice(0, caret) + typed.slice(caret + 1);
            }
        }

        const raw = sanitizeAmount(typed);
        const keep = significantBefore(typed, caret);
        pendingCaret.current = caretFromSignificant(formatAmount(raw), Math.min(keep, raw.length));
        onChange(raw);
        // Same text after formatting (e.g. a rejected letter): React won't re-render, so restore the caret now.
        if (formatAmount(raw) === display) {
            requestAnimationFrame(() => {
                if (ref.current && pendingCaret.current !== null) ref.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
                pendingCaret.current = null;
            });
        }
    };

    return (
        <div className="relative">
            <span className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 font-black text-zinc-400">₦</span>
            <input
                ref={ref}
                id={id}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder={placeholder}
                required={required}
                disabled={disabled}
                aria-describedby={describedBy}
                value={display}
                onChange={handleChange}
                className={cn(
                    'w-full border outline-none focus-visible:ring-2 focus-visible:ring-indigo-200 disabled:opacity-50',
                    className,
                    'pl-11'
                )}
            />
        </div>
    );
}
