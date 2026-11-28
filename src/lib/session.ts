/**
 * Cookie-based login session helpers.
 *
 * The API keeps the session in httpOnly cookies (tn_access / tn_refresh) that page JavaScript can't read, so a
 * script injected into the page has no token to steal. This file never sees a token, apart from the 5-minute
 * socket token, which only opens the chat/auction socket.
 *
 * Every request must send cookies (`credentials: 'include'` / `withCredentials`) and the header
 * `X-Requested-With: XMLHttpRequest`. The API rejects state-changing cookie requests without it, as CSRF protection.
 */

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
export const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' } as const;

/**
 * Non-secret marker meaning "this browser probably has a session", so pages know whether to load the profile
 * without first making a request that would 401 for guests. The real check is always the API.
 */
const SESSION_HINT_KEY = 'tn_session';
// Where the old app kept tokens; anything left there is moved to cookies once, then deleted.
const LEGACY_KEYS = ['token', 'refreshToken'] as const;

export function hasSessionHint() {
    return typeof window !== 'undefined' && localStorage.getItem(SESSION_HINT_KEY) === '1';
}

export function setSessionHint(on: boolean) {
    if (typeof window === 'undefined') return;
    if (on) localStorage.setItem(SESSION_HINT_KEY, '1');
    else localStorage.removeItem(SESSION_HINT_KEY);
}

function post(path: string, body?: unknown, extraHeaders: Record<string, string> = {}) {
    return fetch(`${API_URL}${path}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...CSRF_HEADER, ...extraHeaders },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Renews the session using the refresh cookie. Concurrent callers share one request, because refresh tokens
 * rotate: two refreshes racing each other would make one of them fail and log the user out.
 */
export function refreshSession(): Promise<boolean> {
    if (!refreshInFlight) {
        refreshInFlight = post('/auth/refresh-token')
            .then((res) => res.ok)
            .catch(() => false)
            .finally(() => {
                // Let requests that started during the refresh reuse its result briefly.
                setTimeout(() => { refreshInFlight = null; }, 1000);
            });
    }
    return refreshInFlight;
}

/** Ends the session on the server (clears cookies, revokes the refresh token). Never throws. */
export async function serverLogout() {
    setSessionHint(false);
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    try {
        await post('/auth/logout');
    } catch {
        // offline: the cookies still expire on their own
    }
}

/** A 5-minute token for opening the socket.io connection. */
export async function getSocketToken(): Promise<string | null> {
    const get = () => fetch(`${API_URL}/auth/socket-token`, { credentials: 'include', headers: { ...CSRF_HEADER } });
    let res = await get();
    if (res.status === 401 && (await refreshSession())) res = await get();
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data?.token ?? null;
}

/**
 * One-time move for browsers still holding tokens in localStorage from before cookies: trade the old refresh
 * token for cookies, then delete it. Returns true if the browser now has a cookie session.
 */
export async function migrateLegacySession(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const legacyRefresh = localStorage.getItem('refreshToken');
    if (!legacyRefresh) return false;
    let ok = false;
    try {
        const res = await post('/auth/refresh-token', { refreshToken: legacyRefresh }, { 'X-Auth-Mode': 'cookie' });
        ok = res.ok;
    } catch {
        ok = false;
    }
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    setSessionHint(ok);
    return ok;
}
