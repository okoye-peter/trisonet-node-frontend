import axios from 'axios';
import { logout } from '@/store/features/authSlice';
import { API_URL, CSRF_HEADER, refreshSession } from '@/lib/session';

/**
 * Axios client for the API. The session lives in httpOnly cookies (lib/session.ts), so there's no token to
 * attach: cookies go with every request (withCredentials) along with the CSRF header the API requires.
 */
const api = axios.create({
    baseURL: API_URL,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
        ...CSRF_HEADER,
    },
});

const AUTH_PAGES = ['/login', '/register', '/forgot-password', '/handoff'];

// Response interceptor: when the access cookie has expired (401), renew the session once and retry.
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;
        const url: string = originalRequest?.url ?? '';
        const isAuthEndpoint = ['/auth/login', '/auth/refresh-token', '/auth/logout', '/auth/handoff'].some((p) => url.includes(p));

        if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
            originalRequest._retry = true;

            // Shared with RTK Query: concurrent 401s trigger a single refresh.
            if (await refreshSession()) {
                return api(originalRequest);
            }

            const { store } = await import('@/store');
            store.dispatch(logout());
            // Guard window access — axios interceptors can fire during module init on the server
            if (typeof window !== 'undefined') {
                const path = window.location.pathname;
                if (!AUTH_PAGES.some((p) => path.startsWith(p)) && !path.startsWith('/shop')) {
                    window.location.href = '/login';
                }
            }
        }

        return Promise.reject(error);
    }
);

export default api;
