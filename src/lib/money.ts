/**
 * Helpers for naira amount inputs. The "raw" value is a plain decimal string with no commas
 * ("50000", "50000.5", ""), which is what gets sent to the API via Number(raw).
 */

const MAX_INTEGER_DIGITS = 12; // up to ₦999,999,999,999

/** Keeps digits and one decimal point, at most 2 decimals, no leading zeros. "₦5,0a00.555" -> "5000.55" */
export function sanitizeAmount(input: string): string {
    const s = input.replace(/[^\d.]/g, '');
    const dot = s.indexOf('.');
    let intPart = dot === -1 ? s : s.slice(0, dot);
    const decPart = dot === -1 ? undefined : s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
    intPart = intPart.replace(/^0+(?=\d)/, '').slice(0, MAX_INTEGER_DIGITS);
    if (decPart !== undefined) {
        return `${intPart === '' ? '0' : intPart}.${decPart}`;
    }
    return intPart;
}

/** Adds thousands separators for display. "1234567.5" -> "1,234,567.5"; keeps a trailing "." while typing. */
export function formatAmount(raw: string): string {
    if (raw === '') return '';
    const [intPart = '', decPart] = raw.split('.');
    const grouped = (intPart === '' ? '0' : intPart).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return decPart === undefined ? grouped : `${grouped}.${decPart}`;
}

/** Turns an API number into the raw string the input expects. 100000 -> "100000", 29800.5 -> "29800.5" */
export function amountToRaw(n: number | null | undefined): string {
    if (n === null || n === undefined || !Number.isFinite(n)) return '';
    return sanitizeAmount((Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, ''));
}

/** Number of digits/dots in `s` before index `pos`; commas don't count. */
export function significantBefore(s: string, pos: number): number {
    let n = 0;
    for (let i = 0; i < pos && i < s.length; i++) if (/[\d.]/.test(s[i]!)) n++;
    return n;
}

/** Index in the formatted string right after its `count`-th digit/dot (where the caret should go). */
export function caretFromSignificant(formatted: string, count: number): number {
    if (count <= 0) return 0;
    let seen = 0;
    for (let i = 0; i < formatted.length; i++) {
        if (/[\d.]/.test(formatted[i]!)) seen++;
        if (seen === count) return i + 1;
    }
    return formatted.length;
}

export const naira = (n: number) =>
    new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 2 }).format(n);

/** Checks an amount against limits; returns a message to show, or null if it's fine. */
export function amountProblem(raw: string, { min, max, label = 'amount' }: { min?: number; max?: number; label?: string }): string | null {
    const value = Number(raw);
    if (raw === '' || !Number.isFinite(value) || value <= 0) return `Enter the ${label}.`;
    if (min !== undefined && value < min) return `The minimum ${label} is ${naira(min)}.`;
    if (max !== undefined && value > max + 0.005) return `The most you can enter is ${naira(max)}.`;
    return null;
}
