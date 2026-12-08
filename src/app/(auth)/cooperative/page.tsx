'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
    PiggyBank, Loader2, ShieldAlert, Clock, CheckCircle2, CreditCard, Landmark, Copy, XCircle, HandCoins, CalendarClock,
    Hourglass, Wallet, Send, AlertTriangle, PlusCircle, Users,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
    AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
    useGetCoopOverviewQuery,
    useSubmitCoopMembershipMutation,
    usePayCoopMembershipFeeMutation,
    useLazyGetCoopPaymentStatusQuery,
    useJoinCoopPlanMutation,
    useTopUpCoopLockMutation,
    useLeaveCoopPlanMutation,
    useWithdrawCoopSavingsMutation,
    useRequestCoopLoanMutation,
    useCancelCoopLoanRequestMutation,
    useWithdrawCoopLoanBalanceMutation,
    usePayCoopLoanRepaymentMutation,
    type CoopLoan,
    type CoopOverview,
    type CoopLock,
    type CoopDeposit,
    type CoopMembership,
    type CoopPaymentChannel,
    type CoopMembershipForm,
    type CoopEmploymentStatus,
    type CoopPaymentStart,
    type CoopPlan,
    type CoopGuarantorRules,
} from '@/store/api/coopApi';
import { GuarantorPimField, GuarantorProgress, GuarantorRequestsCard, GuarantorRulesNote } from '@/components/cooperative/Guarantors';
import { openPagaCardCheckout, consumePagaRedirect, loadPagaScript } from '@/lib/pagaCheckout';
import { MoneyInput } from '@/components/ui/money-input';
import { EmploymentFields, employmentDetailsFor } from '@/components/cooperative/EmploymentFields';
import { PastPlans } from '@/components/cooperative/PastPlans';
import { SavingsStatement } from '@/components/cooperative/SavingsStatement';
import { amountToRaw, amountProblem } from '@/lib/money';
import { useAppSelector } from '@/store/hooks';

const naira = (n: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 2 }).format(n);
const errorMessage = (error: unknown, fallback: string) => (error as { data?: { message?: string } })?.data?.message || fallback;

const inputClass = 'h-14 px-6 rounded-[1.2rem] bg-zinc-50 border-zinc-100 font-bold text-zinc-900';
const labelClass = 'text-xs font-black uppercase tracking-widest text-zinc-400';
const PENDING_REF_KEY = 'coop_pending_payment_ref';
const MIN_SAVINGS = 100; // matches savingsAmount in coop.validation.ts

/**
 * Polls a cooperative payment until it is settled. The backend checks with Paga on every poll,
 * so this also catches payments whose webhook is late.
 */
function usePaymentPoller(onSettled: () => void) {
    const [checkStatus] = useLazyGetCoopPaymentStatusQuery();
    const [polling, setPolling] = useState(false);
    const cancelled = useRef(false);

    useEffect(() => () => { cancelled.current = true; }, []);

    const poll = useCallback(async (reference: string) => {
        setPolling(true);
        let waited = 0;
        let delay = 3000;
        const maxWait = 3 * 60_000;
        while (!cancelled.current && waited < maxWait) {
            try {
                const res = await checkStatus(reference).unwrap();
                const status = res.data?.status;
                if (status === 'paid') {
                    sessionStorage.removeItem(PENDING_REF_KEY);
                    toast.success('Payment confirmed.');
                    setPolling(false);
                    onSettled();
                    return;
                }
                if (status === 'mismatch') {
                    sessionStorage.removeItem(PENDING_REF_KEY);
                    toast.error('We received your payment but the amount did not match. Please contact support with your payment reference.');
                    setPolling(false);
                    return;
                }
            } catch {
                // keep polling; a network blip shouldn't stop it
            }
            await new Promise((r) => setTimeout(r, delay));
            waited += delay;
            delay = Math.min(delay * 1.5, 20_000);
        }
        if (!cancelled.current) {
            toast.info('Your payment is still being confirmed. We will notify you once it is received.');
            setPolling(false);
        }
    }, [checkStatus, onSettled]);

    return { poll, polling };
}

