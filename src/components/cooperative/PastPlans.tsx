'use client';

import { useState } from 'react';
import { History, Search, X, ChevronDown, ChevronLeft, ChevronRight, Loader2, CalendarRange, SlidersHorizontal } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/use-debounce';
import { naira } from '@/lib/money';
import { useGetCoopHistoryQuery, type CoopHistoryItem, type CoopPastStatus } from '@/store/api/coopApi';

/**
 * The member's finished plans. Search, status, date range, sort and paging all happen on the server
 * (GET /coop/history), so it stays quick for members with many plans and loans.
 */

const PAGE_SIZE = 10;

const STATUS: Record<CoopPastStatus, { label: string; className: string }> = {
    completed: { label: 'Loan repaid', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
    withdrawn: { label: 'Savings withdrawn', className: 'bg-zinc-100 text-zinc-700 ring-zinc-200' },
    abandoned: { label: 'Not paid / dropped', className: 'bg-amber-50 text-amber-700 ring-amber-200' },
};

const LOAN_STATUS: Record<string, { label: string; className: string }> = {
    pending: { label: 'Awaiting approval', className: 'bg-amber-50 text-amber-700' },
    active: { label: 'Active', className: 'bg-blue-50 text-blue-700' },
    overdue: { label: 'Overdue', className: 'bg-rose-50 text-rose-700' },
    repaid: { label: 'Repaid', className: 'bg-emerald-50 text-emerald-700' },
    rejected: { label: 'Not approved', className: 'bg-rose-50 text-rose-700' },
    cancelled: { label: 'Cancelled', className: 'bg-zinc-100 text-zinc-600' },
};

const METHOD: Record<string, string> = {
    wallet: 'Wallet',
    coop_balance: 'Cooperative balance',
    bank_transfer: 'Bank transfer',
    card: 'Card',
};

const fmtDate = (d: string | null | undefined) =>
    d ? new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const labelClass = 'text-[11px] font-black uppercase tracking-widest text-zinc-400';
const fieldClass = 'h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100';

function StatusPill({ status }: { status: CoopPastStatus }) {
    const s = STATUS[status] ?? { label: status, className: 'bg-zinc-100 text-zinc-700 ring-zinc-200' };
    return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black ring-1 ${s.className}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{s.label}</span>;
}

function SummaryTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
    return (
        <div className="rounded-2xl border border-zinc-100 bg-zinc-50/60 p-4">
            <p className={labelClass}>{label}</p>
            <p className="mt-1 text-xl font-black text-zinc-900">{value}</p>
            {hint && <p className="text-xs text-zinc-500">{hint}</p>}
        </div>
    );
}

