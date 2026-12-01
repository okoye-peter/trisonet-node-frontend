'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAppSelector, useAppDispatch } from '@/store/hooks';
import LoadingScreen from '@/components/LoadingScreen';
import { setUser } from '@/store/features/authSlice';
import { useGetUserQuery } from '@/store/api/userApi';
import { store } from '@/store';
import { ROLES } from '@/types';
import { useInactivityLogout } from '@/hooks/useInactivityLogout';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
    // No token in the browser any more (httpOnly cookies); isAuthenticated starts from a hint and the
    // profile request below confirms the session.
    const { isAuthenticated, isLoading: authLoading } = useAppSelector((state) => state.auth);
    const router = useRouter();
    const pathname = usePathname();
    const dispatch = useAppDispatch();
    const [isChecking, setIsChecking] = useState(true);

    const { data: userData, error: userError, isLoading: userQueryLoading } = useGetUserQuery(undefined, {
        skip: authLoading || !isAuthenticated,
    });

    useInactivityLogout();

    useEffect(() => {
        if (userData?.data?.user) {
            const user = userData.data.user;
            dispatch(setUser(user));

            const isPatron = user.role === ROLES.PATRON;
            const isCustomer = user.role === ROLES.CUSTOMER;
            const isStoreGuest = user.role === ROLES.STORE_GUEST;
            const isPaymentPage = pathname === '/patron/payment';
            const isDashboard = pathname === '/dashboard';
            const isAuthPage = pathname?.startsWith('/login') ||
                             pathname?.startsWith('/register') ||
                             pathname?.startsWith('/forgot-password');

            // Store guests have no dashboard/wallet/etc. — the (shop) layout isn't
            // wrapped in this guard, so this only catches a guest who lands on some
            // other top-level route (e.g. /dashboard) directly.
            const isShopPage = pathname?.startsWith('/shop');
            if (isAuthenticated && isStoreGuest && !isShopPage && !isAuthPage) {
                router.push('/shop');
                return;
            }

            // Blocked customers must stay on /dashboard — the BlockedAccountModal
            // takes over from there and prevents all other interaction.
            if (isAuthenticated && isCustomer && user.blockedAt && !isDashboard) {
                router.push('/dashboard');
                return;
            }

            // Block unactivated patrons from accessing any dashboard page
            if (isAuthenticated && isPatron && (!user.patronId && !user.patronActivated) && !isPaymentPage) {
                router.push('/patron/payment');
                return;
            }

            // /dashboard is the customer dashboard (Asset Depot, migration, etc.) - patrons
            // reaching it via a shared link or a stale ?next= go to their own dashboard.
            if (isAuthenticated && isPatron && isDashboard) {
                router.replace('/patron/dashboard');
                return;
            }

            // Mandatory KYC Verification Check (Only for Customers)
            const hasVerifiedLevel2 = user.hasVerifiedLevel2;

            if (isAuthenticated && isCustomer && user.level >= 2 && !hasVerifiedLevel2 && !isDashboard && !isAuthPage) {
                router.push('/dashboard');
                return;
            }

            // Safety: Block customers from accessing any patron routes
            const isPatronPage = pathname?.startsWith('/patron');
            if (isAuthenticated && isCustomer && isPatronPage) {
                router.push('/dashboard');
                return;
            }
        }

        if (userError) {
            router.push('/login');
        }

        const checkAuth = () => {
            // Read CURRENT state from store directly to avoid stale closure values.
            // This is critical because initAuth() is dispatched in the parent (Providers)
            // useEffect which runs synchronously BEFORE this child effect — so the Redux
            // store already has the correct token by this point, but the component closure
            // still reflects the pre-dispatch render snapshot.
            const { isAuthenticated: currentAuth, isLoading: stillInitialising } = store.getState().auth;
            if (stillInitialising) return;

            if (!currentAuth) {
                const isPublicPage = pathname?.startsWith('/login') || 
                                   pathname?.startsWith('/register') || 
                                   pathname?.startsWith('/forgot-password');
                if (!isPublicPage) {
                    router.push('/login');
                }
            }
            setIsChecking(false);
        };

        checkAuth();
    }, [isAuthenticated, authLoading, router, pathname, dispatch, userData, userError]);


    // Show loading screen while checking auth or during auth transitions
    if (isChecking || authLoading || userQueryLoading) {
        return <LoadingScreen message="Verifying session..." />;
    }

    // If not authenticated, don't render children (the useEffect will redirect)
    if (!isAuthenticated) {
        return <LoadingScreen message="Redirecting to login..." />;
    }

    return <>{children}</>;
}
