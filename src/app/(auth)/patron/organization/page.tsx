'use client';

import { motion, Variants, AnimatePresence } from 'framer-motion';
import {
    Shield,
    Building2,
    Users,
    Globe,
    ArrowUpRight,
    UserPlus,
    History,
    Mail,
    Phone,
    User,
    ChevronRight,
    ChevronLeft,
    TrendingUp,
    ShieldCheck,
    Briefcase,
    Wallet,
    PlusCircle
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { TopUpOrganizationModal } from '@/components/dashboard/patron/TopUpOrganizationModal';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useGetPatronDashboardQuery } from '@/store/api/patronApi';
import LoadingScreen from '@/components/LoadingScreen';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import type { User as UserType, PatronGroupTransaction } from '@/types';

import { AddMemberModal } from '@/components/dashboard/patron/AddMemberModal';

/** Max patrons per organization, leader included (backend MAX_PATRONS_PER_GROUP; the API also returns meta.maxPatrons). */
const MAX_PATRONS = 10;
import { CreditMemberModal } from '@/components/dashboard/patron/CreditMemberModal';
import { CreateOrganizationForm } from '@/components/dashboard/patron/CreateOrganizationForm';
import { FundOrganizationModal, FundingRequiredCard } from '@/components/dashboard/patron/FundOrganizationModal';
import { useCurrencySymbol } from '@/hooks/useCurrencySymbol';


const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1
        }
    }
};

const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    show: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.6,
            ease: [0.22, 1, 0.36, 1]
        }
    }
};

const coPatronColumns: ColumnDef<UserType>[] = [
    {
        accessorKey: "name",
        header: "Sub-Patron Name",
        cell: ({ row }) => (
            <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-linear-to-br from-orange-500 to-rose-500 flex items-center justify-center font-bold text-white text-[10px] shadow-lg shadow-rose-100">
                    {row.original.name[0]}
                </div>
                <div>
                    <p className="font-bold text-zinc-900 text-xs leading-none">{row.original.name}</p>
                    <p className="text-[10px] text-zinc-400 mt-1">{row.original.email}</p>
                </div>
            </div>
        ),
    },
    {
        accessorKey: "phone",
        header: "Phone",
        cell: ({ row }) => (
            <span className="text-[10px] font-bold text-zinc-600">
                {row.original.phone}
            </span>
        )
    },
    {
        accessorKey: "createdAt",
        header: "Added",
        cell: ({ row }) => (
            <span className="text-[10px] text-zinc-500">
                {new Date(row.original.createdAt).toLocaleDateString()}
            </span>
        )
    }
];


const PLANS = [
    { id: 'bronze', name: 'Bronze Patron', min: 1000000 },
    { id: 'silver', name: 'Silver Patron', min: 10000000 },
    { id: 'gold', name: 'Gold Patron', min: 50000000 },
    { id: 'diamond', name: 'Diamond Patron', min: 100000000 },
    { id: 'platinum', name: 'Platinum Patron', min: 1000000000 },
];

