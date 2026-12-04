'use client';

import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CoopGuarantee } from '@/store/api/coopApi';

const noopSubscribe = () => () => {};

interface GuarantorRequestModalProps {
    isOpen: boolean;
    onClose: () => void;
    requests: CoopGuarantee[];
}

/**
 * Tells a user, after login, that people they referred want them as their cooperative guarantor.
 * Accepting needs their transaction PIN, so they answer on the Cooperative page.
 */
export default function GuarantorRequestModal({ isOpen, onClose, requests }: GuarantorRequestModalProps) {
    // Portal to body: the dashboard wraps modals in a transformed motion.div (see NextOfKinModal).
    const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
    if (!mounted) return null;

    const first = requests[0];
    const others = requests.length - 1;

    return createPortal(
        <AnimatePresence>
            {isOpen && first && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="fixed inset-0 overflow-y-auto overscroll-contain z-100 flex p-4 bg-black/40 backdrop-blur-sm"
                >
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="guarantor-request-title"
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.92, y: 24 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, y: 24 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                        className="m-auto relative w-full max-w-md bg-white shadow-2xl rounded-3xl"
                    >
                        <div className="relative p-6 overflow-hidden rounded-t-3xl bg-gradient-to-br from-violet-500 via-violet-600 to-purple-700">
                            <div className="absolute top-0 right-0 w-40 h-40 -mt-12 -mr-12 rounded-full bg-white/10 blur-2xl" />
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label="Close"
                                className="absolute top-4 right-4 flex items-center justify-center w-8 h-8 rounded-full bg-white/15 text-white hover:bg-white/25"
                            >
                                <X size={16} />
                            </button>
                            <div className="relative flex items-center gap-3 pr-8">
                                <div className="flex items-center justify-center border w-11 h-11 shrink-0 rounded-2xl bg-white/20 backdrop-blur-sm border-white/30">
                                    <ShieldCheck size={22} className="text-white" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/70">Cooperative</p>
                                    <h2 id="guarantor-request-title" className="text-xl font-black leading-tight text-white sm:text-2xl">
                                        {requests.length > 1 ? 'Guarantor requests' : 'Guarantor request'}
                                    </h2>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 space-y-5">
                            <p className="text-sm font-medium text-zinc-600">
                                <span className="font-black text-zinc-900">{first.applicantName}</span>
                                {others > 0 && <> and <span className="font-black text-zinc-900">{others} other{others > 1 ? 's' : ''}</span></>}
                                {' '}{others > 0 ? 'are' : 'is'} asking you to guarantee {others > 0 ? 'their' : 'a'} cooperative loan.
                            </p>

                            <ul className="space-y-2 max-h-48 overflow-y-auto">
                                {requests.map((r) => (
                                    <li key={r.id} className="rounded-2xl border border-violet-100 bg-violet-50/50 px-4 py-3">
                                        <p className="font-bold text-zinc-900">
                                            {r.applicantName}{' '}
                                            <span className="font-medium text-zinc-500">
                                                · {new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(r.loanAmount)} loan
                                            </span>
                                        </p>
                                        <p className="text-xs text-zinc-500">{[r.applicantUsername && `@${r.applicantUsername}`, r.applicantPimId].filter(Boolean).join(' · ')}</p>
                                    </li>
                                ))}
                            </ul>

                            <p className="text-xs text-zinc-500">
                                You won&apos;t have to pay their loan. If they fall behind on repaying it, withdrawals from your wallet are paused until they repay.
                            </p>

                            <div className="flex flex-col-reverse gap-2 sm:flex-row">
                                <Button variant="outline" onClick={onClose} className="h-12 flex-1 rounded-2xl font-black uppercase tracking-widest text-xs">
                                    Later
                                </Button>
                                <Button
                                    render={<Link href="/cooperative" onClick={onClose} />}
                                    className="h-12 flex-1 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-black uppercase tracking-widest text-xs"
                                >
                                    Review request{requests.length > 1 ? 's' : ''}
                                </Button>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body,
    );
}