function SectionCard({ icon, iconClass, title, children }: { icon: React.ReactNode; iconClass: string; title: string; children: React.ReactNode }) {
    return (
        <Card className="border-none bg-white shadow-sm rounded-[2rem] overflow-hidden">
            <CardContent className="p-6 sm:p-10 space-y-6">
                <div className="flex items-center gap-3">
                    <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${iconClass}`}>{icon}</div>
                    <h2 className="text-lg font-black text-zinc-900">{title}</h2>
                </div>
                {children}
            </CardContent>
        </Card>
    );
}

/**
 * Guarantor PIM fields that check each person as it's typed. Starts with `rules.min` fields; more can be added
 * up to `rules.max`. `ready` is true when there are enough fields and every one is a usable guarantor.
 */
function useGuarantorPims(rules: CoopGuarantorRules) {
    const [pims, setPims] = useState<string[]>(() => Array(rules.min).fill(''));
    const [pimOk, setPimOk] = useState<boolean[]>(() => Array(rules.min).fill(false));
    const setPim = (i: number, value: string) => setPims((list) => list.map((p, j) => (j === i ? value : p)));
    const setOk = (i: number) => (ok: boolean) => setPimOk((list) => { const next = [...list]; next[i] = ok; return next; });
    const addPim = () => { setPims((list) => [...list, '']); setPimOk((list) => [...list, false]); };
    const removePim = (i: number) => { setPims((list) => list.filter((_, j) => j !== i)); setPimOk((list) => list.filter((_, j) => j !== i)); };
    const ready = pims.length >= rules.min && pimOk.slice(0, pims.length).every(Boolean);
    return { pims, setPim, setOk, addPim, removePim, ready };
}

function MembershipFormCard({ membership, onDone }: { membership: CoopMembership | null; onDone?: () => void }) {
    const [form, setForm] = useState({
        employmentStatus: (membership?.employmentStatus ?? '') as CoopEmploymentStatus | '',
        residentialAddress: membership?.residentialAddress ?? '',
    });
    // Answers are kept per field name, so switching status and back doesn't lose what was typed.
    const [details, setDetails] = useState<Record<string, string>>(() =>
        Object.fromEntries(Object.entries(membership?.employmentDetails ?? {}).map(([k, v]) => [k, String(v ?? '')])));
    // Optional: the member who encouraged them to join gets a share of the fee.
    const [referrerPim, setReferrerPim] = useState(membership?.referrer?.pimId ?? '');
    const [referrerOk, setReferrerOk] = useState(true);
    const [submit, { isLoading }] = useSubmitCoopMembershipMutation();
    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.employmentStatus) {
            toast.error('Choose your employment status');
            return;
        }
        if (!referrerOk) {
            toast.error('Check the PIM ID of the member who encouraged you, or leave it empty');
            return;
        }
        const body: CoopMembershipForm = {
            employmentStatus: form.employmentStatus,
            employmentDetails: employmentDetailsFor(form.employmentStatus, details),
            residentialAddress: form.residentialAddress,
            referrerPim: referrerPim.trim() || null,
        };
        try {
            const res = await submit(body).unwrap();
            toast.success(res.message);
            onDone?.();
        } catch (error) {
            toast.error(errorMessage(error, 'Could not submit your application'));
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <EmploymentFields
                status={form.employmentStatus}
                details={details}
                onStatus={(employmentStatus) => setForm({ ...form, employmentStatus })}
                onDetail={(key, value) => setDetails((d) => ({ ...d, [key]: value }))}
                inputClass={inputClass}
                labelClass={labelClass}
            />
            <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2.5 sm:col-span-2">
                    <Label className={labelClass}>Residential address</Label>
                    <Textarea className="min-h-24 px-6 py-4 rounded-[1.2rem] bg-zinc-50 border-zinc-100 font-bold text-zinc-900" value={form.residentialAddress} onChange={set('residentialAddress')} required minLength={5} maxLength={1000} />
                </div>
                <div className="space-y-2 sm:col-span-2">
                    <GuarantorPimField
                        index={0}
                        kind="referrer"
                        label="Who encouraged you to join? (optional)"
                        value={referrerPim}
                        onChange={setReferrerPim}
                        onResult={setReferrerOk}
                    />
                    <p className="text-xs text-zinc-500">Enter the PIM ID of the cooperative partner that introduced you.</p>
                </div>
            </div>
            <Button type="submit" disabled={isLoading} className="h-14 px-8 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-black uppercase tracking-widest text-xs w-full sm:w-auto">
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : membership?.status === 'awaiting_payment' ? 'Save changes' : 'Continue to payment'}
            </Button>
        </form>
    );
}

function TransferDetails({ start, onSent, polling }: { start: CoopPaymentStart; onSent: () => void; polling: boolean }) {
    const d = start.accountDetail!;
    const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success('Copied'));
    return (
        <div className="space-y-4 rounded-2xl border border-zinc-100 bg-zinc-50/60 p-6">
            <p className="text-sm text-zinc-500 font-medium">Transfer exactly this amount to the account below from your bank app.</p>
            <div className="grid gap-3 sm:grid-cols-2">
                <div><p className={labelClass}>Amount</p><p className="text-2xl font-black text-zinc-900">{naira(d.amount)}</p></div>
                <div><p className={labelClass}>Bank</p><p className="font-bold text-zinc-900">{d.bankName}</p></div>
                <div>
                    <p className={labelClass}>Account number</p>
                    <button type="button" onClick={() => copy(d.accountNumber)} className="flex items-center gap-2 font-black text-xl text-zinc-900">
                        {d.accountNumber} <Copy size={16} className="text-zinc-400" />
                    </button>
                </div>
                <div><p className={labelClass}>Account name</p><p className="font-bold text-zinc-900">{d.accountName}</p></div>
            </div>
            {d.expiresAt && (
                <p className="text-xs text-amber-600 font-bold">These details expire at {new Date(d.expiresAt).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}.</p>
            )}
            <Button onClick={onSent} disabled={polling} className="h-12 px-8 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-widest text-xs">
                {polling ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Confirming payment…</> : "I've sent the money"}
            </Button>
        </div>
    );
}

/**
 * Bank transfer / card choice for any cooperative payment. `start` asks the backend for the payment;
 * transfer details stay on screen until the money is confirmed, card payments redirect back to this page.
 */
function PayOptions({ start, onSettled, disabled }: {
    start: (channel: CoopPaymentChannel) => Promise<CoopPaymentStart | undefined>;
    onSettled: () => void;
    disabled?: boolean;
}) {
    const [busy, setBusy] = useState<CoopPaymentChannel | null>(null);
    const [transfer, setTransfer] = useState<CoopPaymentStart | null>(null);
    const { poll, polling } = usePaymentPoller(onSettled);

    useEffect(() => { loadPagaScript().catch(() => { }); }, []);

    const begin = async (channel: CoopPaymentChannel) => {
        setBusy(channel);
        try {
            const payment = await start(channel);
            if (!payment) return;
            if (channel === 'bank_transfer') {
                setTransfer(payment);
                return;
            }
            sessionStorage.setItem(PENDING_REF_KEY, payment.reference);
            await openPagaCardCheckout({
                ...payment.checkout!,
                reference: payment.reference,
                chargeUrl: `${window.location.origin}${window.location.pathname}`,
            });
        } catch (error) {
            toast.error(errorMessage(error, 'Could not start the payment'));
        } finally {
            setBusy(null);
        }
    };

    if (transfer) return <TransferDetails start={transfer} polling={polling} onSent={() => poll(transfer.reference)} />;

    return (
        <div className="flex flex-col sm:flex-row gap-3">
            <Button onClick={() => begin('bank_transfer')} disabled={disabled || !!busy} className="h-14 px-8 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-black uppercase tracking-widest text-xs">
                {busy === 'bank_transfer' ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Landmark className="mr-2 h-4 w-4" /> Pay by bank transfer</>}
            </Button>
            <Button onClick={() => begin('card')} disabled={disabled || !!busy} variant="outline" className="h-14 px-8 rounded-2xl font-black uppercase tracking-widest text-xs">
                {busy === 'card' ? <Loader2 className="h-4 w-4 animate-spin" /> : <><CreditCard className="mr-2 h-4 w-4" /> Pay by card</>}
            </Button>
        </div>
    );
}

/** Fee due straight after the form. Once it's confirmed they are a member. Not refundable. */
function MembershipFeeCard({ membership, fee, refetch }: { membership: CoopMembership; fee: number; refetch: () => void }) {
    const [pay] = usePayCoopMembershipFeeMutation();
    const [editing, setEditing] = useState(false);
    return (
        <SectionCard icon={<CreditCard size={20} />} iconClass="bg-indigo-50 text-indigo-600" title="Pay your membership fee">
            <p className="text-sm text-zinc-500 font-medium leading-relaxed">
                Pay the one-off membership fee of <span className="font-black text-zinc-900">{naira(fee)}</span> to become a member.
                As soon as your payment is confirmed you can join a plan. A small Paga processing fee is added at checkout.
            </p>
            <div className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <p>The membership fee isn&apos;t refundable.</p>
            </div>
            {membership.referrer && (
                <p className="flex items-center gap-2 text-sm text-zinc-500">
                    <Users size={16} className="text-indigo-500" />
                    Encouraged by <span className="font-black text-zinc-900">{membership.referrer.name}</span>
                    {membership.referrer.pimId && <span className="text-zinc-400">({membership.referrer.pimId})</span>}
                </p>
            )}
            {editing ? (
                <MembershipFormCard membership={membership} onDone={() => setEditing(false)} />
            ) : (
                <Button variant="link" onClick={() => setEditing(true)} className="px-0 h-auto text-xs font-bold text-indigo-600">Edit application</Button>
            )}
            {fee <= 0 ? (
                <p className="text-sm font-bold text-amber-600">The membership fee hasn&apos;t been set yet. Please check back later.</p>
            ) : !editing && (
                <PayOptions start={async (channel) => (await pay({ channel }).unwrap()).data} onSettled={refetch} />
            )}
        </SectionCard>
    );
}

/** The most a member could borrow on these savings; eligibility is still decided when they request the loan. */
const timesSavings = (amount: number, multiplier: number) => Math.round(amount * multiplier * 100) / 100;

/** A Lagos date "YYYY-MM-DD" as "1 Jan 2027". */
const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

/** Saved enough on a fixed-loan plan (a kobo of rounding allowed). */
const reached = (saved: number, required: number) => saved + 0.005 >= required;

function PlanCard({ plan, onJoin }: { plan: CoopPlan; onJoin?: (plan: CoopPlan) => void }) {
    const upcoming = plan.registrationState === 'upcoming';
    return (
        <div className="rounded-[1.5rem] border border-zinc-100 bg-zinc-50/60 p-6 space-y-4">
            <div>
                <h3 className="text-lg font-black text-zinc-900">{plan.name}</h3>
                {plan.description && <p className="text-sm text-zinc-500 whitespace-pre-line">{plan.description}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
                <div className="flex gap-2"><PiggyBank size={16} className="mt-1 text-indigo-500" /><div><p className={labelClass}>You save</p><p className="font-black text-zinc-900">{naira(plan.requiredSavings)}</p><p className="text-xs text-zinc-500">{plan.savingsPercent}% of the loan</p></div></div>
                <div className="flex gap-2"><HandCoins size={16} className="mt-1 text-emerald-500" /><div><p className={labelClass}>Loan eligibility</p><p className="font-black text-zinc-900">Up to {naira(plan.loanAmount)}</p></div></div>
                <div className="flex gap-2"><Clock size={16} className="mt-1 text-zinc-400" /><div><p className={labelClass}>Saving period</p><p className="font-bold text-zinc-900">{plan.lockDurationDays} days</p></div></div>
                <div className="flex gap-2"><CalendarClock size={16} className="mt-1 text-zinc-400" /><div><p className={labelClass}>Repay within</p><p className="font-bold text-zinc-900">{plan.repaymentDurationDays} days</p></div></div>
            </div>
            {(plan.registrationOpensOn || plan.registrationClosesOn) && (
                <p className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-bold text-zinc-600">
                    <CalendarClock size={14} className="text-indigo-500" />
                    {upcoming
                        ? `Registration opens on ${fmtDay(plan.registrationOpensOn!)}${plan.registrationClosesOn ? ` and closes on ${fmtDay(plan.registrationClosesOn)}` : ''}.`
                        : plan.registrationClosesOn
                            ? `Registration closes on ${fmtDay(plan.registrationClosesOn)}.`
                            : 'Registration is open.'}
                </p>
            )}
            <p className="text-xs text-zinc-500 leading-relaxed">
                Save {naira(plan.requiredSavings)} in total, in as many payments as you like, within the {plan.lockDurationDays}-day saving period.
                If you save the full amount, you could be eligible for a loan of up to {naira(plan.loanAmount)}. If you save less, you can have your savings sent to your bank account when the period ends.
                {plan.lateFeePercent > 0 && ` A late fee of ${plan.lateFeePercent}% of the unpaid balance applies if you pass the loan's due date.`}
            </p>
            {onJoin && (
                <Button onClick={() => onJoin(plan)} disabled={upcoming} className="h-12 w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-xs">
                    {upcoming ? `Opens on ${fmtDay(plan.registrationOpensOn!)}` : 'Join this plan'}
                </Button>
            )}
        </div>
    );
}

