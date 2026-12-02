'use client';

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Copy, Loader2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCheckPatronFundingStatusQuery, useTopUpPatronGroupMutation } from "@/store/api/patronApi";
import type { PagaVirtualAccountDetails } from "@/types";

/** Keep in sync with topUpGroupSchema in the backend. */
const MIN_TOP_UP = 1000;
/** How long to keep checking for the transfer before telling the patron it will show up later. */
const POLL_LIMIT_MS = 5 * 60 * 1000;

interface TopUpOrganizationModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    currentBalance: number;
    onSuccess: () => void;
}

type Payment = { reference: string; amount: number; subtotal: number; charge: number; account_detail: PagaVirtualAccountDetails };

export function TopUpOrganizationModal({ open, onOpenChange, currentBalance, onSuccess }: TopUpOrganizationModalProps) {
    const currency = '₦'; // patrons are always in naira
    const [amount, setAmount] = useState('');
    const [step, setStep] = useState<'input' | 'payment' | 'polling'>('input');
    const [payment, setPayment] = useState<Payment | null>(null);
    const [pollStart, setPollStart] = useState<number | null>(null);

    const [topUp, { isLoading }] = useTopUpPatronGroupMutation();

    const { data: statusData } = useCheckPatronFundingStatusQuery(payment?.reference ?? '', {
        skip: step !== 'polling' || !payment?.reference,
        pollingInterval: 5000,
    });

    const reset = () => {
        setAmount('');
        setStep('input');
        setPayment(null);
        setPollStart(null);
    };

    const handleClose = () => {
        onOpenChange(false);
        reset();
    };

    useEffect(() => {
        if (step !== 'polling') return;
        if (statusData?.data?.status === 'success') {
            toast.success('Top-up received! Your organization balance has been updated.');
            onSuccess();
            handleClose();
        } else if (pollStart && Date.now() - pollStart > POLL_LIMIT_MS) {
            toast.info('We are still waiting for your transfer. Your balance will update automatically once it is confirmed.');
            handleClose();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [statusData, step, pollStart]);

    const handleInitiate = async () => {
        const numAmount = Number(amount);
        if (!numAmount || numAmount < MIN_TOP_UP) {
            toast.error(`Minimum top-up is ${currency}${MIN_TOP_UP.toLocaleString()}`);
            return;
        }
        try {
            const res = await topUp({ amount: numAmount }).unwrap();
            if (!res.data) throw new Error('No payment details returned');
            setPayment(res.data);
            setStep('payment');
        } catch (err: unknown) {
            const error = err as { data?: { message?: string } };
            toast.error(error.data?.message || 'Failed to start the top-up');
        }
    };

    const copy = (text: string) => {
        navigator.clipboard.writeText(text);
        toast.success('Copied to clipboard');
    };

    return (
        <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose(); }}>
            <DialogContent className="sm:max-w-[500px] rounded-[2.5rem] p-0 overflow-y-auto overflow-x-hidden border-none shadow-2xl">
                <div className="relative p-8 overflow-hidden text-white bg-emerald-600">
                    <div className="absolute top-0 right-0 w-40 h-40 translate-x-1/2 -translate-y-1/2 rounded-full bg-white/10 blur-3xl" />
                    <DialogHeader className="relative z-10">
                        <DialogTitle className="text-3xl font-black tracking-tighter">Top Up Organization</DialogTitle>
                        <DialogDescription className="font-medium text-emerald-50/80">
                            Add money to your organization balance by bank transfer. You can then credit it to your sub-patrons&apos; patronage wallets so they can register customers.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="p-8 space-y-6">
                    {step === 'input' && (
                        <>
                            <div className="flex items-center gap-3 p-4 bg-zinc-50 rounded-2xl">
                                <div className="flex items-center justify-center w-10 h-10 bg-white shadow-sm rounded-xl text-zinc-400">
                                    <Wallet size={20} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Current Organization Balance</p>
                                    <p className="text-lg font-black tracking-tighter text-zinc-900">{currency}{currentBalance.toLocaleString()}</p>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Amount to Add</Label>
                                <div className="relative">
                                    <span className="absolute font-black -translate-y-1/2 left-4 top-1/2 text-zinc-400">{currency}</span>
                                    <Input
                                        type="number"
                                        inputMode="numeric"
                                        min={MIN_TOP_UP}
                                        value={amount}
                                        onChange={(e) => setAmount(e.target.value)}
                                        placeholder={MIN_TOP_UP.toLocaleString()}
                                        className="pl-10 pr-4 text-xl font-black border-none h-14 rounded-xl bg-zinc-50 text-zinc-900 placeholder:text-zinc-300 focus-visible:ring-2 focus-visible:ring-emerald-600/20"
                                    />
                                </div>
                                <p className="text-xs font-medium text-zinc-500">
                                    Minimum {currency}{MIN_TOP_UP.toLocaleString()}. A small bank transfer charge (max {currency}1,000) is added on the next step.
                                </p>
                            </div>

                            <Button
                                onClick={handleInitiate}
                                disabled={isLoading}
                                className="w-full h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-widest"
                            >
                                {isLoading ? <Loader2 className="animate-spin" /> : 'Generate Payment Details'}
                            </Button>
                        </>
                    )}

                    {step === 'payment' && payment && (
                        <>
                            <div className="p-6 space-y-4 border bg-zinc-50 rounded-3xl border-zinc-100">
                                <div className="flex items-center justify-between pb-4 border-b border-zinc-200">
                                    <span className="text-xs font-bold uppercase text-zinc-500">Bank Name</span>
                                    <span className="text-sm font-black text-zinc-900">{payment.account_detail.bank_name}</span>
                                </div>
                                <div className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-200">
                                    <span className="text-xs font-bold uppercase text-zinc-500">Account Name</span>
                                    <span className="text-sm font-black text-right text-zinc-900">{payment.account_detail.account_name}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold uppercase text-zinc-500">Account Number</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xl font-black text-emerald-600">{payment.account_detail.account_number}</span>
                                        <button onClick={() => copy(payment.account_detail.account_number)} aria-label="Copy account number" className="p-2 transition-colors text-zinc-400 hover:text-emerald-600">
                                            <Copy size={16} />
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="p-4 space-y-1 text-sm rounded-2xl bg-zinc-50">
                                <div className="flex justify-between font-medium text-zinc-500"><span>Top-up</span><span>{currency}{payment.subtotal.toLocaleString()}</span></div>
                                <div className="flex justify-between font-medium text-zinc-500"><span>Transfer charge</span><span>{currency}{payment.charge.toLocaleString()}</span></div>
                                <div className="flex justify-between pt-1 font-black text-zinc-900"><span>Total to transfer</span><span>{currency}{payment.amount.toLocaleString()}</span></div>
                            </div>

                            <div className="p-4 text-center rounded-2xl bg-orange-50">
                                <p className="text-sm font-bold text-orange-800">
                                    Transfer exactly {currency}{payment.amount.toLocaleString()} to the account above.
                                    {payment.account_detail.expiry_date ? ` The account expires at ${payment.account_detail.expiry_date}.` : ''}
                                </p>
                            </div>

                            <Button
                                onClick={() => { setStep('polling'); setPollStart(Date.now()); }}
                                className="w-full text-sm font-black tracking-widest text-white uppercase h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700"
                            >
                                I Have Transferred The Money <ArrowRight className="ml-2" size={18} />
                            </Button>
                        </>
                    )}

                    {step === 'polling' && (
                        <div className="py-8 space-y-4 text-center">
                            <Loader2 size={40} className="mx-auto animate-spin text-emerald-600" />
                            <h4 className="text-2xl font-black tracking-tight text-zinc-900">Confirming your transfer</h4>
                            <p className="px-6 text-xs font-bold leading-relaxed tracking-widest uppercase text-zinc-400">
                                This can take a few minutes. You can close this window. Your balance updates automatically once the transfer is confirmed.
                            </p>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
