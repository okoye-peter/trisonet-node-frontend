'use client';

import { useEffect, useState } from 'react';
import { Loader2, CheckCircle2, XCircle, Clock, UserPlus, Trash2, ShieldCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
    useLazyLookupCoopGuarantorQuery,
    useLazyLookupCoopReferrerQuery,
    useAddCoopGuarantorMutation,
    useRemoveCoopGuarantorMutation,
    useAcceptCoopGuaranteeMutation,
    useDeclineCoopGuaranteeMutation,
    type CoopGuarantee,
    type CoopGuarantor,
    type CoopGuarantorLookup,
    type CoopGuarantorRules,
} from '@/store/api/coopApi';

const inputClass = 'h-14 px-6 rounded-[1.2rem] bg-zinc-50 border-zinc-100 font-bold text-zinc-900';
const labelClass = 'text-xs font-black uppercase tracking-widest text-zinc-400';
const naira = (n: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
const errorMessage = (error: unknown, fallback: string) => (error as { data?: { message?: string } })?.data?.message || fallback;

/** Same shape the backend accepts: PIM/12345678, pim12345678 or just the 8 digits. */
const looksLikePim = (value: string) => /^(?:PIM\/?)?\d{8}$/i.test(value.replace(/\s+/g, ''));

/** Explains the rules once, above the PIM fields. */
export function GuarantorRulesNote({ rules }: { rules: CoopGuarantorRules }) {
    return (
        <div className="rounded-2xl bg-indigo-50/60 p-4 text-sm text-indigo-900 space-y-1">
            <p className="font-black">Your guarantors</p>
            <p>
                Add at least {rules.min} cooperative members, using their PIM ID (on their PIM card, e.g. PIM/12345678). They can be anyone
                in the cooperative, not just people you referred. Each one confirms on their own Cooperative page, and once {rules.min} accept,
                your request goes to admin for approval.
            </p>
        </div>
    );
}

/**
 * One PIM ID input that checks the person as you type, so the member sees the name (or why they can't be used)
 * before submitting. `onResult` reports whether this entry is usable. `kind` picks the check: a loan guarantor,
 * or the member who referred an applicant (optional field: empty counts as usable).
 */
export function GuarantorPimField({ index, value, onChange, onResult, onRemove, kind = 'guarantor', label }: {
    index: number;
    value: string;
    onChange: (value: string) => void;
    onResult: (ok: boolean) => void;
    onRemove?: () => void;
    kind?: 'guarantor' | 'referrer';
    label?: React.ReactNode;
}) {
    const [lookupGuarantor, guarantorState] = useLazyLookupCoopGuarantorQuery();
    const [lookupReferrer, referrerState] = useLazyLookupCoopReferrerQuery();
    const lookup = kind === 'referrer' ? lookupReferrer : lookupGuarantor;
    const isFetching = kind === 'referrer' ? referrerState.isFetching : guarantorState.isFetching;
    const optional = kind === 'referrer';
    const [result, setResult] = useState<CoopGuarantorLookup | null>(null);

    useEffect(() => {
        setResult(null);
        onResult(optional && value.trim() === '');
        if (!looksLikePim(value)) return;
        const timer = setTimeout(async () => {
            try {
                const res = await lookup(value.trim(), true).unwrap();
                setResult(res.data ?? null);
                onResult(!!res.data?.ok);
            } catch (error) {
                setResult({ pimId: value, ok: false, name: null, reason: errorMessage(error, "Couldn't check this PIM ID") });
            }
        }, 450);
        return () => clearTimeout(timer);
        // onResult is a fresh closure each render; the lookup only depends on the value
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);

    return (
        <div className="space-y-2">
            <Label className={labelClass}>{label ?? <>Guarantor {index + 1} PIM ID</>}</Label>
            <div className="flex gap-2">
                <Input
                    className={inputClass}
                    value={value}
                    onChange={(e) => onChange(e.target.value.toUpperCase())}
                    placeholder="PIM/12345678"
                    maxLength={30}
                    autoComplete="off"
                    required={!optional}
                />
                {onRemove && (
                    <Button type="button" variant="ghost" onClick={onRemove} className="h-14 w-14 rounded-2xl text-zinc-400 hover:text-rose-600" aria-label="Remove this guarantor">
                        <Trash2 size={18} />
                    </Button>
                )}
            </div>
            {isFetching ? (
                <p className="flex items-center gap-1.5 text-xs text-zinc-400"><Loader2 size={12} className="animate-spin" /> Checking…</p>
            ) : result?.ok ? (
                <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-600"><CheckCircle2 size={14} /> {result.name}</p>
            ) : result ? (
                <p className="flex items-start gap-1.5 text-xs font-bold text-rose-600"><XCircle size={14} className="shrink-0 mt-px" /> {result.name ? `${result.name}: ` : ''}{result.reason}</p>
            ) : value && !looksLikePim(value) ? (
                <p className="text-xs text-zinc-400">A PIM ID looks like PIM/12345678.</p>
            ) : null}
        </div>
    );
}

const statusStyle: Record<CoopGuarantor['status'], { label: string; className: string; icon: React.ReactNode }> = {
    pending: { label: 'Waiting for answer', className: 'bg-amber-50 text-amber-700', icon: <Clock size={12} /> },
    accepted: { label: 'Accepted', className: 'bg-emerald-50 text-emerald-700', icon: <CheckCircle2 size={12} /> },
    declined: { label: 'Declined', className: 'bg-rose-50 text-rose-700', icon: <XCircle size={12} /> },
};

/** The borrower's guarantors while the loan request waits: who has answered, plus remove and add to replace anyone who declined. */
export function GuarantorProgress({ guarantors, rules, accepted }: { guarantors: CoopGuarantor[]; rules: CoopGuarantorRules; accepted: number }) {
    const [remove, { isLoading: removing }] = useRemoveCoopGuarantorMutation();
    const [add, { isLoading: adding }] = useAddCoopGuarantorMutation();
    const [pim, setPim] = useState('');
    const [pimOk, setPimOk] = useState(false);
    const [fieldKey, setFieldKey] = useState(0);
    const live = guarantors.filter((g) => g.status !== 'declined').length;
    const stillNeeded = Math.max(rules.min - accepted, 0);
    const waiting = guarantors.filter((g) => g.status === 'pending').length;

    const handleRemove = async (g: CoopGuarantor) => {
        try {
            await remove(g.id).unwrap();
            toast.success(`${g.name} removed`);
        } catch (error) {
            toast.error(errorMessage(error, 'Could not remove this guarantor'));
        }
    };

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await add({ pim: pim.trim() }).unwrap();
            toast.success(res.message);
            setPim('');
            setFieldKey((k) => k + 1);
        } catch (error) {
            toast.error(errorMessage(error, 'Could not add this guarantor'));
        }
    };

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-black text-zinc-900">{accepted} of {rules.min} guarantors have accepted</p>
                <div className="h-2 w-32 rounded-full bg-zinc-100 overflow-hidden">
                    <div className="h-full bg-emerald-500 transition-all" style={{ width: `${Math.min(accepted / rules.min, 1) * 100}%` }} />
                </div>
            </div>
            <ul className="divide-y divide-zinc-100 rounded-2xl border border-zinc-100">
                {guarantors.map((g) => {
                    const style = statusStyle[g.status];
                    return (
                        <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                            <div>
                                <p className="font-bold text-zinc-900">{g.name}</p>
                                <p className="text-xs text-zinc-400">{g.pimId}{g.declineReason ? ` · "${g.declineReason}"` : ''}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${style.className}`}>{style.icon}{style.label}</span>
                                {g.status !== 'accepted' && (
                                    <Button variant="ghost" size="sm" disabled={removing} onClick={() => handleRemove(g)} className="text-zinc-400 hover:text-rose-600" aria-label={`Remove ${g.name}`}>
                                        <Trash2 size={16} />
                                    </Button>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ul>
            {stillNeeded > waiting && (
                <p className="text-sm font-bold text-amber-700">
                    You need {stillNeeded - waiting} more guarantor{stillNeeded - waiting === 1 ? '' : 's'}. Add another cooperative member below.
                </p>
            )}
            {live < rules.max && (
                <form onSubmit={handleAdd} className="rounded-2xl border border-dashed border-zinc-200 p-4 space-y-3">
                    <GuarantorPimField key={fieldKey} index={guarantors.length} value={pim} onChange={setPim} onResult={setPimOk} />
                    <Button type="submit" disabled={adding || !pimOk} className="h-12 px-6 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-black uppercase tracking-widest text-xs">
                        {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <><UserPlus className="mr-2 h-4 w-4" /> Add guarantor</>}
                    </Button>
                </form>
            )}
        </div>
    );
}

/** What guaranteeing someone means. Shown before accepting and to people who already have. */
function GuarantorLiabilityNote({ name }: { name?: string }) {
    return (
        <div className="flex gap-3 rounded-2xl bg-violet-50 p-4 text-sm text-violet-900">
            <ShieldCheck size={18} className="mt-0.5 shrink-0" />
            <p>
                {name
                    ? <>You&apos;ll be the guarantor for <span className="font-black">{name}</span>&apos;s cooperative loan.</>
                    : <>You&apos;re a guarantor for the loans listed here.</>}
                {' '}You won&apos;t have to pay their loan, but if they fall behind on repaying it, withdrawals and transfers from your
                wallet are paused until they repay.
            </p>
        </div>
    );
}

/** Requests to guarantee someone (accept with PIN, or decline), and the people this user already guarantees. */
export function GuarantorRequestsCard({ requests, guaranteeing }: { requests: CoopGuarantee[]; guaranteeing: CoopGuarantee[] }) {
    const [accepting, setAccepting] = useState<CoopGuarantee | null>(null);
    const [declining, setDeclining] = useState<CoopGuarantee | null>(null);
    const [pin, setPin] = useState('');
    const [reason, setReason] = useState('');
    const [accept, { isLoading: acceptBusy }] = useAcceptCoopGuaranteeMutation();
    const [decline, { isLoading: declineBusy }] = useDeclineCoopGuaranteeMutation();

    if (requests.length === 0 && guaranteeing.length === 0) return null;

    const close = () => { setAccepting(null); setDeclining(null); setPin(''); setReason(''); };

    const confirmAccept = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!accepting) return;
        try {
            const res = await accept({ id: accepting.id, pin }).unwrap();
            toast.success(res.message);
            close();
        } catch (error) {
            toast.error(errorMessage(error, 'Could not accept this request'));
        }
    };

    const confirmDecline = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!declining) return;
        try {
            const res = await decline({ id: declining.id, reason }).unwrap();
            toast.success(res.message);
            close();
        } catch (error) {
            toast.error(errorMessage(error, 'Could not decline this request'));
        }
    };

    return (
        <Card className="border-none bg-white shadow-sm rounded-[2rem] overflow-hidden">
            <CardContent className="p-6 sm:p-10 space-y-6">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-violet-50 text-violet-600"><ShieldCheck size={20} /></div>
                    <h2 className="text-lg font-black text-zinc-900">{requests.length > 0 ? 'Guarantor requests' : 'People you guarantee'}</h2>
                </div>

                <GuarantorLiabilityNote />

                {requests.length > 0 && (
                    <div className="space-y-3">
                        <p className="text-sm text-zinc-500 font-medium">
                            These cooperative members want you to guarantee their loan.
                        </p>
                        {requests.map((r) => (
                            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-100 bg-violet-50/40 p-4">
                                <div>
                                    <p className="font-bold text-zinc-900">{r.applicantName} <span className="font-medium text-zinc-500">· {naira(r.loanAmount)} loan</span></p>
                                    <p className="text-xs text-zinc-500">{[r.applicantUsername && `@${r.applicantUsername}`, r.applicantPimId].filter(Boolean).join(' · ')}</p>
                                </div>
                                <div className="flex gap-2">
                                    <Button variant="outline" onClick={() => setDeclining(r)} className="h-11 rounded-2xl font-black uppercase tracking-widest text-xs">Decline</Button>
                                    <Button onClick={() => setAccepting(r)} className="h-11 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-black uppercase tracking-widest text-xs">Accept</Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {guaranteeing.length > 0 && (
                    <div className="space-y-2">
                        {requests.length > 0 && <p className={labelClass}>People you guarantee</p>}
                        <ul className="flex flex-wrap gap-2">
                            {guaranteeing.map((g) => (
                                <li key={g.id} className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-bold text-zinc-700">
                                    <Users size={12} /> {g.applicantName} · {naira(g.loanAmount)}
                                    {g.loanStatus === 'awaiting_guarantors' || g.loanStatus === 'pending' ? <span className="text-zinc-400">(requested)</span>
                                        : g.loanStatus === 'overdue' ? <span className="text-rose-600">(overdue)</span> : null}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </CardContent>

            <Dialog open={!!accepting} onOpenChange={(open) => { if (!open) close(); }}>
                <DialogContent className="sm:max-w-[460px] rounded-[2rem] p-8">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black">Guarantee {accepting?.applicantName}?</DialogTitle>
                        <DialogDescription>
                            You&apos;re confirming that you know {accepting?.applicantName} and vouch for their {accepting ? naira(accepting.loanAmount) : ''} cooperative loan. Enter your transaction PIN to confirm.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={confirmAccept} className="space-y-4">
                        <GuarantorLiabilityNote name={accepting?.applicantName ?? undefined} />
                        <div className="space-y-2">
                            <Label className={labelClass}>Transaction PIN</Label>
                            <Input className={inputClass} type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} required autoComplete="off" />
                        </div>
                        <Button type="submit" disabled={acceptBusy || pin.length !== 4} className="h-12 w-full rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-black uppercase tracking-widest text-xs">
                            {acceptBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'I understand, I guarantee them'}
                        </Button>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={!!declining} onOpenChange={(open) => { if (!open) close(); }}>
                <DialogContent className="sm:max-w-[460px] rounded-[2rem] p-8">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black">Decline {declining?.applicantName}&apos;s request?</DialogTitle>
                        <DialogDescription>They&apos;ll be told so they can ask someone else.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={confirmDecline} className="space-y-4">
                        <div className="space-y-2">
                            <Label className={labelClass}>Reason <span className="normal-case tracking-normal font-medium">(optional, they&apos;ll see it)</span></Label>
                            <Textarea className="min-h-20 px-5 py-3 rounded-[1.2rem] bg-zinc-50 border-zinc-100" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} />
                        </div>
                        <Button type="submit" disabled={declineBusy} variant="outline" className="h-12 w-full rounded-2xl font-black uppercase tracking-widest text-xs">
                            {declineBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Decline request'}
                        </Button>
                    </form>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
