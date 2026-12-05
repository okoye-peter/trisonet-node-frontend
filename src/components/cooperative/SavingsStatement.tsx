'use client';

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    ArrowDownLeft, CalendarDays, ChevronDown, Clock, Copy, CreditCard, Hash, Landmark, Layers, Receipt, Sparkles, TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { naira } from '@/lib/money';
import type { CoopDeposit, CoopLock } from '@/store/api/coopApi';

/**
 * A receipt-style statement of every payment into a cooperative plan: a timeline of deposits and top-ups
 * with a running balance, each one expandable to its own receipt, and an order-summary style total.
 * "full" is the open plan's card; "compact" sits inside a finished plan in Past plans.
 */

type Filter = 'all' | 'paid' | 'pending';

interface Entry extends CoopDeposit {
    title: string;
    fee: number;
    paidTotal: number;
    /** Savings after this payment (received payments only). */
    balance: number | null;
}

const dateOf = (d: CoopDeposit) => d.paidAt ?? d.createdAt;
const fmtDate = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const fmtTime = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' }) : '';
const DAY = 86_400_000;

function buildEntries(deposits: CoopDeposit[]): Entry[] {
    const oldestFirst = [...deposits].sort((a, b) => new Date(dateOf(a) ?? 0).getTime() - new Date(dateOf(b) ?? 0).getTime());
    let running = 0;
    const entries = oldestFirst.map((d, i) => {
        const fee = d.processingFee ?? 0;
        if (d.status === 'paid') running += d.amount;
        return {
            ...d,
            title: i === 0 ? 'First deposit' : `Top-up #${i}`,
            fee,
            paidTotal: d.totalPaid ?? d.amount + fee,
            balance: d.status === 'paid' ? running : null,
        };
    });
    return entries.reverse(); // newest first
}

function copy(text: string) {
    navigator.clipboard?.writeText(text).then(() => toast.success('Reference copied'), () => toast.error('Could not copy'));
}

