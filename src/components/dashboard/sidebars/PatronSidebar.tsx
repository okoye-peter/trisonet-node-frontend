'use client';

import { useMemo } from 'react';
import {
    Bell,
    Users,
    UserPlus,
    Wallet,
    LayoutGrid,
    Building2,
    User,
    History,
    ShoppingBag,
    Link2
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { useGetNotificationsQuery } from '@/store/api/notificationApi';
import { useGetPatronDashboardQuery, useGetPatronPlansQuery, useGetPatronAdminMemberQuery } from '@/store/api/patronApi';
import { BaseSidebar } from './BaseSidebar';
import { SidebarItem, SidebarProps } from './types';
import { ROLES } from '@/types';

export function PatronSidebar({ isOpen, onClose }: SidebarProps) {
    const { user } = useAppSelector((state) => state.auth);
    const { data: dashboardData } = useGetPatronDashboardQuery();
    const { data: notificationResponse } = useGetNotificationsQuery({ limit: 0 });
    const { data: plansResponse } = useGetPatronPlansQuery();
    const { data: adminMemberResponse } = useGetPatronAdminMemberQuery();
    const isAdminMember = !!adminMemberResponse?.data?.isAdminMember;
    const plans = plansResponse?.data || [];
    const unreadCount = notificationResponse?.data?.unreadCount || 0;

    const patronData = dashboardData?.data;
    const belongsToPatronGroup = !!user?.patronGroupId;
    // In an organization only the leader sees the Organization page (client rule 2026-12-11)
    const isSubPatron = !!user?.isGroupPatron && !user?.isOrganizationLeader;
    
    const isRestrictedGroupPatron = useMemo(() => {
        if (user?.role !== ROLES.PATRON || user?.pendingPatronType !== 'group') return false;
        if (!patronData?.patronGroup) return true;
        return !patronData.patronGroup.isFunded;
    }, [user, patronData]);

    const sidebarItems: SidebarItem[] = useMemo(() => {
        const items = [
            { icon: LayoutGrid, label: 'Dashboard', href: '/patron/dashboard' },
            { icon: ShoppingBag, label: 'Shop', href: '/shop' },
            { icon: User, label: 'Profile Settings', href: '/profile' },
            { icon: Users, label: 'Patron Facilitators', href: '/patron/members' },
            { icon: Link2, label: 'Patron Links', href: '/patron/links' },
            { icon: Building2, label: 'Organization', href: '/patron/organization' },
            { icon: UserPlus, label: 'Beneficiaries', href: '/patron/beneficiaries' },
            { icon: Wallet, label: 'Wallet', href: '/patron/wallet' },
            { icon: History, label: 'Withdrawals', href: '/patron/withdrawals' },
        ];

        // If a group patron hasn't created their group, restrict them to the dashboard only
        if (isRestrictedGroupPatron) {
            return items.filter(item => item.label === 'Dashboard');
        }

        // Hide Organization link for patrons who aren't part of a group
        const isMember = !!user?.patronId;
        return items.filter(item => {
            if (item.label === 'Patron Links') return isAdminMember;
            // The admin member account works through its links, not its own members.
            if (isAdminMember && item.label === 'Patron Facilitators') return false;
            if (item.label === 'Organization') return belongsToPatronGroup && !isSubPatron;
            if (item.label === 'Patron Facilitators') return !isMember;
            return true;
        });
    }, [belongsToPatronGroup, isSubPatron, isRestrictedGroupPatron, user?.patronId, isAdminMember]);


    return (
        <BaseSidebar
            isOpen={isOpen}
            onClose={onClose}
            items={sidebarItems}
            isKycVerified={true} // Patrons bypass KYC restrictions
        />
    );
}