/** Shows the plan's terms and joins it. Saving straight away is optional. */
function JoinPlanDialog({ plan, onClose, onSettled }: { plan: CoopPlan | null; onClose: () => void; onSettled: () => void }) {
    return (
        <Dialog open={!!plan} onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="sm:max-w-[520px] rounded-[2rem] p-8">
                {plan && (
                    <>
                        <DialogHeader>
                            <DialogTitle className="text-xl font-black">Join {plan.name}</DialogTitle>
                            <DialogDescription>
                                Your {plan.lockDurationDays}-day saving period starts today. Save {naira(plan.requiredSavings)} by the end of it, now or in several payments, to be eligible to request the loan.
                            </DialogDescription>
                        </DialogHeader>
                        <JoinPlanForm key={plan.id} plan={plan} onSettled={() => { onClose(); onSettled(); }} />
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

/** Amount to save, with the loan it gives. Fixed once transfer details are showing, so the two always agree. */
function SavingsAmountField({ id, label, value, onChange, disabled, preview, optional, max }: {
    id: string; label: string; value: string; onChange: (raw: string) => void; disabled: boolean; preview: (amount: number) => React.ReactNode; optional?: boolean;
    /** The most this payment can be (what's left to save); none on older "x savings" plans. */
    max?: number;
}) {
    const problem = amountProblem(value, { min: MIN_SAVINGS, max, label: 'amount to save' });
    const range = max === undefined ? `From ${naira(MIN_SAVINGS)}, no upper limit.` : `From ${naira(MIN_SAVINGS)} up to ${naira(max)}.`;
    const hint = optional ? `Optional. ${range} You can also save later.` : range;
    return (
        <div className="space-y-2">
            <Label htmlFor={id} className={labelClass}>{label}</Label>
            <MoneyInput id={id} className={inputClass} value={value} onChange={onChange} disabled={disabled} placeholder="20,000" aria-describedby={`${id}-hint`} />
            <p id={`${id}-hint`} className={`text-sm font-medium ${problem && value ? 'text-rose-600' : 'text-zinc-500'}`}>
                {problem ? (value ? problem : hint) : preview(Number(value))}
            </p>
        </div>
    );
}

/**
 * Joining costs nothing. If they type an amount, paying it joins the plan first and then saves it, so one
 * step does both; with no amount they just join.
 */
function JoinPlanForm({ plan, onSettled }: { plan: CoopPlan; onSettled: () => void }) {
    const [join, { isLoading: joiningOnly }] = useJoinCoopPlanMutation();
    const [topUp] = useTopUpCoopLockMutation();
    const [amount, setAmount] = useState('');
    const [started, setStarted] = useState(false);
    // Set once the join succeeds, so trying the other payment option doesn't join twice.
    const joined = useRef(false);

    const ensureJoined = async () => {
        if (joined.current) return;
        await join({ planId: plan.id }).unwrap();
        joined.current = true;
    };

    const joinOnly = async () => {
        try {
            await ensureJoined();
            toast.success(`You've joined ${plan.name}. Add money whenever you like.`);
            onSettled();
        } catch (error) {
            toast.error(errorMessage(error, 'Could not join the plan'));
        }
    };

    const start = async (channel: CoopPaymentChannel) => {
        await ensureJoined();
        const { data } = await topUp({ amount: Number(amount), channel }).unwrap();
        if (channel === 'bank_transfer') setStarted(true);
        return data;
    };

    const hasAmount = amount !== '';
    return (
        <>
            <SavingsAmountField
                id="coop-join-amount" label="Save now (optional)" value={amount} onChange={setAmount} disabled={started} optional max={plan.requiredSavings}
                preview={(n) => reached(n, plan.requiredSavings)
                    ? <>That&apos;s the full amount. You could be eligible for a loan of up to <span className="font-black text-emerald-600">{naira(plan.loanAmount)}</span> when the saving period ends.</>
                    : <>You&apos;ll still need to save <span className="font-black text-indigo-600">{naira(Math.round((plan.requiredSavings - n) * 100) / 100)}</span> more before the saving period ends.</>}
            />
            <ul className="space-y-2 text-sm text-zinc-600">
                <li>• Once you join, you stay on this plan until the {plan.lockDurationDays}-day saving period ends. You can&apos;t leave it or switch plans before then.</li>
                <li>• Save {naira(plan.requiredSavings)} in total during the {plan.lockDurationDays} days, in as many payments as you like. Adding money doesn&apos;t change the end date.</li>
                <li>• Only if you save the full {naira(plan.requiredSavings)} can you request the loan. If you save less, your savings are sent to your bank account instead.</li>
                <li>• You pay in by bank transfer or card. Your wallet balance can&apos;t be used.</li>
                <li>• You can&apos;t take the money out before the {plan.lockDurationDays} days are up. After that it goes straight to your bank account.</li>
                <li>• If you take a loan, you repay it within {plan.repaymentDurationDays} days.</li>
                <li>• While you owe a loan, withdrawals and transfers from your wallet and GKWTH are paused.</li>
            </ul>
            {hasAmount ? (
                <PayOptions start={start} disabled={!!amountProblem(amount, { min: MIN_SAVINGS, max: plan.requiredSavings })} onSettled={onSettled} />
            ) : (
                <Button onClick={joinOnly} disabled={joiningOnly} className="h-14 w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-xs">
                    {joiningOnly ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Join plan'}
                </Button>
            )}
            {started && (
                <button type="button" onClick={onSettled} className="text-xs font-bold text-zinc-400 hover:text-zinc-600 underline">
                    Close (you&apos;ve joined; pay later if you haven&apos;t yet)
                </button>
            )}
        </>
    );
}

/** Adds to savings while the saving period runs. */
/** What's left to save on a fixed-loan plan; payments start at ₦100, so a smaller gap can be closed with ₦100. */
const leftToSave = (lock: CoopLock) => lock.requiredSavings === null ? null : Math.max(0, Math.round((lock.requiredSavings - lock.lockAmount) * 100) / 100);

function TopUpForm({ lock, onSettled }: { lock: CoopLock; onSettled: () => void }) {
    const [topUp] = useTopUpCoopLockMutation();
    const left = leftToSave(lock);
    const max = left === null ? undefined : Math.max(left, MIN_SAVINGS);
    const [amount, setAmount] = useState('');
    const [started, setStarted] = useState(false);
    const start = async (channel: CoopPaymentChannel) => {
        const { data } = await topUp({ amount: Number(amount), channel }).unwrap();
        if (channel === 'bank_transfer') setStarted(true);
        return data;
    };
    return (
        <div className="space-y-4">
            <SavingsAmountField
                id="coop-topup-amount" label="Amount to save" value={amount} onChange={setAmount} disabled={started} max={max}
                preview={(n) => lock.requiredSavings === null ? (
                    <>
                        Your savings become {naira(lock.lockAmount + n)}, and you could be eligible for a loan of up to{' '}
                        <span className="font-black text-emerald-600">{naira(timesSavings(lock.lockAmount + n, lock.loanMultiplier))}</span>.
                    </>
                ) : reached(lock.lockAmount + n, lock.requiredSavings) ? (
                    <>
                        Your savings become {naira(lock.lockAmount + n)}, the full amount for this plan. You could be eligible for a loan of up to{' '}
                        <span className="font-black text-emerald-600">{naira(lock.targetLoanAmount ?? 0)}</span> when the saving period ends.
                    </>
                ) : (
                    <>
                        Your savings become {naira(lock.lockAmount + n)}. You&apos;ll still need{' '}
                        <span className="font-black text-indigo-600">{naira(Math.round((lock.requiredSavings - lock.lockAmount - n) * 100) / 100)}</span> more before the saving period ends.
                    </>
                )}
            />
            <PayOptions start={start} disabled={!!amountProblem(amount, { min: MIN_SAVINGS, max })} onSettled={onSettled} />
            {started && (
                <button type="button" onClick={onSettled} className="text-xs font-bold text-zinc-400 hover:text-zinc-600 underline">
                    Close (only if you haven&apos;t paid yet)
                </button>
            )}
        </div>
    );
}

/** Ticks once a minute until the saving period ends. */
function Countdown({ until, onDone }: { until: string; onDone: () => void }) {
    const [now, setNow] = useState(() => Date.now());
    const end = new Date(until).getTime();
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 60_000);
        return () => clearInterval(t);
    }, []);
    const left = end - now;
    useEffect(() => {
        if (left > 0) return;
        // the server marks it matured every 5 minutes; check back shortly
        const t = setTimeout(onDone, 60_000);
        return () => clearTimeout(t);
    }, [left, onDone]);
    if (left <= 0) return <p className="text-2xl font-black text-zinc-900">Finishing up…</p>;
    const days = Math.floor(left / 86_400_000);
    const hours = Math.floor((left % 86_400_000) / 3_600_000);
    const minutes = Math.floor((left % 3_600_000) / 60_000);
    return (
        <div className="flex gap-4">
            {[[days, 'days'], [hours, 'hours'], [minutes, 'mins']].map(([v, l]) => (
                <div key={l} className="rounded-2xl bg-white px-4 py-3 text-center shadow-sm min-w-20">
                    <p className="text-3xl font-black text-zinc-900">{v}</p>
                    <p className={labelClass}>{l}</p>
                </div>
            ))}
        </div>
    );
}

/** hideLoan: while saving, the member isn't shown what they could borrow. */
function PlanTerms({ lock, hideLoan = false }: { lock: CoopLock; hideLoan?: boolean }) {
    return (
        <div className={`grid grid-cols-2 gap-4 ${hideLoan ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}>
            <div>
                <p className={labelClass}>Total saved</p>
                <p className="font-black text-zinc-900">{naira(lock.lockAmount)}</p>
                {lock.requiredSavings !== null && <p className="text-xs text-zinc-500">of {naira(lock.requiredSavings)} needed</p>}
            </div>
            {!hideLoan && (lock.requiredSavings === null
                ? <div><p className={labelClass}>Loan ({lock.loanMultiplier}×)</p><p className="font-black text-zinc-900">{naira(lock.loanAmount)}</p></div>
                : <div><p className={labelClass}>Loan</p><p className="font-black text-zinc-900">{lock.qualifies ? naira(lock.loanAmount) : 'Not eligible'}</p></div>)}
            <div><p className={labelClass}>Saving period</p><p className="font-bold text-zinc-900">{lock.lockDurationDays} days</p></div>
            <div><p className={labelClass}>Repay within</p><p className="font-bold text-zinc-900">{lock.repaymentDurationDays} days</p></div>
        </div>
    );
}

const formatDateTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '');

/** Drops a leftover plan from the old flow that never got its first deposit. Joined plans can't be left. */
function LeavePlanButton({ lock, label = 'Leave this plan' }: { lock: CoopLock; label?: string }) {
    const [leave, { isLoading }] = useLeaveCoopPlanMutation();
    const [confirming, setConfirming] = useState(false);
    const handleLeave = async () => {
        try {
            const res = await leave().unwrap();
            toast.success(res.message || 'You have left the plan.');
        } catch (error) {
            toast.error(errorMessage(error, 'Could not leave the plan'));
        } finally {
            setConfirming(false);
        }
    };
    return (
        <>
            <Button variant="link" onClick={() => setConfirming(true)} className="px-0 h-auto text-xs font-bold text-rose-600">{label}</Button>
            <AlertDialog open={confirming} onOpenChange={(open) => !open && setConfirming(false)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Leave {lock.planName}?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This plan never started, so nothing is lost. You can join any plan again straight away.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isLoading}>Stay</AlertDialogCancel>
                        <AlertDialogAction onClick={handleLeave} disabled={isLoading}>
                            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Leave plan'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

/** Left over from before joining was free: a plan waiting for a first deposit that never came. */
function PendingDepositCard({ lock }: { lock: CoopLock }) {
    return (
        <SectionCard icon={<Hourglass size={20} />} iconClass="bg-amber-50 text-amber-600" title={`${lock.planName}: not started`}>
            <p className="text-sm text-zinc-500 font-medium">
                This plan was waiting for a first payment. Joining no longer needs one: leave it and join a plan again. If you already paid,
                wait for the payment to be confirmed instead.
            </p>
            <LeavePlanButton lock={lock} label="Leave and choose a plan" />
        </SectionCard>
    );
}

function SavingCard({ lock, deposits, onDone }: { lock: CoopLock; deposits: CoopDeposit[]; onDone: () => void }) {
    const [toppingUp, setToppingUp] = useState(false);
    const closeTopUp = () => { setToppingUp(false); onDone(); };
    const nothingSaved = lock.lockAmount <= 0 && !deposits.some((d) => d.status === 'pending');
    const left = leftToSave(lock);
    const full = left !== null && left <= 0;
    const progress = lock.requiredSavings ? Math.min(100, (lock.lockAmount / lock.requiredSavings) * 100) : 0;
    return (
        <SectionCard icon={<PiggyBank size={20} />} iconClass="bg-indigo-50 text-indigo-600" title={`${lock.planName}: saving`}>
            <PlanTerms lock={lock} hideLoan />
            {lock.requiredSavings !== null && (
                <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-zinc-500">
                        <span>{naira(lock.lockAmount)} saved</span>
                        <span>{full ? 'Full amount saved' : `${naira(left!)} to go`}</span>
                    </div>
                    <div className="h-3 rounded-full bg-zinc-100 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
                        <div className={`h-full rounded-full ${full ? 'bg-emerald-500' : 'bg-indigo-600'}`} style={{ width: `${progress}%` }} />
                    </div>
                </div>
            )}
            <div className="rounded-2xl bg-indigo-50/60 p-6 space-y-3">
                <p className={labelClass}>Saving period ends in</p>
                {lock.maturesAt && <Countdown until={lock.maturesAt} onDone={onDone} />}
                {lock.maturesAt && (
                    <p className="text-xs text-zinc-500">
                        {left !== null && !full
                            ? `Save the full ${naira(lock.requiredSavings!)} by ${formatDateTime(lock.maturesAt)} to be eligible to request the loan. Otherwise your savings can be sent to your bank account then.`
                            : `On ${formatDateTime(lock.maturesAt)} you can request a loan or have your savings sent to your bank account.`}
                    </p>
                )}
            </div>
            {full ? (
                <div className="flex gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">
                    <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                    <p>You&apos;ve saved the full amount for this plan. There&apos;s nothing more to add.</p>
                </div>
            ) : (
                <div className="rounded-2xl border border-zinc-100 p-6 space-y-4">
                    <div>
                        <p className="font-black text-zinc-900">{nothingSaved ? 'Start saving' : 'Add to your savings'}</p>
                        <p className="text-sm text-zinc-500">
                            {left !== null
                                ? `Save ${naira(left)} more before the saving period ends to be eligible to request this plan's loan.`
                                : 'Add more money to your cooperative savings any time before the saving period ends, so you can be eligible for a higher loan.'}
                        </p>
                    </div>
                    {toppingUp ? (
                        <TopUpForm lock={lock} onSettled={closeTopUp} />
                    ) : (
                        <Button onClick={() => setToppingUp(true)} className="h-12 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-xs">
                            <PlusCircle className="mr-2 h-4 w-4" /> Add money
                        </Button>
                    )}
                </div>
            )}
        </SectionCard>
    );
}