function ChannelChip({ channel }: { channel: CoopDeposit['channel'] }) {
    const card = channel === 'card';
    return (
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${card ? 'bg-sky-50 text-sky-700' : 'bg-violet-50 text-violet-700'}`}>
            {card ? <CreditCard size={11} /> : <Landmark size={11} />}
            {card ? 'Card' : 'Transfer'}
        </span>
    );
}

function StatusPill({ status }: { status: CoopDeposit['status'] }) {
    return status === 'paid' ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-black text-emerald-700 ring-1 ring-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Received
        </span>
    ) : (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-black text-amber-700 ring-1 ring-amber-200">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />Being confirmed
        </span>
    );
}

function ReceiptLine({ label, value, className = 'text-zinc-900', hint }: { label: string; value: string; className?: string; hint?: string }) {
    return (
        <div className="flex items-start justify-between gap-4 text-sm">
            <div>
                <p className="font-semibold text-zinc-500">{label}</p>
                {hint && <p className="text-[11px] text-zinc-400">{hint}</p>}
            </div>
            <p className={`shrink-0 font-black tabular-nums ${className}`}>{value}</p>
        </div>
    );
}

function TimelineItem({ entry, last }: { entry: Entry; last: boolean }) {
    const [open, setOpen] = useState(false);
    const paid = entry.status === 'paid';
    return (
        <li className="relative pl-12">
            {!last && <span className="absolute left-[19px] top-11 bottom-0 w-px bg-gradient-to-b from-zinc-200 to-transparent" aria-hidden />}
            <span className={`absolute left-0 top-3 flex h-10 w-10 items-center justify-center rounded-2xl shadow-sm ring-4 ring-white ${paid ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-white' : 'bg-gradient-to-br from-amber-300 to-orange-400 text-white'}`}>
                {paid ? <ArrowDownLeft size={18} strokeWidth={2.75} /> : <Clock size={18} strokeWidth={2.5} />}
            </span>

            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
                className={`w-full rounded-2xl border p-4 text-left transition-all ${open ? 'border-indigo-100 bg-indigo-50/30 shadow-sm' : 'border-transparent hover:border-zinc-100 hover:bg-zinc-50/70'}`}>
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <p className="font-black text-zinc-900">{entry.title}</p>
                            <ChannelChip channel={entry.channel} />
                        </div>
                        <p className="text-xs font-medium text-zinc-500">{fmtDate(dateOf(entry))} · {fmtTime(dateOf(entry))}</p>
                    </div>
                    <div className="shrink-0 text-right">
                        <p className={`text-base font-black tabular-nums ${paid ? 'text-emerald-600' : 'text-amber-600'}`}>+{naira(entry.amount)}</p>
                        {entry.balance !== null
                            ? <p className="text-[11px] font-semibold text-zinc-400 tabular-nums">Balance {naira(entry.balance)}</p>
                            : <p className="text-[11px] font-semibold text-amber-500">Not added yet</p>}
                    </div>
                </div>
                <div className="mt-2 flex items-center justify-between">
                    <StatusPill status={entry.status} />
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-500">
                        {open ? 'Hide receipt' : 'View receipt'}
                        <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
                    </span>
                </div>
            </button>

            <AnimatePresence initial={false}>
                {open && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <div className="mx-1 mb-2 mt-2 space-y-3 rounded-2xl border border-dashed border-zinc-200 bg-white p-4">
                            <ReceiptLine label="Added to savings" value={naira(entry.amount)} />
                            <ReceiptLine label="Processing fee" value={entry.fee > 0 ? naira(entry.fee) : '₦0.00'} className="text-zinc-500"
                                hint="Charged by the payment provider" />
                            <div className="border-t border-dashed border-zinc-200" />
                            <ReceiptLine label={paid ? 'You paid' : 'To pay'} value={naira(entry.paidTotal)} className="text-zinc-900 text-base" />
                            <div className="flex items-center justify-between gap-3 rounded-xl bg-zinc-50 px-3 py-2">
                                <span className="flex min-w-0 items-center gap-1.5 text-xs text-zinc-500">
                                    <Hash size={12} className="shrink-0" /><span className="truncate font-mono">{entry.reference}</span>
                                </span>
                                <button type="button" onClick={() => copy(entry.reference)} className="shrink-0 rounded-lg p-1 text-zinc-400 hover:bg-white hover:text-indigo-600" aria-label="Copy reference">
                                    <Copy size={14} />
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </li>
    );
}

function StatChip({ icon, label, value, hint, tone }: { icon: React.ReactNode; label: string; value: string; hint?: string; tone: string }) {
    return (
        <div className={`rounded-2xl p-4 ${tone}`}>
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest opacity-80">{icon}{label}</div>
            <p className="mt-1.5 text-lg font-black tabular-nums text-zinc-900">{value}</p>
            {hint && <p className="text-[11px] font-semibold text-zinc-500">{hint}</p>}
        </div>
    );
}

export function SavingsStatement({ deposits, lock, variant = 'full' }: { deposits: CoopDeposit[]; lock?: CoopLock | null; variant?: 'full' | 'compact' }) {
    const [filter, setFilter] = useState<Filter>('all');
    const entries = useMemo(() => buildEntries(deposits), [deposits]);

    const paid = entries.filter((e) => e.status === 'paid');
    const pending = entries.filter((e) => e.status === 'pending');
    const received = paid.reduce((s, e) => s + e.amount, 0);
    const pendingSum = pending.reduce((s, e) => s + e.amount, 0);
    const fees = paid.reduce((s, e) => s + e.fee, 0);
    const totalPaid = paid.reduce((s, e) => s + e.paidTotal, 0);
    const totalSaved = lock?.lockAmount ?? received;
    const first = paid[paid.length - 1];
    const latest = paid[0];
    const topUps = Math.max(paid.length - 1, 0);

    // Saving period progress. "Now" is taken once when the card mounts, which is fine for a day-level bar.
    const [now] = useState(() => Date.now());
    const period = (() => {
        const lockedAt = lock?.lockedAt;
        const maturesAt = lock?.maturesAt;
        if (!lockedAt || !maturesAt) return null;
        const start = new Date(lockedAt).getTime();
        const end = new Date(maturesAt).getTime();
        const total = Math.max(end - start, DAY);
        const pct = Math.min(100, Math.max(0, ((now - start) / total) * 100));
        const daysLeft = Math.max(0, Math.ceil((end - now) / DAY));
        return { pct, daysLeft, ended: now >= end, end };
    })();

    const shown = filter === 'all' ? entries : entries.filter((e) => e.status === filter);
    const compact = variant === 'compact';

    const summary = (
        <div className="relative rounded-3xl bg-gradient-to-b from-zinc-50 to-white p-5 ring-1 ring-zinc-100">
            <div className="mb-4 flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-zinc-400"><Receipt size={13} />Summary</div>
            <div className="space-y-3">
                <ReceiptLine label={`Savings received (${paid.length})`} value={naira(received)} />
                {pendingSum > 0 && <ReceiptLine label={`Being confirmed (${pending.length})`} value={naira(pendingSum)} className="text-amber-600" hint="Added once the payment is confirmed" />}
                <ReceiptLine label="Processing fees" value={naira(fees)} className="text-zinc-500" hint="Paid to the payment provider, not part of your savings" />
                <div className="border-t border-dashed border-zinc-200" />
                <ReceiptLine label="Total you paid" value={naira(totalPaid)} />
            </div>
            <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-4 text-white shadow-lg shadow-emerald-500/20">
                <div>
                    <p className="text-[11px] font-black uppercase tracking-widest text-emerald-50/90">Total saved</p>
                    <p className="text-[11px] font-medium text-emerald-50/80">on {lock?.planName ?? 'this plan'}</p>
                </div>
                <p className="text-2xl font-black tabular-nums">{naira(totalSaved)}</p>
            </div>
        </div>
    );

    const timeline = entries.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-zinc-100 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500"><Sparkles size={22} /></span>
            <p className="font-black text-zinc-900">No savings yet</p>
            <p className="max-w-xs text-sm text-zinc-500">Every payment you add to this plan will show here with its receipt.</p>
        </div>
    ) : (
        <ul className="space-y-1">
            {shown.map((e, i) => <TimelineItem key={e.id} entry={e} last={i === shown.length - 1} />)}
            {shown.length === 0 && <li className="py-6 text-center text-sm text-zinc-400">Nothing here.</li>}
        </ul>
    );

    if (compact) {
        return (
            <div className="space-y-4">
                {timeline}
                {entries.length > 0 && summary}
            </div>
        );
    }

    return (
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            className="overflow-hidden rounded-[2rem] bg-white shadow-sm ring-1 ring-zinc-100">
            {/* Header */}
            <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 p-6 text-white sm:p-8">
                <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" aria-hidden />
                <div className="pointer-events-none absolute -bottom-16 left-10 h-40 w-40 rounded-full bg-fuchsia-300/20 blur-3xl" aria-hidden />
                <div className="relative flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20 backdrop-blur"><Receipt size={20} /></span>
                        <div>
                            <p className="text-lg font-black leading-tight">Savings history</p>
                            <p className="text-xs font-semibold text-white/70">{lock?.planName ?? 'Your plan'}</p>
                        </div>
                    </div>
                    <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-black ring-1 ring-white/20">
                        {paid.length} {paid.length === 1 ? 'payment' : 'payments'}
                    </span>
                </div>
                <div className="relative mt-6">
                    <p className="text-[11px] font-black uppercase tracking-widest text-white/70">Total saved</p>
                    <p className="text-4xl font-black tracking-tight tabular-nums">{naira(totalSaved)}</p>
                    {pendingSum > 0 && <p className="mt-1 text-xs font-bold text-amber-200">+{naira(pendingSum)} being confirmed</p>}
                </div>
                {period && (
                    <div className="relative mt-6 space-y-2">
                        <div className="h-2 overflow-hidden rounded-full bg-white/20">
                            <motion.div initial={{ width: 0 }} animate={{ width: `${period.pct}%` }} transition={{ duration: 0.9, ease: 'easeOut' }}
                                className="h-full rounded-full bg-gradient-to-r from-amber-200 to-white" />
                        </div>
                        <div className="flex justify-between text-[11px] font-bold text-white/80">
                            <span>Saving period {Math.round(period.pct)}% done</span>
                            <span>{period.ended ? 'Ended' : `${period.daysLeft} ${period.daysLeft === 1 ? 'day' : 'days'} left`} · {fmtDate(new Date(period.end).toISOString())}</span>
                        </div>
                    </div>
                )}
            </div>

            <div className="space-y-6 p-5 sm:p-8">
                {/* Quick stats */}
                {paid.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <StatChip icon={<CalendarDays size={12} />} label="First deposit" value={naira(first.amount)} hint={fmtDate(dateOf(first))} tone="bg-emerald-50/70 text-emerald-700" />
                        <StatChip icon={<Layers size={12} />} label="Top-ups" value={String(topUps)} hint={topUps > 0 ? `${naira(received - first.amount)} added` : 'None yet'} tone="bg-sky-50/70 text-sky-700" />
                        <StatChip icon={<TrendingUp size={12} />} label="Last added" value={naira(latest.amount)} hint={fmtDate(dateOf(latest))} tone="col-span-2 sm:col-span-1 bg-violet-50/70 text-violet-700" />
                    </div>
                )}

                {/* Filter */}
                {entries.length > 0 && pending.length > 0 && (
                    <div className="inline-flex rounded-2xl bg-zinc-100 p-1">
                        {([['all', `All (${entries.length})`], ['paid', `Received (${paid.length})`], ['pending', `Pending (${pending.length})`]] as const).map(([key, label]) => (
                            <button key={key} type="button" onClick={() => setFilter(key)}
                                className={`rounded-xl px-3 py-1.5 text-xs font-black transition ${filter === key ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}>
                                {label}
                            </button>
                        ))}
                    </div>
                )}

                {timeline}
                {entries.length > 0 && summary}
            </div>
        </motion.section>
    );
}
