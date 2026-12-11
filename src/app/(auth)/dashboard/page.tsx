'use client';

import Image from 'next/image';
import { useAppSelector } from '@/store/hooks';
import { motion } from 'framer-motion';
import CountUp from 'react-countup';
import {
    TrendingUp,
    Warehouse,
    Wallet,
    Database,
    Clock,
    ExternalLink,
    ChevronRight,
    Award,
    History,
    ArrowRight,
    Baby,
    Store,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/axios';
// import axios from 'axios';
import type { Partner, Wallet as WalletType, DashboardStats, WardStats, StateMigrationProgress } from '@/types';
import { ROLES } from '@/types';
import { MAX_ASSET_DEPOT } from '@/lib/constants';
import { videoFlags } from '@/lib/videoFlags';
import { Variants } from 'framer-motion';
import LoadingScreen from '@/components/LoadingScreen';
import { useEffect, useMemo, useState } from 'react';
import QRCodeModal from '@/components/dashboard/QRCodeModal';
import WelcomeVideo from '@/components/dashboard/WelcomeVideo';
import PIMCardModal from '@/components/dashboard/PIMCardModal';
// Old 2^n queue / 10-sales migration UI - replaced by the weekly state migration.
// import Level1ProgressCard from '@/components/dashboard/Level1ProgressCard';
// import WeeklyMigrationCard from '@/components/dashboard/WeeklyMigrationCard';
import StateMigrationCard from '@/components/dashboard/StateMigrationCard';
import DailyEarningCard from '@/components/dashboard/DailyEarningCard';
import ActiveAuctionBanner from '@/components/dashboard/ActiveAuctionBanner';
import DistributionCodeCard from '@/components/dashboard/DistributionCodeCard';
import { useGetStoreInviteCodeQuery, useGetStoreInviteCommissionSummaryQuery } from '@/store/api/storeGuestApi';
import ActivationActionCard from '@/components/dashboard/ActivationActionCard';
import SchoolFeesMarquee from '@/components/dashboard/SchoolFeesMarquee';
import BuyPimModal from '@/components/dashboard/modals/BuyPimModal';
// import MigrationQueueModal from '@/components/dashboard/modals/MigrationQueueModal';
import StateMigrationModal from '@/components/dashboard/modals/StateMigrationModal';
import DailyEarningModal from '@/components/dashboard/modals/DailyEarningModal';
import SelectStateModal from '@/components/dashboard/modals/SelectStateModal';
import NextOfKinModal from '@/components/dashboard/modals/NextOfKinModal';
import GuarantorRequestModal from '@/components/dashboard/modals/GuarantorRequestModal';
import { useGetCoopGuarantorRequestsQuery } from '@/store/api/coopApi';
import { useGetUserQuery } from '@/store/api/userApi';
import { useGetNotificationsQuery } from '@/store/api/notificationApi';
import Link from 'next/link';
import { useCurrencySymbol } from '@/hooks/useCurrencySymbol';
import { Bell, MapPin, PiggyBank } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGetGkwthPricesQuery, useGetWalletHistoryQuery } from '@/store/api/walletApi';


const partnerColumns: ColumnDef<Partner>[] = [
    {
        accessorKey: "name",
        header: "Partner Name",
        cell: ({ row }) => {
            const partner = row.original;
            const name = partner.name || 'Unknown';
            const email = partner.email || 'No email';
            return (
                <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-10 h-10 font-bold rounded-xl bg-linear-to-br from-zinc-200 to-zinc-100 text-zinc-600">
                        {name[0]}
                    </div>
                    <div>
                        <p className="font-bold leading-none text-zinc-900">{name}</p>
                        <p className="mt-1 text-xs text-zinc-400">{email}</p>
                    </div>
                </div>
            );
        },
    },
    {
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => {
            const email = row.original.email || 'No email';
            return <div className="lowercase">{email}</div>;
        },
    },
    {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
            const statusRaw = row.original.status;
            const status = statusRaw ? 'Active' : 'Pending';
            return (
                <span className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider ring-1 ring-inset",
                    status === 'Active'
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-600/10"
                        : "bg-amber-50 text-amber-700 ring-amber-600/10"
                )}>
                    <div className={cn("h-1.5 w-1.5 rounded-full", status === 'Active' ? "bg-emerald-500" : "bg-amber-500")} />
                    {status}
                </span>
            );
        },
    },
    {
        accessorKey: "activatedAt",
        header: "Verified Date",
        cell: ({ row }) => {
            const actAt = row.original.activatedAt;
            const formatted = actAt ? new Date(actAt).toLocaleDateString() : '-';
            return (
                <div className="flex items-center gap-2 font-medium text-zinc-500 whitespace-nowrap">
                    <Clock size={14} className="opacity-40" />
                    {formatted}
                </div>
            );
        },
    },
    {
        id: "badge",
        header: "Growth Tier",
        cell: ({ row }) => {
            const u = row.original;
            const badge = u.isUnitLeader ? 'Platinum' : (u.status ? 'Gold' : 'Silver');
            return (
                <span className="flex items-center gap-2 font-bold text-indigo-950 whitespace-nowrap">
                    <Award size={16} className={cn(
                        badge === 'Gold' ? "text-amber-400" : badge === 'Platinum' ? "text-indigo-400" : "text-zinc-400"
                    )} />
                    {badge} Tier
                </span>
            );
        },
    },
    {
        id: "actions",
        enableHiding: false,
        cell: () => {
            return (
                <div className="text-right">
                    <Button 
                        variant="ghost" 
                        size="icon-sm"
                        className="p-2 transition-all rounded-xl text-zinc-300 hover:bg-white hover:text-indigo-600 hover:shadow-sm"
                    >
                        <ChevronRight size={18} />
                    </Button>
                </div>
            );
        },
    },
];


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