/** Asks for the loan: shows its terms and takes the guarantors' PIM IDs. */
function RequestLoanDialog({ lock, rules, overview, open, onClose }: { lock: CoopLock; rules: CoopGuarantorRules; overview: CoopOverview; open: boolean; onClose: () => void }) {
    const { pims, setPim, setOk, addPim, removePim, ready } = useGuarantorPims(rules);
    const [requestLoan, { isLoading }] = useRequestCoopLoanMutation();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await requestLoan({ guarantorPims: pims.map((p) => p.trim()) }).unwrap();
            toast.success(res.message);
            onClose();
        } catch (error) {
            toast.error(errorMessage(error, 'Could not send your loan request'));
        }
    };

    return (
        <Dialog open={open} onOpenChange={(o) => { if (!o && !isLoading) onClose(); }}>
            <DialogContent className="sm:max-w-[640px] max-h-[90vh] overflow-y-auto rounded-[2rem] p-6 sm:p-8">
                <DialogHeader>
                    <DialogTitle className="text-xl font-black">Request a {naira(lock.loanAmount)} loan</DialogTitle>
                    <DialogDescription>
                        If it&apos;s approved, the money is sent straight to your {overview.bankName} account ending {overview.accountNumberLast4}.
                        You repay {naira(lock.loanAmount)} within {lock.repaymentDurationDays} days
                        {lock.lateFeePercent > 0 ? `, or a ${lock.lateFeePercent}% late fee is added to what's left` : ''}.
                        Until you&apos;ve repaid, withdrawals and transfers from your wallet and GKWTH are paused.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-5">
                    <GuarantorRulesNote rules={rules} />
                    <div className="grid gap-5 sm:grid-cols-2">
                        {pims.map((pim, i) => (
                            <GuarantorPimField
                                key={i}
                                index={i}
                                value={pim}
                                onChange={(v) => setPim(i, v)}
                                onResult={setOk(i)}
                                onRemove={pims.length > rules.min ? () => removePim(i) : undefined}
                            />
                        ))}
                    </div>
                    {pims.length < rules.max && (
                        <Button type="button" variant="outline" onClick={addPim} className="h-11 rounded-2xl font-black uppercase tracking-widest text-xs">
                            + Add another guarantor
                        </Button>
                    )}
                    <Button type="submit" disabled={isLoading || !ready} className="h-12 w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-xs">
                        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send to my guarantors'}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function BankDetailsNeeded({ action }: { action: string }) {
    return (
        <p className="text-sm text-zinc-500">
            Add your bank details on your <Link href="/profile" className="font-bold text-indigo-600 underline">profile</Link> {action}.
        </p>
    );
}