function PlanRow({ item }: { item: CoopHistoryItem }) {
    const [open, setOpen] = useState(false);
    const approved = item.loans.find((l) => !['rejected', 'pending', 'awaiting_guarantors', 'cancelled'].includes(l.status));
    return (
        <div className="rounded-2xl border border-zinc-100 bg-white transition hover:border-zinc-200">
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
                className="flex w-full flex-col gap-3 p-4 text-left sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                    <p className="truncate font-black text-zinc-900">{item.planName}</p>
                    <p className="text-xs text-zinc-500">
                        Joined {fmtDate(item.createdAt)} · Ended {fmtDate(item.closedAt)}
                    </p>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:flex sm:items-center sm:gap-6">
                    <div><p className={labelClass}>Saved</p><p className="font-bold text-zinc-900">{naira(item.lockAmount)}</p></div>
                    <div><p className={labelClass}>Borrowed</p><p className="font-bold text-zinc-900">{approved ? naira(approved.amount) : '—'}</p></div>
                </div>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <StatusPill status={item.status as CoopPastStatus} />
                    <ChevronDown size={18} className={`shrink-0 text-zinc-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                </div>
            </button>

            {open && (
                <div className="space-y-4 border-t border-zinc-100 p-4">
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-sm">
                        <div><p className={labelClass}>Saving period</p><p className="font-bold text-zinc-900">{item.lockDurationDays} days</p></div>
                        <div><p className={labelClass}>Started</p><p className="font-bold text-zinc-900">{fmtDate(item.lockedAt)}</p></div>
                        <div><p className={labelClass}>Ended</p><p className="font-bold text-zinc-900">{fmtDate(item.maturesAt)}</p></div>
                        <div><p className={labelClass}>Loan offered</p><p className="font-bold text-zinc-900">{naira(item.loanAmount)}</p></div>
                    </div>
                    {item.status === 'withdrawn' && (
                        <p className="text-sm text-zinc-600">
                            {item.lockAmount > 0
                                ? `You withdrew your ${naira(item.lockAmount)} savings on ${fmtDate(item.withdrawnAt)}.`
                                : `You closed this plan on ${fmtDate(item.withdrawnAt)} without saving on it.`}
                        </p>
                    )}
                    {item.status === 'abandoned' && (
                        <p className="text-sm text-zinc-600">You left this plan before saving anything on it.</p>
                    )}
                    {item.deposits.length > 0 && (
                        <div className="space-y-2">
                            <p className={labelClass}>Savings</p>
                            <div className="divide-y divide-zinc-200/70 rounded-lg bg-zinc-50 px-3">
                                {item.deposits.map((d) => (
                                    <div key={d.id} className="flex justify-between py-2 text-sm">
                                        <span className="text-zinc-600">{fmtDate(d.paidAt ?? d.createdAt)} · {d.channel === 'card' ? 'Card' : 'Bank transfer'}</span>
                                        <span className="font-bold text-zinc-900">{naira(d.amount)}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    {item.loans.length > 0 && (
                        <div className="space-y-3">
                            <p className={labelClass}>Loan requests</p>
                            {item.loans.map((loan) => {
                                const s = LOAN_STATUS[loan.status] ?? { label: loan.status, className: 'bg-zinc-100 text-zinc-700' };
                                return (
                                    <div key={loan.id} className="rounded-xl bg-zinc-50 p-4 space-y-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="font-black text-zinc-900">{naira(loan.amount)}</p>
                                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-black ${s.className}`}>{s.label}</span>
                                        </div>
                                        {loan.status === 'rejected' ? (
                                            <p className="text-sm text-zinc-600">Requested {fmtDate(loan.requestedAt)}. Reason: {loan.rejectionReason || '—'}</p>
                                        ) : (
                                            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                                                <div><p className={labelClass}>Paid out</p><p className="font-bold text-zinc-900">{fmtDate(loan.disbursedAt)}</p></div>
                                                <div><p className={labelClass}>Due</p><p className="font-bold text-zinc-900">{fmtDate(loan.dueAt)}</p></div>
                                                <div><p className={labelClass}>Repaid</p><p className="font-bold text-zinc-900">{naira(loan.amountRepaid)}{loan.repaidAt ? ` · ${fmtDate(loan.repaidAt)}` : ''}</p></div>
                                                <div><p className={labelClass}>Late fee</p><p className={`font-bold ${loan.lateFeeAmount > 0 ? 'text-rose-600' : 'text-zinc-900'}`}>{loan.lateFeeAmount > 0 ? naira(loan.lateFeeAmount) : 'None'}</p></div>
                                            </div>
                                        )}
                                        {loan.repayments.length > 0 && (
                                            <div className="divide-y divide-zinc-200/70 rounded-lg bg-white px-3">
                                                {loan.repayments.map((r) => (
                                                    <div key={r.id} className="flex justify-between py-2 text-sm">
                                                        <span className="text-zinc-600">{fmtDate(r.createdAt)} · {METHOD[r.method] ?? r.method}</span>
                                                        <span className="font-bold text-zinc-900">{naira(r.amount)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export function PastPlans() {
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState<CoopPastStatus | ''>('');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
    const [page, setPage] = useState(1);
    const [showFilters, setShowFilters] = useState(false);
    const q = useDebounce(search.trim(), 350);

    const dateError = from && to && from > to ? 'The start date must be before the end date.' : '';
    const { data, isFetching, isError } = useGetCoopHistoryQuery(
        { status: status || undefined, q: q || undefined, from: from || undefined, to: to || undefined, sort, page, limit: PAGE_SIZE },
        { skip: !!dateError },
    );
    const history = data?.data;
    const items = history?.items ?? [];
    const meta = history?.meta;
    const counts = history?.counts ?? {};
    const filtersOn = !!(q || status || from || to || sort !== 'newest');

    // Every filter change goes back to page 1.
    const change = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); setPage(1); };
    const clearAll = () => { setSearch(''); setStatus(''); setFrom(''); setTo(''); setSort('newest'); setPage(1); };

    const chips: { key: CoopPastStatus | ''; label: string; count: number | undefined }[] = [
        { key: '', label: 'All', count: counts.all },
        { key: 'completed', label: 'Loan repaid', count: counts.completed },
        { key: 'withdrawn', label: 'Savings withdrawn', count: counts.withdrawn },
        { key: 'abandoned', label: 'Not paid / dropped', count: counts.abandoned },
    ];

    const firstShown = meta && meta.total > 0 ? (meta.page - 1) * meta.limit + 1 : 0;
    const lastShown = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;

    return (
        <Card className="border-none bg-white shadow-sm rounded-[2rem] overflow-hidden">
            <CardContent className="p-6 sm:p-10 space-y-6">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-zinc-100 text-zinc-500"><History size={20} /></div>
                    <h2 className="text-lg font-black text-zinc-900">Past plans</h2>
                </div>

                {history && (
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        <SummaryTile label="Loans repaid" value={String(history.summary.plansFinished)} />
                        <SummaryTile label="Total borrowed" value={naira(history.summary.totalBorrowed)} />
                        <SummaryTile label="Total repaid" value={naira(history.summary.totalRepaid)}
                            hint={history.summary.totalLateFees > 0 ? `incl. ${naira(history.summary.totalLateFees)} late fees` : undefined} />
                        <SummaryTile label="Savings withdrawn" value={naira(history.summary.savingsWithdrawn)} />
                    </div>
                )}

                {/* Search + filter toggle */}
                <div className="flex flex-col gap-3 sm:flex-row">
                    <div className="relative flex-1">
                        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" />
                        <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by plan name"
                            aria-label="Search past plans" className="h-12 rounded-xl border-zinc-200 bg-zinc-50 pl-11 pr-10 font-semibold text-zinc-900" />
                        {search && (
                            <button type="button" onClick={() => { setSearch(''); setPage(1); }} aria-label="Clear search"
                                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700"><X size={16} /></button>
                        )}
                    </div>
                    <button type="button" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}
                        className={`flex h-12 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-black ${showFilters || from || to || sort !== 'newest' ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-zinc-200 bg-white text-zinc-700'}`}>
                        <SlidersHorizontal size={16} /> Date & sort
                    </button>
                </div>

                {/* Status chips with counts */}
                <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter by status">
                    {chips.map((c) => (
                        <button key={c.key || 'all'} type="button" role="tab" aria-selected={status === c.key} onClick={() => change(setStatus)(c.key)}
                            className={`shrink-0 rounded-full border px-4 py-2 text-xs font-black transition ${status === c.key ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300'}`}>
                            {c.label}{c.count !== undefined && <span className={`ml-1.5 ${status === c.key ? 'text-zinc-300' : 'text-zinc-400'}`}>{c.count}</span>}
                        </button>
                    ))}
                </div>

                {showFilters && (
                    <div className="grid gap-4 rounded-2xl border border-zinc-100 bg-zinc-50/60 p-4 sm:grid-cols-3">
                        <label className="space-y-1.5">
                            <span className={labelClass}><CalendarRange size={12} className="mr-1 inline" />Joined from</span>
                            <input type="date" value={from} max={to || undefined} onChange={(e) => change(setFrom)(e.target.value)} className={`${fieldClass} w-full`} />
                        </label>
                        <label className="space-y-1.5">
                            <span className={labelClass}>Joined to</span>
                            <input type="date" value={to} min={from || undefined} onChange={(e) => change(setTo)(e.target.value)} className={`${fieldClass} w-full`} />
                        </label>
                        <label className="space-y-1.5">
                            <span className={labelClass}>Sort</span>
                            <select value={sort} onChange={(e) => change(setSort)(e.target.value as 'newest' | 'oldest')} className={`${fieldClass} w-full`}>
                                <option value="newest">Newest first</option>
                                <option value="oldest">Oldest first</option>
                            </select>
                        </label>
                        {dateError && <p className="text-sm font-bold text-rose-600 sm:col-span-3">{dateError}</p>}
                    </div>
                )}

                {filtersOn && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <p className="text-zinc-600">
                            {meta ? <><span className="font-black text-zinc-900">{meta.total}</span> plan{meta.total === 1 ? '' : 's'} match your filters</> : 'Filtering…'}
                        </p>
                        <button type="button" onClick={clearAll} className="font-black text-indigo-600 hover:underline">Clear filters</button>
                    </div>
                )}

                {/* List */}
                <div className={`space-y-3 transition-opacity ${isFetching ? 'opacity-60' : ''}`} aria-busy={isFetching}>
                    {!history && isFetching && (
                        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-zinc-400" /></div>
                    )}
                    {isError && <p className="py-6 text-center text-sm font-bold text-rose-600">Couldn&apos;t load your past plans. Please try again.</p>}
                    {history && items.length === 0 && (
                        <div className="rounded-2xl border border-dashed border-zinc-200 py-10 text-center">
                            <p className="font-black text-zinc-900">No plans match your filters</p>
                            <p className="text-sm text-zinc-500">Try a different search, status or date range.</p>
                            {filtersOn && <button type="button" onClick={clearAll} className="mt-3 text-sm font-black text-indigo-600 hover:underline">Clear filters</button>}
                        </div>
                    )}
                    {items.map((item) => <PlanRow key={item.id} item={item} />)}
                </div>

                {/* Pagination */}
                {meta && meta.total > 0 && (
                    <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
                        <p className="text-sm text-zinc-600">Showing <span className="font-black text-zinc-900">{firstShown}–{lastShown}</span> of <span className="font-black text-zinc-900">{meta.total}</span></p>
                        {meta.totalPages > 1 && (
                            <div className="flex items-center gap-2">
                                <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1}
                                    className="flex h-10 items-center gap-1 rounded-xl border border-zinc-200 px-3 text-sm font-black text-zinc-700 disabled:opacity-40"><ChevronLeft size={16} /> Previous</button>
                                <span className="px-2 text-sm font-bold text-zinc-600">Page {meta.page} of {meta.totalPages}</span>
                                <button type="button" onClick={() => setPage(page + 1)} disabled={page >= meta.totalPages}
                                    className="flex h-10 items-center gap-1 rounded-xl border border-zinc-200 px-3 text-sm font-black text-zinc-700 disabled:opacity-40">Next <ChevronRight size={16} /></button>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