export default function DashboardPage() {
    const router = useRouter();
    const { user } = useAppSelector((state) => state.auth);
    const currency = useCurrencySymbol();
    const { data: storeInviteResponse } = useGetStoreInviteCodeQuery(undefined, { skip: !user?.status });
    const storeInviteCode = storeInviteResponse?.data?.code;
    const { data: storeInviteCommissionResponse } = useGetStoreInviteCommissionSummaryQuery(undefined, { skip: !user?.status });
    const storeInviteEarnings = storeInviteCommissionResponse?.data?.total ?? 0;
    // showWelcome starts false — we check sessionStorage client-side to decide whether to show.
    // This prevents the video from appearing on EVERY page refresh.
    const [showWelcome, setShowWelcome] = useState(false);
    const [welcomeReady, setWelcomeReady] = useState(false);

    const [qrCodeConfig, setQrCodeConfig] = useState<{ isOpen: boolean; url: string; title: string }>({
        isOpen: false,
        url: '',
        title: ''
    });

    const [isPimModalOpen, setIsPimModalOpen] = useState(false);
    const [isBuyPimModalOpen, setIsBuyPimModalOpen] = useState(false);
    const [isWalletHistoryOpen, setIsWalletHistoryOpen] = useState(false);
    const [isMigrationModalOpen, setIsMigrationModalOpen] = useState(false);
    const [isSelectStateOpen, setIsSelectStateOpen] = useState(false);
    const [isNextOfKinOpen, setIsNextOfKinOpen] = useState(false);
    const [isGuarantorRequestOpen, setIsGuarantorRequestOpen] = useState(false);
    const [isDailyEarningOpen, setIsDailyEarningOpen] = useState(false);
    const [walletHistoryPage, setWalletHistoryPage] = useState(1);

    const { refetch: refetchUser } = useGetUserQuery();
    const { data: notificationResponse } = useGetNotificationsQuery({ limit: 5 });
    const unreadCount = notificationResponse?.data?.unreadCount || 0;
    const latestNotifications = notificationResponse?.data?.notifications || [];

    // Show the welcome video once per page load (level 2 users only). videoFlags is plain
    // in-memory state, not sessionStorage — it survives remounts of this page from client-side
    // navigation, but naturally resets on a hard refresh (and is reset explicitly on logout),
    // so skipping/finishing it sticks until one of those happens, per product requirement.
    // Re-checked when the level changes: a user migrated to level 2 mid-session (without a
    // fresh login) must still get the video, because DashboardLayout holds the mandatory KYC
    // popup on /dashboard until 'welcomeVideoEnded' fires.
    useEffect(() => {
        const timer = setTimeout(() => {
            if (!videoFlags.welcomeSeen && user?.level === 2) {
                setShowWelcome(true);
            }
            setWelcomeReady(true);
        }, 0);

        return () => clearTimeout(timer);
    }, [user?.level]);

    const { data: dashboardStatsResponse, isLoading: dashboardStatsIsLoading, refetch: refetchStats } = useQuery<{ data: DashboardStats }>({
        queryKey: ['userDashboardStats', user?.id],
        queryFn: async () => {
            const res = await api.get('/users/dashboard-stats');
            return res.data;
        }
    })

    // const isLevel1Customer = user?.level === 1 && user?.role === ROLES.CUSTOMER; // only used by the old migration UI
    const isCustomer = (user?.level === 1 || user?.level === 2) && user?.role === ROLES.CUSTOMER;
    // Old 2^n migration queue counts - replaced by the per-state weekly target below.
    // const { data: pendingMigrationResponse } = useQuery<{ pendingCount: number; weeklyExpected: number }>({
    //     queryKey: ['pendingMigrationCount'],
    //     queryFn: async () => {
    //         const res = await axios.get('/api/migration-count');
    //         return res.data;
    //     },
    //     enabled: isCustomer,
    // })

    const { data: stateMigration } = useQuery<StateMigrationProgress>({
        queryKey: ['stateMigration', user?.id],
        queryFn: async () => {
            const res = await api.get('/users/state-migration');
            return res.data?.data;
        },
        enabled: isCustomer && !user?.isInfant,
    })

    // Once per login (and per page load), existing accounts without a state are asked to pick one
    // (if their country has states). Users who already have a state get no popup.
    // The flag is reset on logout, so logging back in without a refresh shows it again.
    // Waits for the next of kin popup to close so the two don't stack.
    useEffect(() => {
        if (!stateMigration || videoFlags.stateModalSeen || isNextOfKinOpen) return;
        if (!stateMigration.state && stateMigration.canSelectState) {
            videoFlags.stateModalSeen = true;
            setIsSelectStateOpen(true);
        }
    }, [stateMigration, isNextOfKinOpen]);

    // Once per login (and per page load), adult partners without a next of kin are asked to add
    // one. Those who have one can change it from their profile. Reset on logout like the flags above.
    const needsNextOfKin = !!user && user.role === ROLES.CUSTOMER && !user.isInfant
        && !(user.nextOfKinName && user.nextOfKinPhone);
    useEffect(() => {
        if (!needsNextOfKin || videoFlags.nextOfKinSeen) return;
        videoFlags.nextOfKinSeen = true;
        setIsNextOfKinOpen(true);
    }, [needsNextOfKin]);

    // Once per login (and per page load), anyone asked to be a cooperative guarantor is told about it.
    // Waits for the next of kin and select-state popups so they don't stack. Reset on logout like the flags above.
    const canUseCooperative = !!user && user.role === ROLES.CUSTOMER && !user.isInfant && !!user.canUseCooperative;
    const { data: guarantorRequestsResponse } = useGetCoopGuarantorRequestsQuery(undefined, {
        skip: !canUseCooperative,
    });
    const guarantorRequests = guarantorRequestsResponse?.data ?? [];
    useEffect(() => {
        if (guarantorRequests.length === 0 || videoFlags.guarantorRequestsSeen || isNextOfKinOpen || isSelectStateOpen) return;
        videoFlags.guarantorRequestsSeen = true;
        setIsGuarantorRequestOpen(true);
    }, [guarantorRequests.length, isNextOfKinOpen, isSelectStateOpen]);

    // Once per login (and per page load), migrated partners who can't earn daily yet because they haven't
    // brought 10 people are told how many more they need. Waits for the welcome video, verification
    // (DashboardLayout's KYC popup) and the other dashboard popups so they don't stack. Reset on logout.
    const dailyEarning = stateMigration?.dailyEarning;
    const otherPopupOpen = showWelcome || isNextOfKinOpen || isSelectStateOpen || isGuarantorRequestOpen;
    useEffect(() => {
        if (!dailyEarning || dailyEarning.hasReferralTarget || !dailyEarning.verified) return;
        if (videoFlags.dailyEarningSeen || otherPopupOpen) return;
        videoFlags.dailyEarningSeen = true;
        setIsDailyEarningOpen(true);
    }, [dailyEarning, otherPopupOpen]);

    const { data: wardStatsResponse } = useQuery<{ data: WardStats }>({
        queryKey: ['wardStats'],
        queryFn: async () => {
            const res = await api.get('/users/wards-stats');
            return res.data;
        },
        enabled: !!user,
    });
    const hasUnlimitedWardSlot = wardStatsResponse?.data?.wardSlotRemaining === 'unlimited';

    const dashboardStats = dashboardStatsResponse?.data;
    const { data: pricesResponse } = useGetGkwthPricesQuery();
    const gkwthSalePrice = Number(pricesResponse?.data?.gkwthSalePrice) || 0;
    const gkwthPurchasePrice = Number(pricesResponse?.data?.gkwthPurchasePrice) || 0;

    const { data: walletHistoryResponse, isFetching: isWalletHistoryFetching } = useGetWalletHistoryQuery(
        { page: walletHistoryPage, limit: 10 },
        { skip: !isWalletHistoryOpen }
    );

    const stats = useMemo(() => {
        const capitalAssetAmount = dashboardStats?.wallets?.find((wallet: WalletType) => wallet.type == 'indirect')?.amount ?? 0.00;

        return [
            {
                label: 'Total Sales',
                value: dashboardStats?.totalSales ?? 0.00,
                prefix: '',
                icon: TrendingUp,
                color: 'text-indigo-600',
                bg: 'bg-indigo-50',
                glow: 'shadow-indigo-100',
                gradient: 'from-indigo-600/10 to-indigo-600/5'
            },
            {
                label: 'Asset Depot',
                value: dashboardStats?.assetDepot ?? 0.00,
                prefix: '',
                icon: Warehouse,
                color: 'text-purple-600',
                bg: 'bg-purple-50',
                glow: 'shadow-purple-100',
                gradient: 'from-purple-600/10 to-purple-600/5'
            },
            {
                label: 'Wallet',
                value: dashboardStats?.wallets?.find((wallet: WalletType) => wallet.type == 'direct')?.amount ?? 0.00,
                prefix: currency,
                icon: Wallet,
                color: 'text-emerald-600',
                bg: 'bg-emerald-50',
                glow: 'shadow-emerald-100',
                gradient: 'from-emerald-600/10 to-emerald-600/5',
                hasAction: true
            },
            {
                label: 'Capital Asset',
                value: capitalAssetAmount,
                suffix: ' gkwth',
                subValue: `≈ ${currency}${(capitalAssetAmount * gkwthPurchasePrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                icon: Database,
                color: 'text-blue-600',
                bg: 'bg-blue-50',
                glow: 'shadow-blue-100',
                gradient: 'from-blue-600/10 to-blue-600/5',
                hasAction: true
            },
        ];
    }, [dashboardStats, gkwthSalePrice, gkwthPurchasePrice]);


    // Don't render anything until we've checked sessionStorage (avoids flash on SSR)
    if (!welcomeReady || user?.role === ROLES.PATRON) return <LoadingScreen />;

    if (showWelcome) {
        return <WelcomeVideo onEnded={() => {
            videoFlags.welcomeSeen = true;
            setShowWelcome(false);
            window.dispatchEvent(new Event('welcomeVideoEnded'));
        }} />;
    }

    if (dashboardStatsIsLoading) return <LoadingScreen />

    return (
        <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="space-y-10"
        >
            {/* Active Auction Banner - only renders when there's an active auction */}
            {user?.role === ROLES.CUSTOMER && (user?.level ?? 0) >= 2 && user?.canAccessAuction && (
                <motion.div variants={itemVariants}>
                    <ActiveAuctionBanner />
                </motion.div>
            )}

            {/* Welcome Header */}
            <motion.div variants={itemVariants} className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
                <div>
                    <div className="flex items-center gap-2 mb-2 text-indigo-600 font-bold uppercase tracking-[0.2em] text-[10px]">
                        <div className="w-8 h-1 rounded-full bg-indigo-600/20" />
                        Overview Dashboard
                    </div>
                    <h1 className="text-4xl font-black tracking-tighter text-zinc-900 lg:text-5xl">
                        Welcome, <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-600 to-purple-600">{user?.name?.split(' ')[0] || 'Member'}</span>
                    </h1>
                    <p className="max-w-md mt-2 font-medium text-zinc-500">
                        Your financial summary is looking great today.
                        {unreadCount > 0 ? (
                            <span className="ml-1">
                                You have <Link href="/notifications" className="font-bold text-indigo-600 underline transition-colors decoration-indigo-200 underline-offset-4 hover:text-indigo-700">{unreadCount} unread notifications</Link>.
                            </span>
                        ) : (
                            <span className="ml-1 text-zinc-400">No unread notifications.</span>
                        )}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                </div>
            </motion.div>

            {/* Main Stats Grid */}
            <motion.div variants={itemVariants} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {/* Old migration UI (10-sales progress + 2^n weekly queue) - replaced by StateMigrationCard */}
                {/* {isLevel1Customer && (
                    <div className="sm:col-span-2 lg:col-span-2">
                        <Level1ProgressCard
                            totalSales={dashboardStats?.migrationSales ?? 0}
                            isPendingLevel2Migration={!!user?.isPendingLevel2Migration}
                        />
                    </div>
                )}
                <div className="sm:col-span-2 lg:col-span-2">
                    <WeeklyMigrationCard
                        pendingCount={pendingMigrationResponse?.pendingCount}
                        weeklyExpected={pendingMigrationResponse?.weeklyExpected}
                    />
                </div> */}

                {/* Customers: this week's target for their state */}
                {stateMigration?.state && (
                    <div className="sm:col-span-2 lg:col-span-2">
                        <StateMigrationCard progress={stateMigration} />
                    </div>
                )}

                {/* Migrated partners: progress toward the daily earning (10 activated people) */}
                {stateMigration?.dailyEarning && (
                    <div className="sm:col-span-2 lg:col-span-2">
                        <DailyEarningCard progress={stateMigration.dailyEarning} onOpen={() => setIsDailyEarningOpen(true)} />
                    </div>
                )}

                {/* Existing accounts without a state: prompt to pick one */}
                {stateMigration && !stateMigration.state && stateMigration.canSelectState && (
                    <div className="sm:col-span-2 lg:col-span-2">
                        <button
                            type="button"
                            onClick={() => setIsSelectStateOpen(true)}
                            className="flex items-center w-full h-full gap-4 p-6 text-left transition-all border-2 border-dashed rounded-3xl border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50"
                        >
                            <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-100 shrink-0">
                                <MapPin size={22} className="text-emerald-600" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-black text-zinc-900">Select your state</p>
                                <p className="text-xs font-semibold text-zinc-500">Set your state to see its weekly target.</p>
                            </div>
                        </button>
                    </div>
                )}

                {/* Shortcut to the cooperative */}
                {canUseCooperative && (
                    <div className="sm:col-span-2 lg:col-span-2">
                        <Link
                            href="/cooperative"
                            className="flex items-center w-full h-full gap-4 p-6 text-left transition-all border rounded-3xl border-teal-100 bg-teal-50/60 hover:bg-teal-50 hover:shadow-md group"
                        >
                            <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-teal-100 shrink-0">
                                <PiggyBank size={22} className="text-teal-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-black text-zinc-900">Cooperative</p>
                                <p className="text-xs font-semibold text-zinc-500">Save with a plan and you may qualify for a loan.</p>
                            </div>
                            <ChevronRight size={20} className="transition-transform text-teal-600 shrink-0 group-hover:translate-x-1" />
                        </Link>
                    </div>
                )}

                {/* Level 1 Only: Activation Action */}
                {user?.level === 1 && !user?.status && (
                    <div className="sm:col-span-2 lg:col-span-2">
                        <ActivationActionCard 
                            onActivate={() => setIsBuyPimModalOpen(true)} 
                            pendingReview={!!dashboardStats?.hasPendingActivation}
                        />
                    </div>
                )}
                {stats.map((stat, i) => (
                    <Card 
                        key={i} 
                        onClick={() => stat.label === 'Capital Asset' && setIsPimModalOpen(true)}
                        className={cn(
                            "group relative border-none bg-white p-1 rounded-xl shadow-sm hover:shadow-xl transition-all duration-500 overflow-hidden",
                            stat.label === 'Capital Asset' && "cursor-pointer"
                        )}
                    >
                        <div className={cn("absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-linear-to-br", stat.gradient)} />
                        <CardContent className="relative h-full p-4 bg-white rounded-xl">
                            <div className="flex items-start justify-between">
                                <div className={cn("rounded-[1.2rem] p-4 shadow-sm transition-transform duration-500 group-hover:rotate-12", stat.bg, stat.color)}>
                                    <stat.icon size={28} strokeWidth={2.5} />
                                </div>
                                {stat.hasAction && (
                                    <Button 
                                        variant="ghost" 
                                        size="icon-sm"
                                        className="p-2 transition-all rounded-xl bg-zinc-50 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 group/btn"
                                    >
                                        <ExternalLink size={14} className="transition-transform group-hover/btn:scale-110" />
                                    </Button>
                                )}
                            </div>
                            <div className="mt-8">
                                <p className="text-xs font-black leading-none tracking-widest uppercase text-zinc-400">{stat.label}</p>
                                <div className="flex items-baseline gap-1 mt-3">
                                    {stat.prefix && <span className="text-xl font-bold text-zinc-400">{stat.prefix}</span>}
                                    <h3 className="text-3xl font-black tracking-tighter text-zinc-900">
                                        <CountUp end={stat.value} duration={2.5} separator="," decimals={stat.value % 1 !== 0 ? 2 : 0} />
                                    </h3>
                                    {stat.suffix && <span className="ml-1 text-sm font-bold uppercase text-zinc-400">{stat.suffix}</span>}
                                </div>
                                {stat.subValue && <p className="text-[10px] font-bold text-zinc-300 mt-1.5 uppercase tracking-tighter">{stat.subValue}</p>}
                            </div>
                            
                            {stat.label === 'Capital Asset' && (
                                <Button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setIsPimModalOpen(true);
                                    }}
                                    variant="ghost"
                                    className="mt-4 h-9 px-4 rounded-xl bg-blue-50 text-blue-600 text-[10px] font-black uppercase tracking-widest hover:bg-blue-100 transition-all w-full flex items-center justify-between group/pim"
                                >
                                    View PIM
                                    <ExternalLink size={14} className="transition-transform group-hover/pim:translate-x-1" />
                                </Button>
                            )}

                            {stat.label === 'Wallet' && (
                                <Button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setWalletHistoryPage(1);
                                        setIsWalletHistoryOpen(true);
                                    }}
                                    variant="ghost"
                                    className="mt-4 h-9 px-4 rounded-xl bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-widest hover:bg-emerald-100 transition-all w-full flex items-center justify-between group/wh"
                                >
                                    View History
                                    <History size={14} className="transition-transform group-hover/wh:rotate-12" />
                                </Button>
                            )}

                            {stat.label === 'Asset Depot' && (() => {
                                const assetDepotTarget = dashboardStats?.assetDepotTarget ?? MAX_ASSET_DEPOT;
                                const percentCompleted = Math.round(((assetDepotTarget - (dashboardStats?.assetDepot ?? 0)) / assetDepotTarget) * 100);
                                return (
                                    <div className="mt-5 space-y-3">
                                        <div className="flex justify-between text-[10px] font-black uppercase tracking-wider text-zinc-400">
                                            <span>Target Progress</span>
                                            <span>{percentCompleted}% Completed</span>
                                        </div>
                                        <div className="h-2.5 w-full rounded-full bg-zinc-100 border border-zinc-200 p-0.5 overflow-hidden">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${percentCompleted}%` }}
                                                transition={{ duration: 1.5, delay: 0.5, ease: "easeOut" }}
                                                className="h-full rounded-full bg-linear-to-r from-purple-400 via-purple-500 to-purple-600 shadow-[0_0_15px_rgba(168,85,247,0.3)]"
                                            />
                                        </div>
                                    </div>
                                );
                            })()}
                        </CardContent>
                    </Card>
                ))}
            </motion.div>

            {/* Sub-actions Section */}
            <div className="grid gap-6 lg:grid-cols-4">
                {/* Earning Wallet - Premium Feature Card */}
                {user?.level === 2 && (
                    <motion.div variants={itemVariants} className="lg:col-span-2">
                        <Card className="group relative overflow-hidden border-none bg-linear-to-br from-indigo-950 via-purple-900 to-indigo-900 text-white rounded-3xl shadow-2xl h-full min-h-[220px]">
                            {/* Animated Background Elements */}
                            <div className="absolute top-0 right-0 -mt-20 -mr-20 rounded-full w-80 h-80 bg-purple-500/20 blur-3xl animate-pulse" />
                            <div className="absolute bottom-0 left-0 -mb-20 -ml-20 rounded-full w-80 h-80 bg-indigo-500/20 blur-3xl animate-pulse" />
                            
                            <CardContent className="relative flex flex-col justify-between h-full p-8">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="flex items-center justify-center text-indigo-200 border h-14 w-14 rounded-2xl bg-white/10 backdrop-blur-md border-white/20">
                                            <Wallet size={28} />
                                        </div>
                                        <div>
                                            {/* <p className="text-[10px] font-black uppercase tracking-[0.3em] text-indigo-300/80">Earning Wallet</p> */}
                                            <h3 className="text-sm font-bold text-white/50">BUSINESS ASSET</h3>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-400 ring-1 ring-emerald-500/30">
                                            <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                            Live
                                        </span>
                                    </div>
                                </div>

                                <div className="mt-10 mb-8">
                                    <div className="flex items-center gap-3">
                                        <Image src={"/assets/img/diamond-removebg-preview.png"} alt="asset" width={100} height={100} />
                                        <h2 className="text-6xl font-black tracking-tighter">
                                            
                                            <CountUp 
                                                end={Number(dashboardStats?.wallets?.find(w => w.type === 'earning')?.amount ?? 0)} 
                                                duration={2.5} 
                                                separator="," 
                                                decimals={2} 
                                            />
                                        </h2>
                                        <span className="text-3xl font-bold text-indigo-300 mb-1.5">Asset</span>
                                    </div>
                                    <p className="mt-2 text-xs font-bold text-white/40">
                                        Total ≈ {currency}{(Number(dashboardStats?.wallets?.find(w => w.type === 'earning')?.amount ?? 0) * gkwthPurchasePrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </p>
                                </div>

                                <div className="flex items-center gap-3">
                                    <Link href={'/earnings'} className="py-3 px-8 rounded-2xl bg-white text-indigo-950 hover:bg-indigo-50 font-black text-[10px] uppercase tracking-widest shadow-xl transition-all hover:scale-[1.03] active:scale-[0.98]">
                                        Convert
                                    </Link>
                                    <Link href={'/earnings'} className="py-3 px-6 rounded-2xl bg-white/5 border border-white/10 text-white hover:bg-white/10 font-black text-[10px] uppercase tracking-widest backdrop-blur-sm transition-all">
                                        Details
                                    </Link>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                )}

                {/* Global Countdown - Only for Level 2 or can be for all */}
                {user?.level === 2 && (
                    <motion.div variants={itemVariants} className="lg:col-span-2 relative group overflow-hidden rounded-3xl p-1 bg-linear-to-br from-indigo-600 to-indigo-900 shadow-2xl shadow-indigo-100 transition-transform hover:scale-[1.01]">
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.1),transparent)] transition-transform duration-1000 group-hover:scale-150" />
                        <Card className="flex flex-col justify-between h-full p-6 text-white bg-transparent border-none">
                            <CardContent className="p-0">
                                <div className="flex items-center gap-3.5 mb-8">
                                    <div className="p-3 border rounded-2xl bg-white/10 backdrop-blur-sm border-white/10">
                                        <Clock size={20} className="text-white" />
                                    </div>
                                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/60">Global Countdown</span>
                                </div>
                                <h2 className="text-4xl font-black leading-none tracking-tighter">
                                    <CountUp end={dashboardStats?.region?.max != null ? Number(dashboardStats.region.max) - (dashboardStats.regionTotalUsers ?? 0) : 0} duration={3} separator="," decimals={2} />
                                </h2>
                                <p className="mt-4 text-[10px] font-bold text-white/40 uppercase tracking-widest">Calculated per region</p>
                            </CardContent>
                        </Card>
                    </motion.div>
                )}

                {/* Distribution Code Card - Mainly for Level 1 but available to all */}
                {(user?.level === 1 || user?.level === 2) && (
                    <motion.div variants={itemVariants} className="lg:col-span-2">
                        <DistributionCodeCard
                            username={user?.username || ''}
                            onShowQR={() => setQrCodeConfig({
                                isOpen: true,
                                url: window.location.origin + '/register?ref=' + user?.username,
                                title: 'Personal Code'
                            })}
                        />
                    </motion.div>
                )}

                {/* Infant Distribution Code Card - Unlimited, non-revoked guardian ward slot holders only */}
                {hasUnlimitedWardSlot && (
                    <motion.div variants={itemVariants} className="lg:col-span-2">
                        <DistributionCodeCard
                            username={user?.username || ''}
                            icon={Baby}
                            accent="rose"
                            eyebrow="Infant Distribution"
                            title="Unlimited Wards"
                            description="Share this code to register infants under your unlimited guardian slot."
                            referralUrl={`https://app.trisonet.com/infants/register?ref=${user?.username}`}
                            onShowQR={() => setQrCodeConfig({
                                isOpen: true,
                                url: `https://app.trisonet.com/infants/register?ref=${user?.username}`,
                                title: 'Infant Distribution Code'
                            })}
                        />
                    </motion.div>
                )}

                {/* Store Invite Card - any fully activated user can invite guests to the shop */}
                {user?.status && storeInviteCode && (
                    <motion.div variants={itemVariants} className="lg:col-span-2">
                        <DistributionCodeCard
                            username={storeInviteCode}
                            icon={Store}
                            accent="emerald"
                            eyebrow="Store Invite"
                            title="Invite to the Shop"
                            description="Invite people to shop on Trisonet. You earn a commission on everything they buy."
                            referralUrl={typeof window !== 'undefined' ? `${window.location.origin}/register/store-guest?code=${storeInviteCode}` : ''}
                            onShowQR={() => setQrCodeConfig({
                                isOpen: true,
                                url: `${window.location.origin}/register/store-guest?code=${storeInviteCode}`,
                                title: 'Store Invite Code'
                            })}
                        />
                        {storeInviteEarnings > 0 && (
                            <p className="mt-2 text-xs font-medium text-muted-foreground">
                                {currency}{storeInviteEarnings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} earned in store invite commissions so far
                            </p>
                        )}
                    </motion.div>
                )}
            </div>

            {/* School Fees Marquee (Dummy Data for Demo) */}
            {user?.role === ROLES.CUSTOMER && (user?.level ?? 0) >= 2 && user?.canAccessAuction && (
                <motion.div variants={itemVariants}>
                    <SchoolFeesMarquee
                        transactions={[
                            { name: 'Oluwaseun A.', amount: 45000 },
                            { name: 'Chidi E.', amount: 25000 },
                            { name: 'Amina S.', amount: 60000 },
                            { name: 'Ibrahim M.', amount: 35000 },
                        ]}
                    />
                </motion.div>
            )}

            {/* Partners Section Header */}
            <motion.div variants={itemVariants} className="flex items-center justify-between px-2">
                <div>
                    <h2 className="text-2xl font-black tracking-tighter text-zinc-900">Recent Partners</h2>
                    <p className="mt-1 text-sm font-medium text-zinc-400">Monitor your network growth</p>
                </div>
            </motion.div>

            {/* Partners Table */}
            <motion.div variants={itemVariants} className="relative p-6 overflow-hidden transition-all duration-700 bg-white border rounded-lg shadow-sm border-zinc-100 group hover:shadow-xl">
                <DataTable columns={partnerColumns} url="/users/referrals" searchKey="email" searchPlaceholder="Search partners by email..." />
            </motion.div>

            {/* Recent Notifications Widget */}
            <motion.div variants={itemVariants} className="space-y-6">
                <div className="flex items-center justify-between px-2">
                    <div>
                        <h2 className="text-2xl font-black tracking-tighter text-zinc-900">Recent Activity</h2>
                        <p className="mt-1 text-sm font-medium text-zinc-400">Stay informed about your account</p>
                    </div>
                    <Link 
                        href="/notifications" 
                        className="text-[10px] font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-700 flex items-center gap-2 group"
                    >
                        View All
                        <ChevronRight size={14} className="transition-transform group-hover:translate-x-1" />
                    </Link>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {latestNotifications.length > 0 ? (
                        latestNotifications.slice(0, 3).map((notif, idx) => (
                            <Card 
                                key={notif.id}
                                onClick={() => router.push(`/notifications/${notif.id}`)}
                                className={cn(
                                    "group relative border-none bg-white p-6 rounded-[2rem] shadow-sm hover:shadow-xl transition-all duration-500 cursor-pointer overflow-hidden border border-zinc-100",
                                    !notif.status && "ring-1 ring-indigo-500/10 bg-indigo-50/5"
                                )}
                            >
                                <div className="flex items-start gap-4">
                                    <div className={cn(
                                        "h-12 w-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 group-hover:rotate-6",
                                        !notif.status ? "bg-indigo-600 text-white shadow-lg shadow-indigo-100" : "bg-zinc-100 text-zinc-400"
                                    )}>
                                        <Bell size={20} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-sm font-black truncate text-zinc-900">{notif.title}</h4>
                                        <p className="text-[11px] text-zinc-500 line-clamp-1 mt-1 font-medium">{notif.body}</p>
                                        <div className="flex items-center gap-2 mt-3">
                                            <div className="w-1 h-1 rounded-full bg-zinc-300" />
                                            <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">
                                                {new Date(notif.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        ))
                    ) : (
                        <Card className="col-span-full border-none bg-white p-12 rounded-[2.5rem] shadow-sm border border-zinc-100 flex flex-col items-center justify-center text-center">
                            <div className="flex items-center justify-center w-16 h-16 mb-4 rounded-3xl bg-zinc-50 text-zinc-200">
                                <Bell size={32} strokeWidth={1} />
                            </div>
                            <h4 className="text-lg font-black text-zinc-800">Everything up to date</h4>
                            <p className="mt-1 text-xs font-bold tracking-widest uppercase text-zinc-400">Check back later for new alerts</p>
                        </Card>
                    )}
                </div>
            </motion.div>

            {/* Wallet History Dialog */}
            <Dialog open={isWalletHistoryOpen} onOpenChange={setIsWalletHistoryOpen}>
                <DialogContent className="sm:max-w-[560px] rounded-3xl border-none shadow-2xl p-0 overflow-y-auto overflow-x-hidden">
                    <div className="p-6 text-white bg-emerald-600">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-xl font-black">
                                <History size={20} className="text-emerald-200" />
                                Wallet History
                            </DialogTitle>
                            <DialogDescription className="mt-1 font-medium text-emerald-100/70">
                                Balance changes for your wallet.
                            </DialogDescription>
                        </DialogHeader>
                    </div>

                    <div className="p-6 space-y-3 max-h-[60vh] overflow-y-auto">
                        {isWalletHistoryFetching ? (
                            <div className="space-y-3">
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <div key={i} className="h-16 rounded-2xl bg-zinc-100 animate-pulse" />
                                ))}
                            </div>
                        ) : (walletHistoryResponse?.data?.data?.length ?? 0) === 0 ? (
                            <div className="flex flex-col items-center gap-3 py-16 text-zinc-400">
                                <History size={36} strokeWidth={1.5} className="opacity-30" />
                                <p className="text-sm font-medium">No wallet history found.</p>
                            </div>
                        ) : (
                            walletHistoryResponse?.data?.data?.map((log) => {
                                const oldBal = (log.oldValues as any)?.amount ?? null;
                                const newBal = (log.newValues as any)?.amount ?? null;
                                const diff = oldBal != null && newBal != null ? newBal - oldBal : null;
                                const isCredit = diff != null && diff > 0;
                                const date = new Date(log.createdAt).toLocaleDateString('en-NG', {
                                    day: '2-digit', month: 'short', year: 'numeric',
                                    hour: '2-digit', minute: '2-digit',
                                });
                                return (
                                    <div key={log.id} className="flex items-center justify-between p-4 border rounded-2xl bg-zinc-50 border-zinc-100">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
                                                <span>{date}</span>
                                                {diff != null && (
                                                    <Badge className={cn(
                                                        'rounded-full px-2 py-0 text-[10px] font-black border-none',
                                                        isCredit
                                                            ? 'bg-emerald-100 text-emerald-700'
                                                            : 'bg-red-100 text-red-700'
                                                    )}>
                                                        {isCredit ? '+' : ''}{diff >= 0 ? '' : '-'}{currency}{Math.abs(diff).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2 text-sm font-bold text-zinc-700">
                                                <span>{currency}{oldBal != null ? Number(oldBal).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</span>
                                                <ArrowRight size={14} className="text-zinc-400 shrink-0" />
                                                <span className={cn(isCredit ? 'text-emerald-600' : 'text-red-600')}>
                                                    {currency}{newBal != null ? Number(newBal).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Pagination */}
                    {(walletHistoryResponse?.data?.meta?.totalPages ?? 0) > 1 && (
                        <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-100">
                            <p className="text-xs font-bold text-zinc-400">
                                Page {walletHistoryResponse?.data?.meta?.currentPage} of {walletHistoryResponse?.data?.meta?.totalPages}
                            </p>
                            <div className="flex gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 text-xs font-bold rounded-xl"
                                    disabled={!walletHistoryResponse?.data?.meta?.hasPreviousPage || isWalletHistoryFetching}
                                    onClick={() => setWalletHistoryPage(p => p - 1)}
                                >
                                    Previous
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 text-xs font-bold rounded-xl"
                                    disabled={!walletHistoryResponse?.data?.meta?.hasNextPage || isWalletHistoryFetching}
                                    onClick={() => setWalletHistoryPage(p => p + 1)}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            <PIMCardModal
                isOpen={isPimModalOpen}
                onClose={() => setIsPimModalOpen(false)}
                user={user}
                capitalAssetValue={(stats.find(s => s.label === 'Capital Asset')?.value ?? 0) >= 1 ? 1 : 0}
            />

            <QRCodeModal
                isOpen={qrCodeConfig.isOpen}
                onClose={() => setQrCodeConfig({ ...qrCodeConfig, isOpen: false })}
                url={qrCodeConfig.url}
                title={qrCodeConfig.title}
            />

            <BuyPimModal
                isOpen={isBuyPimModalOpen}
                onClose={() => {
                    setIsBuyPimModalOpen(false);
                    refetchStats();
                }}
                activationData={dashboardStats?.activation}
            />

            {/* <MigrationQueueModal
                isOpen={isMigrationModalOpen}
                onClose={() => setIsMigrationModalOpen(false)}
                pendingCount={pendingMigrationResponse?.pendingCount ?? 0}
                weeklyExpected={pendingMigrationResponse?.weeklyExpected ?? 0}
            /> */}
            <StateMigrationModal
                isOpen={isMigrationModalOpen}
                onClose={() => setIsMigrationModalOpen(false)}
                progress={stateMigration}
            />
            <DailyEarningModal
                isOpen={isDailyEarningOpen}
                onClose={() => setIsDailyEarningOpen(false)}
                progress={stateMigration?.dailyEarning}
                stateName={stateMigration?.state?.name}
            />
            <NextOfKinModal
                isOpen={isNextOfKinOpen}
                onClose={() => setIsNextOfKinOpen(false)}
            />
            <SelectStateModal
                isOpen={isSelectStateOpen}
                onClose={() => setIsSelectStateOpen(false)}
                country={user?.country}
            />
            <GuarantorRequestModal
                isOpen={isGuarantorRequestOpen}
                onClose={() => setIsGuarantorRequestOpen(false)}
                requests={guarantorRequests}
            />

        </motion.div>
    );
}