function MaturedCard({ lock, loan, rules, overview }: { lock: CoopLock; loan: CoopLoan | null; rules: CoopGuarantorRules; overview: CoopOverview }) {
    const [withdraw, { isLoading }] = useWithdrawCoopSavingsMutation();
    const [confirming, setConfirming] = useState(false);
    const [pin, setPin] = useState('');
    const [requesting, setRequesting] = useState(false);
    // Remounts the dialog each time it opens, so the PIM fields start empty.
    const [dialogKey, setDialogKey] = useState(0);
    const nothingSaved = lock.lockAmount <= 0;
    // Fixed-loan plan with less than the full amount saved: no loan, only the savings back (all or nothing).
    const shortOfLoan = !nothingSaved && !lock.qualifies;

    const handleWithdraw = async () => {
        try {
            const res = await withdraw(nothingSaved ? {} : { pin }).unwrap();
            const r = res.data;
            if (r?.status === 'closed') toast.success('Plan closed. You can join a plan again.');
            else if (r?.status === 'sent') toast.success(`${naira(r.sent)} has been sent to your bank account.`);
            else toast.success(res.message || 'Your savings are on their way to your bank account.');
            setConfirming(false);
        } catch (error) {
            toast.error(errorMessage(error, 'Could not send your savings'));
        } finally {
            setPin('');
        }
    };

    if (nothingSaved) {
        return (
            <SectionCard icon={<CheckCircle2 size={20} />} iconClass="bg-zinc-100 text-zinc-500" title={`${lock.planName}: saving period ended`}>
                <p className="text-sm text-zinc-500 font-medium">You didn&apos;t save anything on this plan, so there&apos;s no loan to request. Close it to join a plan again.</p>
                <Button onClick={handleWithdraw} disabled={isLoading} className="h-12 px-6 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-black uppercase tracking-widest text-xs w-full sm:w-auto">
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Close plan'}
                </Button>
            </SectionCard>
        );
    }

    return (
        <SectionCard icon={<CheckCircle2 size={20} />} iconClass="bg-emerald-50 text-emerald-600" title={`${lock.planName}: saving period ended`}>
            <PlanTerms lock={lock} />
            {loan?.status === 'rejected' && (
                <div className="flex gap-3 rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">
                    <XCircle size={18} className="shrink-0 mt-0.5" />
                    <div><p className="font-black">Your loan request wasn&apos;t approved</p><p>Reason: {loan.rejectionReason}</p><p className="mt-1">Your savings are untouched. You can request again or withdraw them.</p></div>
                </div>
            )}
            {loan?.status === 'cancelled' && (
                <p className="text-sm text-zinc-500 font-medium">You cancelled your last loan request. Your savings are untouched.</p>
            )}
            {shortOfLoan ? (
                <p className="text-sm text-zinc-500 font-medium leading-relaxed">
                    You saved {naira(lock.lockAmount)} of the {naira(lock.requiredSavings ?? 0)} needed for this plan&apos;s loan, so you can&apos;t request the loan.
                    You can have your savings sent to your bank account. This plan then ends and you can join a plan again.
                </p>
            ) : (
                <p className="text-sm text-zinc-500 font-medium leading-relaxed">
                    You can now take a {naira(lock.loanAmount)} loan, or have your {naira(lock.lockAmount)} savings sent to your bank account.
                    A loan needs at least {rules.min} cooperative members to guarantee it. If you withdraw the savings, this plan ends and you can join a plan again.
                </p>
            )}
            {!overview.hasBankDetails ? (
                <BankDetailsNeeded action="first. Your loan or savings are sent to that account" />
            ) : (
                <div className="flex flex-col sm:flex-row gap-3">
                    {!shortOfLoan && (
                        <Button onClick={() => { setDialogKey((k) => k + 1); setRequesting(true); }} className="h-12 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-xs">
                            <HandCoins className="mr-2 h-4 w-4" /> Request {naira(lock.loanAmount)} loan
                        </Button>
                    )}
                    <Button onClick={() => setConfirming(true)} variant="outline" className="h-12 px-6 rounded-2xl font-black uppercase tracking-widest text-xs">
                        <Landmark className="mr-2 h-4 w-4" /> Withdraw savings to bank
                    </Button>
                </div>
            )}
            {overview.hasBankDetails && !shortOfLoan && (
                <RequestLoanDialog key={dialogKey} lock={lock} rules={rules} overview={overview} open={requesting} onClose={() => setRequesting(false)} />
            )}
            <Dialog open={confirming} onOpenChange={(open) => { if (!open && !isLoading) { setConfirming(false); setPin(''); } }}>
                <DialogContent className="sm:max-w-[440px] rounded-[2rem] p-8">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black">Withdraw your savings?</DialogTitle>
                        <DialogDescription>
                            {naira(lock.lockAmount)} is sent to your {overview.bankName} account ending {overview.accountNumberLast4}, less the usual transfer charge.
                            The {lock.planName} plan then ends{shortOfLoan ? '.' : <> and you won&apos;t be able to take its loan.</>}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={(e) => { e.preventDefault(); handleWithdraw(); }} className="space-y-4">
                        <div className="space-y-2">
                            <Label className={labelClass}>Transaction PIN</Label>
                            <Input className={inputClass} type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} required autoComplete="off" />
                        </div>
                        <Button type="submit" disabled={isLoading || pin.length !== 4} className="h-12 w-full rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-black uppercase tracking-widest text-xs">
                            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Send className="mr-2 h-4 w-4" /> Send to my bank</>}
                        </Button>
                    </form>
                </DialogContent>
            </Dialog>
        </SectionCard>
    );
}

