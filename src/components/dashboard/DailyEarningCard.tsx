'use client';

import { Card, CardContent } from '@/components/ui/card';
import { ChevronRight, Coins } from 'lucide-react';
import type { DailyEarningProgress } from '@/types';

interface DailyEarningCardProps {
    progress: DailyEarningProgress;
    onOpen: () => void;
}

/** Migrated partners: progress toward the daily earning; opens DailyEarningModal. */
export default function DailyEarningCard({ progress, onOpen }: DailyEarningCardProps) {
    const percent = Math.min(Math.round((progress.referralCount / progress.referralTarget) * 100), 100);
    const summary = progress.eligible
        ? "You're earning daily."
        : !progress.hasReferralTarget
            ? `Bring ${progress.referralsLeft.toLocaleString()} more ${progress.referralsLeft === 1 ? 'person' : 'people'} to start earning daily.`
            : 'See what you still need to start earning daily.';

    return (
        <Card
            role="button"
            tabIndex={0}
            onClick={onOpen}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpen()}
            className="relative h-full overflow-hidden transition-all duration-500 bg-white border-none shadow-sm cursor-pointer rounded-3xl hover:shadow-xl"
        >
            <div className="absolute top-0 right-0 w-32 h-32 -mt-10 -mr-10 rounded-full bg-amber-400/10 blur-3xl" />
            <CardContent className="relative p-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="flex items-center justify-center w-12 h-12 shrink-0 text-amber-600 rounded-2xl bg-amber-50">
                            <Coins size={24} />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-400">Daily Earning</p>
                            <p className="text-base font-black text-zinc-900">
                                {progress.referralCount.toLocaleString()} / {progress.referralTarget} people
                            </p>
                        </div>
                    </div>
                    <ChevronRight size={20} className="shrink-0 text-zinc-300" />
                </div>
                <div className="w-full h-2 mb-3 overflow-hidden rounded-full bg-zinc-100">
                    <div className="h-full rounded-full bg-amber-500" style={{ width: `${percent}%` }} />
                </div>
                <p className="text-xs font-semibold text-zinc-500">{summary}</p>
            </CardContent>
        </Card>
    );
}