export default function PatronOrganizationPage() {
    // const currency = useCurrencySymbol();
    const currency = '₦';
    // Recent Activity page (10 per page); members aren't listed here, so they stay on page 1.
    const [txPage, setTxPage] = useState(1);
    const [activeTab, setActiveTab] = useState<'copatrons' | 'transactions'>('copatrons');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isCreditModalOpen, setIsCreditModalOpen] = useState(false);
    const [isTopUpModalOpen, setIsTopUpModalOpen] = useState(false);
    const user = useAppSelector((state) => state.auth.user);
    const [isFundModalOpen, setIsFundModalOpen] = useState(true);
    const router = useRouter();

    // Only the organization leader sees the organization page (client rule 2026-12-11); sub-patrons go to their dashboard.
    const isSubPatron = !!user?.isGroupPatron && !user?.isOrganizationLeader;
    useEffect(() => {
        if (isSubPatron) router.replace('/patron/dashboard');
    }, [isSubPatron, router]);

    const { data: dashboardData, isLoading, isFetching, isError, refetch } = useGetPatronDashboardQuery({ page: 1, txPage });

    const patronGroup = dashboardData?.data?.patronGroup;
    const meta = dashboardData?.data?.meta;
    const coPatrons = dashboardData?.data?.coPatrons || [];
    const transactions = dashboardData?.data?.transactions || [];
    const txMeta = meta?.transactions;
    const txTotalPages = txMeta?.totalPages || 1;
    const txTotal = txMeta?.total || 0;
    const txFrom = txTotal === 0 ? 0 : (txPage - 1) * 10 + 1;
    const txTo = Math.min(txPage * 10, txTotal);

    const stats = useMemo(() => [
        {
            label: 'Organization Wallet',
            value: `${currency}${(meta?.walletBalance || 0).toLocaleString()}`,
            icon: Wallet,
            color: 'text-emerald-600',
            bg: 'bg-emerald-50'
        },
        {
            label: 'Sub-Patrons (incl. you)',
            value: `${meta?.totalPatrons || 0} / ${meta?.maxPatrons || MAX_PATRONS}`,
            icon: Users,
            color: 'text-indigo-600',
            bg: 'bg-indigo-50'
        },
        {
            label: 'Total Beneficiaries',
            value: meta?.totalBeneficiaries || 0,
            icon: ShieldCheck,
            color: 'text-purple-600',
            bg: 'bg-purple-50'
        },
    ], [meta]);


    const isUnfunded = patronGroup && !patronGroup.isFunded;
    // Only the leader of a funded group organization can top up (the API enforces the same).
    // PHP-created organizations have a NULL type, so only an explicit 'individual' is excluded.
    const canTopUp = !!patronGroup && !isUnfunded && patronGroup.type !== 'individual'
        && String(patronGroup.userId) === String(user?.id);

    // At most MAX_PATRONS patrons per organization, the leader included (enforced by the API too).
    const maxPatrons = meta?.maxPatrons || MAX_PATRONS;
    const patronSlotsLeft = Math.max(0, maxPatrons - (meta?.totalPatrons || 0));
    const isOrganizationFull = !!meta && patronSlotsLeft === 0;

    if (isLoading || isSubPatron) return <LoadingScreen />;
    if (isError) return <div>Error loading dashboard</div>;

    if (!patronGroup) {
        return (
            <div className="min-h-[80vh] px-4 pt-10">
                <CreateOrganizationForm onSuccess={refetch} />
            </div>
        );
    }

    return (
        <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="space-y-10"
        >
            {isUnfunded && <FundingRequiredCard onOpen={() => setIsFundModalOpen(true)} />}
            {isUnfunded && isFundModalOpen && (
                <FundOrganizationModal
                    initialName={patronGroup.name || ''}
                    initialPlan={patronGroup.planName || 'Bronze'}
                    onSuccess={refetch}
                    onClose={() => setIsFundModalOpen(false)}
                />
            )}

            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 px-2">
                <div>
                    <div className="inline-flex items-center gap-2 mb-3 px-3 py-1 rounded-full bg-indigo-50 text-indigo-600">
                        <Building2 size={12} className="fill-indigo-600/20" />
                        <span className="text-[10px] font-black uppercase tracking-widest">Organizational Hub</span>
                    </div>
                    <h1 className="text-4xl lg:text-5xl font-black tracking-tighter text-zinc-900 leading-none">
                        {patronGroup?.name || 'Organization Profile'}
                    </h1>
                    <p className="mt-3 text-zinc-400 font-medium text-sm">
                        Central command for your organization&apos;s sub-patrons, finances, and growth.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    {/* <Button variant="outline" className="rounded-2xl border-zinc-200 hover:bg-zinc-50 h-14 px-8 font-black text-xs uppercase tracking-widest transition-all">
                        Edit Profile
                    </Button> */}
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {stats.map((stat, idx) => (
                    <motion.div key={idx} variants={itemVariants}>
                        <Card className="border-none bg-white rounded-[2rem] p-6 shadow-sm hover:shadow-xl transition-all duration-500 group">
                            <div className="flex items-center justify-between mb-4">
                                <div className={cn("p-3 rounded-2xl transition-transform group-hover:scale-110", stat.bg, stat.color)}>
                                    <stat.icon size={20} />
                                </div>
                                <ArrowUpRight size={16} className="text-zinc-200 group-hover:text-zinc-400 transition-colors" />
                            </div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">{stat.label}</p>
                            <h3 className="text-2xl font-black text-zinc-900 tracking-tighter mt-1">{stat.value}</h3>
                        </Card>
                    </motion.div>
                ))}
            </div>

            {/* Transparency: the admin may only use (half of) the organization's FIRST funding, through each patron it's credited to */}
            {patronGroup.firstFunding && patronGroup.firstFunding.amount > 0 && (() => {
                const { amount, distributed } = patronGroup.firstFunding;
                const left = Math.max(0, amount - distributed);
                const pct = Math.min(100, Math.round((distributed / amount) * 100));
                return (
                    <motion.div variants={itemVariants}>
                        <Card className="bg-white rounded-[2rem] p-6 border border-indigo-100 shadow-sm space-y-4">
                            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-600">First funding &amp; admin access</p>
                                    <p className="mt-1 text-xs leading-relaxed text-zinc-500 max-w-2xl">
                                        The Trisonet admin can only use your organization&apos;s first funding: half of the registrations it pays for,
                                        through the patron wallet of each patron you credit it to (yours included). Once it has all been credited out
                                        and used, the admin&apos;s access ends. Money you top up later is never used by the admin.
                                    </p>
                                </div>
                                <span className={cn("self-start px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest whitespace-nowrap", left > 0 ? "bg-amber-50 text-amber-700" : "bg-zinc-100 text-zinc-500")}>
                                    {left > 0 ? `${currency}${left.toLocaleString()} still to credit` : 'All credited out'}
                                </span>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-3">
                                <div className="p-3 rounded-xl bg-zinc-50">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">First funding</p>
                                    <p className="text-sm font-black text-zinc-900">{currency}{amount.toLocaleString()}</p>
                                </div>
                                <div className="p-3 rounded-xl bg-zinc-50">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Credited to patrons</p>
                                    <p className="text-sm font-black text-zinc-900">{currency}{distributed.toLocaleString()}</p>
                                </div>
                                <div className="p-3 rounded-xl bg-zinc-50">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Still to credit</p>
                                    <p className="text-sm font-black text-zinc-900">{currency}{left.toLocaleString()}</p>
                                    <div className="h-1.5 mt-1 overflow-hidden rounded-full bg-zinc-200">
                                        <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                                    </div>
                                </div>
                            </div>
                        </Card>
                    </motion.div>
                );
            })()}

            <div className="grid gap-10 lg:grid-cols-3">
                {/* Details & Leader Info */}
                <div className="lg:col-span-2 space-y-8">
                    <motion.div variants={itemVariants}>
                        <Card className="bg-white rounded-[2.5rem] p-8 border border-zinc-100 shadow-sm">
                            <div className="grid gap-10 md:grid-cols-2">
                                <div className="space-y-6">
                                    <h3 className="text-lg font-black tracking-tight text-zinc-900 flex items-center gap-2">
                                        <Briefcase className="text-indigo-600" size={18} /> Organization Details
                                    </h3>
                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Reference Number</p>
                                            <p className="text-sm font-bold text-zinc-700 mt-1">{patronGroup?.refNo}</p>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Established Date</p>
                                            <p className="text-sm font-bold text-zinc-700 mt-1">
                                                {patronGroup?.createdAt ? new Date(patronGroup.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : 'N/A'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-4 pt-2">
                                            <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                                                <Shield size={12} />
                                                <span className="text-[9px] font-black uppercase">Verified</span>
                                            </div>
                                            <div className="flex items-center gap-2 text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">
                                                <Globe size={12} />
                                                <span className="text-[9px] font-black uppercase">Public Entity</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-6 md:border-l md:border-zinc-50 md:pl-10">
                                    <h3 className="text-lg font-black tracking-tight text-zinc-900 flex items-center gap-2">
                                        <User className="text-indigo-600" size={18} /> Organization Leader
                                    </h3>
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-4">
                                            <div className="h-12 w-12 rounded-2xl bg-zinc-50 flex items-center justify-center text-zinc-400">
                                                <User size={24} />
                                            </div>
                                            <div>
                                                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Full Name</p>
                                                <p className="text-sm font-bold text-zinc-900 leading-none mt-1">{patronGroup?.owner?.name}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <div className="h-10 w-10 rounded-xl bg-zinc-50 flex items-center justify-center text-zinc-400">
                                                <Mail size={16} />
                                            </div>
                                            <div>
                                                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Email Address</p>
                                                <p className="text-sm font-bold text-zinc-600 mt-1">{patronGroup?.owner?.email}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <div className="h-10 w-10 rounded-xl bg-zinc-50 flex items-center justify-center text-zinc-400">
                                                <Phone size={16} />
                                            </div>
                                            <div>
                                                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Contact Phone</p>
                                                <p className="text-sm font-bold text-zinc-600 mt-1">{patronGroup?.owner?.phone || 'N/A'}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </Card>
                    </motion.div>

                    {/* Data Explorer */}
                    <motion.div variants={itemVariants} className="space-y-6">
                        <div className="flex items-center justify-between px-2">
                            <div className="flex items-center gap-6">
                                
                                <button
                                    onClick={() => setActiveTab('copatrons')}
                                    className={cn(
                                        "text-xl font-black tracking-tighter transition-all relative pb-2",
                                        activeTab === 'copatrons' ? "text-zinc-900" : "text-zinc-300 hover:text-zinc-400"
                                    )}
                                >
                                    Sub-Patrons
                                    {activeTab === 'copatrons' && (
                                        <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-1 bg-orange-600 rounded-full" />
                                    )}
                                </button>
                                <button
                                    onClick={() => setActiveTab('transactions')}
                                    className={cn(
                                        "text-xl font-black tracking-tighter transition-all relative pb-2",
                                        activeTab === 'transactions' ? "text-zinc-900" : "text-zinc-300 hover:text-zinc-400"
                                    )}
                                >
                                    Recent Activity
                                    {activeTab === 'transactions' && (
                                        <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-1 bg-indigo-600 rounded-full" />
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className="rounded-[2rem] bg-white p-8 shadow-sm border border-zinc-100 overflow-hidden">
                            {activeTab === 'copatrons' ? (
                                <DataTable
                                    columns={coPatronColumns}
                                    data={coPatrons}
                                    searchKey="name"
                                    searchPlaceholder="Filter sub-patrons..."
                                />
                            ) : (
                                <div className={cn("space-y-4 transition-opacity", isFetching && "opacity-50")}>
                                    {transactions.length === 0 ? (
                                        <div className="py-10 text-center text-zinc-400 text-sm font-bold uppercase tracking-widest">No activity log found</div>
                                    ) : (
                                        transactions.map((tx) => (
                                            <div key={tx.id} className="flex items-center justify-between p-4 rounded-2xl hover:bg-zinc-50 transition-colors group">
                                                <div className="flex items-center gap-4">
                                                    <div className={cn(
                                                        "h-10 w-10 rounded-xl flex items-center justify-center",
                                                        tx.type === 'credit' ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                                                    )}>
                                                        <History size={16} />
                                                    </div>
                                                    <div>
                                                        <p className="text-xs font-black text-zinc-900 uppercase tracking-widest">{tx.description || (tx.type === 'credit' ? 'Funding' : 'Distribution')}</p>
                                                        <p className="text-[10px] text-zinc-400 font-bold mt-0.5">{new Date(tx.createdAt).toLocaleDateString()}</p>
                                                    </div>
                                                </div>
                                                <p className={cn("shrink-0 pl-4 whitespace-nowrap text-sm font-black tracking-tighter", tx.type === 'credit' ? "text-emerald-600" : "text-rose-600")}>
                                                    {tx.type === 'credit' ? '+' : '-'}{currency}{Number(tx.amount).toLocaleString()}
                                                </p>
                                            </div>
                                        ))
                                    )}

                                    {txTotalPages > 1 && (
                                        <div className="flex flex-col items-center justify-between gap-3 pt-4 border-t sm:flex-row border-zinc-100">
                                            <p className="text-xs font-bold text-zinc-400">
                                                Showing {txFrom}–{txTo} of {txTotal}
                                            </p>
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setTxPage(p => Math.max(1, p - 1))}
                                                    disabled={txPage <= 1 || isFetching}
                                                    className="h-9 px-3 text-xs font-bold rounded-xl"
                                                >
                                                    <ChevronLeft size={14} className="mr-1" /> Previous
                                                </Button>
                                                <span className="px-2 text-xs font-black text-zinc-600">
                                                    Page {txPage} of {txTotalPages}
                                                </span>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setTxPage(p => Math.min(txTotalPages, p + 1))}
                                                    disabled={txPage >= txTotalPages || isFetching}
                                                    className="h-9 px-3 text-xs font-bold rounded-xl"
                                                >
                                                    Next <ChevronRight size={14} className="ml-1" />
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </motion.div>
                </div>

                {/* Right Column: Actions */}
                <div className="space-y-6">
                    <motion.div variants={itemVariants}>
                        <Card className="bg-indigo-950 rounded-[2.5rem] p-8 border-none shadow-2xl text-white relative overflow-hidden group">
                            <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-40 h-40 bg-indigo-500/20 rounded-full blur-3xl transition-transform group-hover:scale-110" />
                            <div className="relative z-10 space-y-6">
                                <div>
                                    <h3 className="text-2xl font-black tracking-tighter leading-tight">Quick Actions</h3>
                                    <p className="mt-2 text-sm font-medium text-indigo-200/60 leading-snug">
                                        Manage your organization&apos;s financial flow and growth.
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    {canTopUp && (
                                        <Button
                                            onClick={() => setIsTopUpModalOpen(true)}
                                            className="w-full h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-950/20 transition-all active:scale-95"
                                        >
                                            <PlusCircle size={18} className="mr-3" /> Top Up Organization
                                        </Button>
                                    )}
                                    <Button
                                        onClick={() => setIsAddModalOpen(true)}
                                        disabled={isOrganizationFull}
                                        className="w-full h-14 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-950/20 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <UserPlus size={18} className="mr-3" /> {isOrganizationFull ? 'Organization Full' : 'Create New Sub-Patron'}
                                    </Button>
                                    <p className="text-xs font-medium leading-snug text-center text-indigo-200/70">
                                        You can add up to {maxPatrons - 1} sub-patrons to your organization ({maxPatrons} in total with you as leader).{' '}
                                        {isOrganizationFull
                                            ? "You've reached the limit."
                                            : `You can add ${patronSlotsLeft} more.`}
                                    </p>
                                    <Button
                                        onClick={() => setIsCreditModalOpen(true)}
                                        className="w-full h-14 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-purple-950/20 transition-all active:scale-95"
                                    >
                                        <TrendingUp size={18} className="mr-3" /> Credit Sub-Patron
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    </motion.div>

                    <motion.div variants={itemVariants}>
                        <Card className="bg-white rounded-[2.5rem] p-8 border border-zinc-100 shadow-sm">
                            <div className="flex items-center gap-4 mb-6">
                                <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                    <ShieldCheck size={24} />
                                </div>
                                <div>
                                    <h4 className="font-black text-zinc-900 tracking-tight">Security & Compliance</h4>
                                    <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest mt-0.5">Fully Verified</p>
                                </div>
                            </div>
                            <p className="text-xs text-zinc-500 font-medium leading-relaxed">
                                Your organization is operating under the standard patronage agreement. All transactions are logged and encrypted.
                            </p>
                            <Button variant="ghost" className="w-full mt-6 h-12 rounded-xl text-indigo-600 font-bold text-[10px] uppercase tracking-widest hover:bg-indigo-50">
                                View Agreement <ChevronRight size={14} className="ml-1" />
                            </Button>
                        </Card>
                    </motion.div>
                </div>
            </div>

            {/* Modals */}

            <AddMemberModal
                open={isAddModalOpen}
                isCoPatron
                onOpenChange={setIsAddModalOpen}
            />

            <CreditMemberModal
                open={isCreditModalOpen}
                onOpenChange={setIsCreditModalOpen}
                currentBalance={meta?.walletBalance || 0}
            />

            <TopUpOrganizationModal
                open={isTopUpModalOpen}
                onOpenChange={setIsTopUpModalOpen}
                currentBalance={meta?.walletBalance || 0}
                onSuccess={refetch}
            />
        </motion.div>
    );
}
