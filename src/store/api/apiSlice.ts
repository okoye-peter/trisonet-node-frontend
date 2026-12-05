import { createApi, fetchBaseQuery, BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query/react';

import { logout } from '../features/authSlice';
import { API_URL, CSRF_HEADER, refreshSession } from '@/lib/session';

export type AppResponse<T = unknown> = {
    status: "success" | "error" | "fail";
    message: string;
    data?: T;
    errors?: Record<string, string[] | undefined>;
};

// Session lives in httpOnly cookies: send them with every request, plus the CSRF header the API requires.
const baseQuery = fetchBaseQuery({
    baseUrl: API_URL,
    credentials: 'include',
    prepareHeaders: (headers) => {
        Object.entries(CSRF_HEADER).forEach(([k, v]) => headers.set(k, v));
        return headers;
    },
});

const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/handoff'];

const baseQueryWithReauth: BaseQueryFn<
    string | FetchArgs,
    unknown,
    FetchBaseQueryError
> = async (args, api, extraOptions) => {
    let result = await baseQuery(args, api, extraOptions);

    if (result.error && result.error.status === 401) {
        // The access cookie expired: renew it with the refresh cookie (one shared request) and retry once.
        if (await refreshSession()) {
            result = await baseQuery(args, api, extraOptions);
        } else {
            api.dispatch(logout());
            if (typeof window !== 'undefined' && !PUBLIC_PATHS.some((p) => window.location.pathname.startsWith(p))
                && !window.location.pathname.startsWith('/shop')) {
                window.location.href = '/login';
            }
        }
    }
    return result;
};

export const apiSlice = createApi({
    baseQuery: baseQueryWithReauth,
    reducerPath: 'api',
    tagTypes: ['User', 'Withdrawal', 'Wallet', 'Loan', 'Notification', 'Ward', 'Chat', 'Post', 'AdminNotice', 'Auction', 'ShopProduct', 'ShopCategory', 'ShopOrder', 'ProductReview', 'ReviewableItem', 'StoreGuestUpgrade', 'SellerStore', 'SellerProduct', 'SellerOrder', 'LinkedAccount', 'Coop', 'ReelComment'],
    endpoints: () => ({}),
});