function LoanRequestedCard({ lock, loan, rules }: { lock: CoopLock; loan: CoopLoan | null; rules: CoopGuarantorRules }) {
    const [cancel, { isLoading }] = useCancelCoopLoanRequestMutation();
    const [confirming, setConfirming] = useState(false);
    const waitingForGuarantors = loan?.status === 'awaiting_guarantors';

    const handleCancel = async () => {
        try {
            const res = await cancel().unwrap();
            toast.success(res.message);
        } catch (error) {
            toast.error(errorMessage(error, 'Could not cancel your loan request'));
        } finally {
            setConfirming(false);
        }
    };

    return (
        <SectionCard
            icon={waitingForGuarantors ? <Hourglass size={20} /> : <Clock size={20} />}
            iconClass={waitingForGuarantors ? 'bg-violet-50 text-violet-600' : 'bg-amber-50 text-amber-600'}
            title={waitingForGuarantors ? 'Waiting for your guarantors' : 'Loan request waiting for approval'}
        >
            <PlanTerms lock={lock} />
            {waitingForGuarantors && loan ? (
                <>
                    <p className="text-sm text-zinc-500 font-medium leading-relaxed">
                        We&apos;ve asked your guarantors to confirm on their own Cooperative page. Once {rules.min} accept, your {naira(lock.loanAmount)} request
                        goes to admin for approval. If someone declines, remove them and add another cooperative member.
                    </p>
                    <GuarantorProgress guarantors={loan.guarantors} rules={rules} accepted={loan.acceptedGuarantors} />
                </>
            ) : (
                <p className="text-sm text-zinc-500 font-medium leading-relaxed">
                    Your guarantors have confirmed your {naira(lock.loanAmount)} loan request. Once admin approves it, the money is sent straight to your bank account.
                    If it isn&apos;t approved, your savings stay yours.
                </p>
            )}
            <Button variant="link" onClick={() => setConfirming(true)} className="px-0 h-auto text-xs font-bold text-rose-600">Cancel loan request</Button>
            <AlertDialog open={confirming} onOpenChange={(open) => !open && setConfirming(false)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Cancel your loan request?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Your guarantors will be told it&apos;s no longer needed. Your {naira(lock.lockAmount)} savings stay untouched, so you can withdraw them
                            or request the loan again later.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isLoading}>Keep request</AlertDialogCancel>
                        <AlertDialogAction onClick={handleCancel} disabled={isLoading}>
                            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Cancel request'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </SectionCard>
    );
}

