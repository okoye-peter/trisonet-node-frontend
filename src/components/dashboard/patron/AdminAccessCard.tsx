'use client';

import { Card } from '@/components/ui/card';
import { formatNaira } from '@/lib/shopUtils';
import type { PatronAdminMemberInfo } from '@/store/api/patronApi';

type AdminMember = NonNullable<PatronAdminMemberInfo['adminMember']>;

const STATUS_NOTE: Record<AdminMember['status'], string | null> = {
    open: null,
    not_funded: 'No first funding in your patronage wallet yet, so the admin has nothing to use.',
    quota_used: 'Ended: the admin has used its half of your first funding.',
    first_funding_used: 'Ended: your first funding has been used up. The admin will not use any money you fund from now on.',
    needs_funding: "Your patronage wallet can't pay for a registration right now.",
};

/**
 * Shows the patron exactly what the Trisonet admin may use from their patronage wallet: half of the
 * registrations their FIRST funding pays for, and nothing once that first funding is used up.
 */
export function AdminAccessCard({ adminMember }: { adminMember: AdminMember }) {
    const { firstFunding, firstFundingSlots, adminQuota, adminUsed, registrations, availableSlots, status } = adminMember;
    const spent = Math.min(registrations, firstFundingSlots);
    const spentPct = firstFundingSlots > 0 ? Math.round((spent / firstFundingSlots) * 100) : 0;
    const note = STATUS_NOTE[status];
    const ended = status === 'first_funding_used' || status === 'quota_used';

    return (
        <Card className="bg-indigo-50/60 rounded-[2rem] border border-indigo-100 p-6 space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="flex items-start gap-3">
                    <div className="flex items-center justify-center w-10 h-10 text-xs font-black text-white bg-indigo-600 rounded-2xl shrink-0">T</div>
                    <div>
                        <p className="text-sm font-black text-zinc-900">
                            {adminMember.name}
                            <span className="ml-2 text-[10px] font-bold uppercase tracking-widest text-indigo-600 bg-white px-2 py-0.5 rounded-md">Managed by Trisonet</span>
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                            The admin can register customers on your behalf, each paid from your patronage wallet ({formatNaira(adminMember.activationFee)}).
                            It can only use <strong>half of your first funding</strong>, and stops for good once that first funding is used up:
                            money you fund later is never used by the admin.
                        </p>
                    </div>
                </div>
                <span className={`self-start px-3 py-1 rounded-lg text-xs font-black uppercase tracking-widest whitespace-nowrap ${availableSlots > 0 ? 'bg-emerald-50 text-emerald-600' : ended ? 'bg-zinc-100 text-zinc-500' : 'bg-rose-50 text-rose-600'}`}>
                    {ended ? 'Access ended' : `${availableSlots.toLocaleString()} slot(s) available`}
                </span>
            </div>

            {firstFundingSlots > 0 && (
                <div className="grid gap-3 sm:grid-cols-3">
                    <div className="p-3 bg-white rounded-xl">
                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Your first funding</p>
                        <p className="text-sm font-black text-zinc-900">{formatNaira(firstFunding)}</p>
                        <p className="text-[10px] font-bold text-zinc-400">pays for {firstFundingSlots.toLocaleString()} registration(s)</p>
                    </div>
                    <div className="p-3 bg-white rounded-xl">
                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Admin&apos;s share</p>
                        <p className="text-sm font-black text-zinc-900">{adminUsed.toLocaleString()} of {adminQuota.toLocaleString()} used</p>
                        <p className="text-[10px] font-bold text-zinc-400">half of your first funding</p>
                    </div>
                    <div className="p-3 bg-white rounded-xl">
                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">First funding used</p>
                        <p className="text-sm font-black text-zinc-900">{spent.toLocaleString()} of {firstFundingSlots.toLocaleString()}</p>
                        <div className="h-1.5 mt-1 overflow-hidden rounded-full bg-zinc-100">
                            <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${spentPct}%` }} />
                        </div>
                    </div>
                </div>
            )}

            {note && <p className={`text-xs font-bold ${ended ? 'text-zinc-500' : 'text-amber-600'}`}>{note}</p>}
        </Card>
    );
}
