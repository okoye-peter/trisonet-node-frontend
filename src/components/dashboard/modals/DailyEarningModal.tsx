'use client';

import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Circle, Coins, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DailyEarningProgress } from '@/types';

const noopSubscribe = () => () => {};

interface DailyEarningModalProps {
    isOpen: boolean;
    onClose: () => void;
    progress?: DailyEarningProgress | null;
    stateName?: string | null;
}

/** Shown to migrated partners: what they still need for the daily earning (10 activated people, state target, verification). */
export function dailyEarningChecklist(progress: DailyEarningProgress, stateName?: string | null) {
    return [
        {
            done: progress.hasReferralTarget,
            label: `Bring ${progress.referralTarget} activated people`,
            detail: progress.hasReferralTarget
                ? `Done - you have ${progress.referralCount.toLocaleString()}.`
                : `You have ${progress.referralCount.toLocaleString()} of ${progress.referralTarget}. Bring ${progress.referralsLeft.toLocaleString()} more.`,
        },
        {
            done: progress.stateTargetMet,
            label: 'Your state hits its weekly target',
            detail: !progress.hasState
                ? 'Pick your state on the dashboard first.'
                : progress.stateTargetMet
                    ? `${stateName ?? 'Your state'} hit last week's target.`
                    : `${stateName ?? 'Your state'} didn't hit last week's target. Help it hit this week's.`,
        },
        {
            done: progress.verified,
            label: 'Verify your account',
            detail: progress.verified ? 'Done.' : 'Complete your verification on the dashboard.',
        },
    ];
}

export default function DailyEarningModal({ isOpen, onClose, progress, stateName }: DailyEarningModalProps) {
    // Portal to body (client only): the dashboard wraps modals in a transformed motion.div.
    const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
    if (!mounted) return null;

    const target = progress?.referralTarget ?? 10;
    const count = progress?.referralCount ?? 0;
    const percent = Math.min(Math.round((count / target) * 100), 100);

    return createPortal(
        <AnimatePresence>
            {isOpen && progress && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="fixed inset-0 overflow-y-auto overscroll-contain z-100 flex p-4 bg-black/40 backdrop-blur-sm"
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.92, y: 24 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, y: 24 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                        onClick={(e) => e.stopPropagation()}
                        className="m-auto relative w-full max-w-md overflow-hidden bg-white shadow-2xl rounded-3xl"
                    >
                        <div className="relative p-6 pb-8 overflow-hidden bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600">
                            <div className="absolute top-0 right-0 w-40 h-40 -mt-12 -mr-12 rounded-full bg-white/10 blur-2xl" />
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label="Close"
                                className="absolute z-10 flex items-center justify-center w-8 h-8 text-white rounded-full top-4 right-4 bg-white/20 hover:bg-white/30"
                            >
                                <X size={16} />
                            </button>
                            <div className="relative flex items-center gap-3">
                                <div className="flex items-center justify-center border w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-sm border-white/30">
                                    <Coins size={22} className="text-white" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/70">Daily Earning</p>
                                    <h2 className="text-2xl font-black leading-tight text-white">
                                        {progress.eligible ? "You're earning daily" : 'Start earning daily'}
                                    </h2>
                                </div>
                            </div>

                            <div className="relative mt-5 space-y-1.5">
                                <div className="flex justify-between text-[11px] font-black uppercase tracking-widest text-white/80">
                                    <span>People brought</span>
                                    <span>{count.toLocaleString()} / {target}</span>
                                </div>
                                <div className="h-2.5 w-full rounded-full bg-white/20 overflow-hidden">
                                    <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${percent}%` }}
                                        transition={{ duration: 1.4, delay: 0.2, ease: 'easeOut' }}
                                        className="h-full rounded-full bg-white/80"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="p-6 space-y-4">
                            {!progress.hasReferralTarget && (
                                <p className="text-sm leading-relaxed text-center text-zinc-600">
                                    Congratulations on migrating! To start earning daily, you need{' '}
                                    <span className="font-black text-zinc-900">{target} activated people</span> that you brought.
                                    {count > 0 ? (
                                        <> You already have <span className="font-black text-zinc-900">{count.toLocaleString()}</span>
                                            {count === 1 ? ' (the person who helped you migrate counts)' : ', including the person who helped you migrate'}
                                            {' '}- bring <span className="font-black text-amber-600">{progress.referralsLeft.toLocaleString()} more {progress.referralsLeft === 1 ? 'person' : 'people'}</span>.</>
                                    ) : (
                                        <> Bring <span className="font-black text-amber-600">{target} people</span>.</>
                                    )}
                                </p>
                            )}

                            <ul className="space-y-2">
                                {dailyEarningChecklist(progress, stateName).map((item) => (
                                    <li key={item.label} className={`flex items-start gap-3 p-3 rounded-2xl ${item.done ? 'bg-emerald-50' : 'bg-zinc-50'}`}>
                                        {item.done
                                            ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500" />
                                            : <Circle size={18} className="mt-0.5 shrink-0 text-zinc-300" />}
                                        <div className="min-w-0">
                                            <p className={`text-sm font-black ${item.done ? 'text-emerald-700' : 'text-zinc-800'}`}>{item.label}</p>
                                            <p className="text-xs font-semibold text-zinc-500">{item.detail}</p>
                                        </div>
                                    </li>
                                ))}
                            </ul>

                            <Button
                                onClick={onClose}
                                className="w-full h-12 text-xs font-black tracking-wider text-white uppercase rounded-2xl bg-amber-500 hover:bg-amber-600"
                            >
                                Got it
                            </Button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}