/** Only used when sending an approved loan to the bank failed, so the money is waiting in the cooperative balance. */
function WithdrawBalanceForm({ loan, overview }: { loan: CoopLoan; overview: CoopOverview }) {
    const [amount, setAmount] = useState(amountToRaw(loan.balance));
    const [pin, setPin] = useState('');
    const [withdraw, { isLoading }] = useWithdrawCoopLoanBalanceMutation();
    const WITHDRAW_MIN = 500; // matches coopLoanWithdrawSchema
    const problem = amountProblem(amount, { min: Math.min(WITHDRAW_MIN, loan.balance), max: loan.balance, label: 'amount to withdraw' });

    if (!overview.hasBankDetails) return <BankDetailsNeeded action="to have this money sent to your bank" />;

    const handleWithdraw = async (e: React.FormEvent) => {
        e.preventDefault();
        if (problem) {
            toast.error(problem);
            return;
        }
        try {
            const res = await withdraw({ amount: Number(amount), pin }).unwrap();
            toast.success(res.message);
            setPin('');
        } catch (error) {
            toast.error(errorMessage(error, 'Could not send the money'));
        }
    };

    return (
        <form onSubmit={handleWithdraw} className="space-y-4">
            <p className="text-xs text-zinc-500">Sent to your {overview.bankName} account ending {overview.accountNumberLast4}. The usual withdrawal charge applies.</p>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label className={labelClass}>Amount to withdraw</Label>
                    <MoneyInput className={inputClass} value={amount} onChange={setAmount} required />
                    <p className={`text-xs ${problem && amount !== '' ? 'text-rose-600 font-bold' : 'text-zinc-500'}`}>
                        {problem && amount !== '' ? problem : `You can withdraw up to ${naira(loan.balance)}. Minimum ${naira(Math.min(WITHDRAW_MIN, loan.balance))}.`}
                    </p>
                </div>
                <div className="space-y-2">
                    <Label className={labelClass}>Transaction PIN</Label>
                    <Input className={inputClass} type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} required autoComplete="off" />
                </div>
            </div>
            <Button type="submit" disabled={isLoading || pin.length !== 4 || !!problem} className="h-12 px-6 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-black uppercase tracking-widest text-xs">
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Send className="mr-2 h-4 w-4" /> Withdraw {amount && !problem ? naira(Number(amount)) : ''} to bank</>}
            </Button>
        </form>
    );
}

// Older repayments may have been made from a wallet or the cooperative balance; new ones are bank transfer or card only.
const REPAYMENT_METHOD_LABELS: Record<string, string> = {
    wallet: 'Wallet',
    coop_balance: 'Cooperative balance',
    bank_transfer: 'Bank transfer',
    card: 'Card',
};

/** Repay in parts or in full, by bank transfer or card only. */
function RepayForm({ loan, onSettled }: { loan: CoopLoan; onSettled: () => void }) {
    const [amount, setAmount] = useState(amountToRaw(loan.outstanding));
    const [payRepayment] = usePayCoopLoanRepaymentMutation();

    const REPAY_MIN = 100; // matches CoopService MIN_REPAYMENT
    const problem = amountProblem(amount, { min: Math.min(REPAY_MIN, loan.outstanding), max: loan.outstanding, label: 'repayment' });

    return (
        <div className="space-y-4">
            <div className="space-y-2 max-w-xs">
                <Label className={labelClass}>Amount to repay</Label>
                <MoneyInput className={inputClass} value={amount} onChange={setAmount} />
                <p className={`text-xs ${problem && amount !== '' ? 'text-rose-600 font-bold' : 'text-zinc-500'}`}>
                    {problem && amount !== '' ? problem : `You owe ${naira(loan.outstanding)}. You can repay part of it now and the rest later. Minimum ${naira(Math.min(REPAY_MIN, loan.outstanding))}.`}
                </p>
                {!problem && Number(amount) < loan.outstanding && (
                    <p className="text-xs text-zinc-500">After this you will still owe {naira(Math.round((loan.outstanding - Number(amount)) * 100) / 100)}.</p>
                )}
            </div>
            <p className="text-xs text-zinc-500">Repayments are made by bank transfer or card only.</p>
            <PayOptions
                disabled={!!problem}
                start={async (channel) => (await payRepayment({ amount: Number(amount), channel }).unwrap()).data}
                onSettled={onSettled}
            />
        </div>
    );
}

