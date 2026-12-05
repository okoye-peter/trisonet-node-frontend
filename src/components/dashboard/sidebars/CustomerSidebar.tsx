'use client';

import { useMemo } from 'react';
import {
    LayoutGrid,
    Trophy,
    User,
    CreditCard,
    Users,
    CircleDollarSign,
    PieChart,
    CheckCircle2,
    ArrowRightLeft,
    ScrollText,
    Receipt,
    Wallet,
    Briefcase,
    Gavel,
    TrendingUp,
    MessageSquare,
    Film,
    Newspaper,
    ShoppingBag,
    Store,
    PiggyBank
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { useGetNotificationsQuery } from '@/store/api/notificationApi';
import { useGetAuctionsQuery } from '@/store/api/auctionApi';
import { BaseSidebar } from './BaseSidebar';
import { SidebarItem, SidebarProps, SidebarSubItem } from './types';


export function CustomerSidebar({ isOpen, onClose }: SidebarProps) {
    const { user } = useAppSelector((state) => state.auth);
    const { data: notificationResponse } = useGetNotificationsQuery({ limit: 0 });
    const unreadCount = notificationResponse?.data?.unreadCount || 0;
    const { data: activeAuctionsResponse } = useGetAuctionsQuery({ status: 'active', limit: 1 }, { skip: user?.level === 1 || !user?.canAccessAuction });
    const activeAuctionCount = activeAuctionsResponse?.data?.meta?.totalItems || 0;

    const isKycVerified = user?.level === 1 || user?.hasVerifiedLevel2 !== false;

    const sidebarItems: SidebarItem[] = useMemo(() => {
        const financeSubItems = [
            { label: 'Transfers', href: '/wallets/transfers', icon: ArrowRightLeft },
            { label: 'Transactions', href: '/transactions', icon: ScrollText },
            { label: 'Earnings', href: '/earnings', icon: TrendingUp },
            { label: 'Utility Bills', href: '/vtu', icon: Receipt },
            { label: 'Wallet', href: '/wallets', icon: Wallet },
            { label: 'Gkwth Business', href: '/wallets/gkwth', icon: Briefcase },
            
            { label: 'Upfront Sales', href: '/wallets/loans', icon: TrendingUp },
            { label: 'Cooperative', href: '/cooperative', icon: PiggyBank },
        ].filter(sub => {
            // Only adult customer accounts can use the cooperative (CoopService.ineligibilityReason),
            // and for now only the accounts the backend allows (COOP_FEATURE_USERS).
            if (sub.label === 'Cooperative' && (user?.isInfant || !user?.canUseCooperative)) {
                return false;
            }
            if (sub.label === 'GKWTH Auction' && !user?.canAccessAuction) {
                return false;
            }
            if (user?.level === 1) {
                return !['Earnings', 'GKWTH Auction'].includes(sub.label);
            }
            return true;
        });

        // Grouped so the menu stays short. Each group opens in place; a group left with one link for this
        // account shows that link on its own, and an empty one is dropped.
        const isHidden = (label: string) => {
            if (label === 'GKWTH Auction' && !user?.canAccessAuction) return true;
            // Only adult customer accounts can open a store (SellerStoreService.eligibility).
            if (label === 'My Store' && user?.isInfant) return true;
            if (user?.level === 1) return ['Earnings', 'Upfront Sales', 'GKWTH Auction'].includes(label);
            return false;
        };

        const group = (icon: SidebarItem['icon'], label: string, subItems: SidebarSubItem[]): SidebarItem | null => {
            const visible = subItems.filter((sub) => !isHidden(sub.label));
            if (visible.length === 0) return null;
            if (visible.length === 1) {
                const only = visible[0]!;
                return { icon: only.icon, label: only.label, href: only.href, badge: only.badge };
            }
            return { icon, label, href: '#', hasSubmenu: true, subItems: visible };
        };

        const items: (SidebarItem | null)[] = [
            { icon: LayoutGrid, label: 'Dashboard', href: '/dashboard' },
            {
                icon: PieChart,
                label: 'Finance',
                href: '/dashboard/finance',
                hasSubmenu: true,
                subItems: financeSubItems
            },
            // On its own (not in a group) so it's easy to find; the badge counts live auctions.
            isHidden('GKWTH Auction') ? null : { icon: Gavel, label: 'GKWTH Auction', href: '/wallets/gkwth/auction', badge: activeAuctionCount },
            group(ShoppingBag, 'Shopping', [
                { label: 'Shop', href: '/shop', icon: ShoppingBag },
                { label: 'My Store', href: '/my-store', icon: Store },
            ]),
            group(MessageSquare, 'Social', [
                { label: 'Inbox', href: '/talkzone', icon: MessageSquare },
                { label: 'Gists Zone', href: '/gists-zone', icon: Newspaper },
                { label: 'Reels', href: '/dashboard/reels', icon: Film },
            ]),
            group(Trophy, 'Winnings', [
                { label: 'Winning Range', href: '/competitions/stats', icon: Trophy },
                { label: 'Winning Status', href: '/winnings/status', icon: CheckCircle2 },
            ]),
            group(Users, 'Wards', [
                { label: 'Wards', href: '/wards', icon: Users },
                { label: 'Wards Fees', href: '/wards/fees', icon: CircleDollarSign },
            ]),
            { icon: CreditCard, label: 'PIM Credit Cards', href: '/activation-cards' },
            { icon: User, label: 'Profile', href: '/profile' },
        ];
        return items.filter((item): item is SidebarItem => item !== null);
    }, [user?.level, user?.canAccessAuction, user?.isInfant, user?.canUseCooperative, activeAuctionCount]);

    return (
        <BaseSidebar
            isOpen={isOpen}
            onClose={onClose}
            items={sidebarItems}
            isKycVerified={isKycVerified}
        />
    );
}