function RepaymentHistory({ repayments }: { repayments: CoopOverview['repayments'] }) {
    if (repayments.length === 0) return null;
    return (
        <div className="space-y-2">
            <p className={labelClass}>Repayments</p>
            {repayments.map((r) => (
                <div key={r.id} className="flex justify-between text-sm">
                    <span className="text-zinc-600">{r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-NG', { dateStyle: 'medium' }) : ''} · {REPAYMENT_METHOD_LABELS[r.method] ?? r.method}</span>
                    <span className="font-bold text-zinc-900">{naira(r.amount)}</span>
                </div>
            ))}
        </div>
    );
}

/** A finished loan that still has money in its cooperative balance. */
function LeftoverBalanceCard({ loan, overview }: { loan: CoopLoan; overview: CoopOverview }) {
    return (
        <SectionCard icon={<Wallet size={20} />} iconClass="bg-emerald-50 text-emerald-600" title="Cooperative balance">
            <p className="text-3xl font-black text-zinc-900">{naira(loan.balance)}</p>
            <p className="text-sm text-zinc-500">Money left from your last cooperative loan. Withdraw it to your bank.</p>
            {overview.pendingBankPayouts > 0 && <p className="text-xs font-bold text-amber-600">A transfer to your bank is still being confirmed.</p>}
            <WithdrawBalanceForm loan={loan} overview={overview} />
        </SectionCard>
    );
}

function ActiveLoanCard({ lock, loan, overview, onSettled }: { lock: CoopLock; loan: CoopLoan; overview: CoopOverview; onSettled: () => void }) {
    const overdue = loan.status === 'overdue';
    return (
        <SectionCard icon={<HandCoins size={20} />} iconClass={overdue ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'} title={`${lock.planName} loan`}>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div><p className={labelClass}>Loan</p><p className="font-black text-zinc-900">{naira(loan.amount)}</p></div>
                <div><p className={labelClass}>Left to repay</p><p className={`font-black ${overdue ? 'text-rose-600' : 'text-zinc-900'}`}>{naira(loan.outstanding)}</p></div>
                <div><p className={labelClass}>Repaid</p><p className="font-bold text-zinc-900">{naira(loan.amountRepaid)}</p></div>
                <div><p className={labelClass}>Due</p><p className={`font-bold ${overdue ? 'text-rose-600' : 'text-zinc-900'}`}>{loan.dueAt ? new Date(loan.dueAt).toLocaleDateString('en-NG', { dateStyle: 'medium' }) : '-'}</p></div>
            </div>
            {overdue && loan.lateFeeAmount > 0 && (
                <p className="text-sm font-bold text-rose-600">This loan is overdue. A late fee of {naira(loan.lateFeeAmount)} has been added.</p>
            )}
            <div className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <p>Until this loan is fully repaid, withdrawals and transfers from your wallet and GKWTH are paused. Bills and shopping still work.</p>
            </div>
            {loan.balance > 0 ? (
                <div className="rounded-2xl border border-zinc-100 bg-zinc-50/60 p-6 space-y-4">
                    <div>
                        <p className={labelClass}>Waiting to be sent to your bank</p>
                        <p className="text-3xl font-black text-zinc-900">{naira(loan.balance)}</p>
                        <p className="text-xs text-zinc-500">We couldn&apos;t send your approved loan to your bank automatically. Send it again below.</p>
                    </div>
                    {overview.pendingBankPayouts > 0 && (
                        <p className="text-xs font-bold text-amber-600">A transfer to your bank is still being confirmed.</p>
                    )}
                    <WithdrawBalanceForm loan={loan} overview={overview} />
                </div>
            ) : (
                <p className="flex items-center gap-2 text-sm text-zinc-500">
                    <Landmark size={16} className="text-emerald-600" />
                    {overview.pendingBankPayouts > 0
                        ? 'Your loan is on its way to your bank account. The transfer is still being confirmed.'
                        : `Your loan was sent to your ${overview.bankName ?? 'bank'} account${overview.accountNumberLast4 ? ` ending ${overview.accountNumberLast4}` : ''}.`}
                </p>
            )}
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-6 space-y-4">
                <div>
                    <p className={labelClass}>Repay your loan</p>
                    <p className="text-xs text-zinc-500">
                        You owe {naira(loan.outstanding)}{loan.lateFeeAmount > 0 ? `, including a ${naira(loan.lateFeeAmount)} late fee` : ''}.
                        {loan.status !== 'overdue' && lock.lateFeePercent > 0 && ` If anything is unpaid after the due date, a one-off ${lock.lateFeePercent}% late fee is added.`}
                    </p>
                </div>
                <RepayForm key={loan.outstanding} loan={loan} onSettled={onSettled} />
                <RepaymentHistory repayments={overview.repayments} />
            </div>
        </SectionCard>
    );
}

/** Only the accounts the backend allows (COOP_FEATURE_USERS) get the page; everyone else sees nothing of it. */
export default function CooperativePage() {
    const { user } = useAppSelector((state) => state.auth);
    if (!user) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-zinc-400" /></div>;
    if (!user.canUseCooperative) {
        return (
            <div className="max-w-4xl">
                <SectionCard icon={<ShieldAlert size={20} />} iconClass="bg-zinc-100 text-zinc-500" title="Page not available">
                    <p className="text-sm text-zinc-500 font-medium">This page isn&apos;t available on your account.</p>
                </SectionCard>
            </div>
        );
    }
    return <CooperativeContent />;
}

function CooperativeContent() {
    const { data, isLoading, refetch } = useGetCoopOverviewQuery();
    const [joining, setJoining] = useState<CoopPlan | null>(null);
    const overview = data?.data;
    const membership = overview?.membership ?? null;
    const onSettled = useCallback(() => { refetch(); }, [refetch]);
    const { poll } = usePaymentPoller(onSettled);

    // Back from Paga's card checkout: confirm the payment.
    useEffect(() => {
        const redirect = consumePagaRedirect();
        if (!redirect) return;
        const reference = sessionStorage.getItem(PENDING_REF_KEY) || redirect.reference;
        if (!redirect.success) {
            toast.error('Payment was not completed. Please try again.');
            return;
        }
        toast.info('Confirming your payment…');
        poll(reference);
    }, [poll]);

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-4xl font-black tracking-tighter text-zinc-900">Cooperative</h1>
                <p className="text-zinc-500 font-medium max-w-2xl">
                    Save any amount throughout your plan&apos;s savings period. Once the period ends, you may qualify for a loan of up to a
                    multiple of your total savings, depending on the plan you choose.
                </p>
            </div>

            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl space-y-6">
                {overview && <GuarantorRequestsCard requests={overview.guarantorRequests} guaranteeing={overview.guaranteeing} />}
                {isLoading || !overview ? (
                    <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-zinc-400" /></div>
                ) : !overview.eligible && membership?.status !== 'active' ? (
                    <SectionCard icon={<ShieldAlert size={20} />} iconClass="bg-zinc-100 text-zinc-500" title="Not available">
                        <p className="text-sm text-zinc-500 font-medium">{overview.ineligibleReason}</p>
                    </SectionCard>
                ) : !membership || membership.status === 'rejected' ? (
                    <SectionCard icon={<PiggyBank size={20} />} iconClass="bg-indigo-50 text-indigo-600" title="Apply to join">
                        {membership?.status === 'rejected' && (
                            <div className="flex gap-3 rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">
                                <XCircle size={18} className="shrink-0 mt-0.5" />
                                <div><p className="font-black">Your last application wasn&apos;t approved</p><p>Reason: {membership.rejectionReason}</p><p className="mt-1">The fee for that application isn&apos;t refunded. To apply again, fill the form below and pay the fee again.</p></div>
                            </div>
                        )}
                        <ol className="list-decimal pl-5 text-sm text-zinc-500 font-medium leading-relaxed space-y-1">
                            <li>Fill in this form.</li>
                            <li>Pay the one-off membership fee{overview.membershipFee > 0 ? ` of ${naira(overview.membershipFee)}` : ''}. It isn&apos;t refundable.</li>
                            <li>As soon as your payment is confirmed, you&apos;re a member and can join any plan. Guarantors are only needed later, when you request a loan.</li>
                        </ol>
                        <MembershipFormCard key={membership?.status ?? 'new'} membership={membership} />
                    </SectionCard>
                ) : membership.status === 'awaiting_payment' ? (
                    <MembershipFeeCard membership={membership} fee={overview.membershipFee} refetch={onSettled} />
                ) : membership.status === 'awaiting_guarantors' || membership.status === 'pending_review' ? (
                    // Only older applications can still be here (a migration activates them).
                    <SectionCard icon={<Clock size={20} />} iconClass="bg-amber-50 text-amber-600" title="Application under review">
                        <p className="text-sm text-zinc-500 font-medium leading-relaxed">
                            Your fee is paid. Your membership is being activated, and you&apos;ll get a notification when it&apos;s done.
                        </p>
                    </SectionCard>
                ) : overview.openLock?.status === 'pending_deposit' ? (
                    <PendingDepositCard lock={overview.openLock} />
                ) : overview.openLock?.status === 'locked' ? (
                    <SavingCard lock={overview.openLock} deposits={overview.deposits} onDone={onSettled} />
                ) : overview.openLock?.status === 'matured' ? (
                    <MaturedCard lock={overview.openLock} loan={overview.loan} rules={overview.guarantorRules} overview={overview} />
                ) : overview.openLock?.status === 'loan_requested' ? (
                    <LoanRequestedCard lock={overview.openLock} loan={overview.loan} rules={overview.guarantorRules} />
                ) : overview.openLock?.status === 'loan_active' && overview.loan ? (
                    <ActiveLoanCard lock={overview.openLock} loan={overview.loan} overview={overview} onSettled={onSettled} />
                ) : overview.openLock ? (
                    <SectionCard icon={<PiggyBank size={20} />} iconClass="bg-indigo-50 text-indigo-600" title={overview.openLock.planName}>
                        <PlanTerms lock={overview.openLock} />
                    </SectionCard>
                ) : (
                    <>
                    {overview.loan && overview.loan.balance > 0 && <LeftoverBalanceCard loan={overview.loan} overview={overview} />}
                    <SectionCard icon={<PiggyBank size={20} />} iconClass="bg-emerald-50 text-emerald-600" title="Cooperative plans">
                        <p className="text-sm text-zinc-500 font-medium">You&apos;re a cooperative member. Choose a plan below. You can be on one plan at a time.</p>
                        {overview.plans.length === 0 ? (
                            <p className="text-sm text-zinc-500">No plans are available right now. Please check back later.</p>
                        ) : (
                            <div className="grid gap-4 md:grid-cols-2">
                                {overview.plans.map((p) => <PlanCard key={p.id} plan={p} onJoin={setJoining} />)}
                            </div>
                        )}
                    </SectionCard>
                    </>
                )}
                {membership?.status === 'active' && overview?.openLock && overview.openLock.status !== 'pending_deposit' && (
                    <SavingsStatement deposits={overview.deposits} lock={overview.openLock} />
                )}
                {membership?.status === 'active' && (overview?.pastPlanCount ?? 0) > 0 && <PastPlans />}
            </motion.div>

            <JoinPlanDialog plan={joining} onClose={() => { setJoining(null); refetch(); }} onSettled={onSettled} />
        </div>
    );
}
