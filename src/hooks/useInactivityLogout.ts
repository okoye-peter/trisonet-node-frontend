'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';
import { useLogout } from './useLogout';

/** How long with no activity in ANY open tab before the user is logged out. */
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
/** How long before the logout the "still there?" warning appears. */
const WARNING_BEFORE_MS = 60 * 1000;
const CHECK_EVERY_MS = 10 * 1000;
/** Activity is written to localStorage at most this often (mousemove fires constantly). */
const WRITE_THROTTLE_MS = 5 * 1000;

// Shared by all tabs, so working in one tab keeps the others signed in too.
const STORAGE_KEY = 'tn_last_activity';
const WARNING_TOAST_ID = 'inactivity-warning';

const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'] as const;

function readLastActivity(fallback: number) {
    try {
        const stored = Number(localStorage.getItem(STORAGE_KEY));
        return Number.isFinite(stored) && stored > 0 ? Math.max(stored, fallback) : fallback;
    } catch {
        return fallback; // storage blocked (private mode etc.): this tab's own activity only
    }
}

export function useInactivityLogout() {
    const performLogout = useLogout();

    useEffect(() => {
        let lastActivity = Date.now();
        let lastWrite = 0;
        let warned = false;
        let loggedOut = false;

        const write = (now: number) => {
            lastWrite = now;
            try { localStorage.setItem(STORAGE_KEY, String(now)); } catch { /* ignore */ }
        };

        const markActive = () => {
            const now = Date.now();
            lastActivity = now;
            if (warned) {
                warned = false;
                toast.dismiss(WARNING_TOAST_ID);
            }
            if (now - lastWrite >= WRITE_THROTTLE_MS) write(now);
        };

        const check = () => {
            if (loggedOut) return;
            const idle = Date.now() - readLastActivity(lastActivity);
            if (idle >= INACTIVITY_TIMEOUT_MS) {
                loggedOut = true;
                toast.dismiss(WARNING_TOAST_ID);
                toast.info('You were logged out after 30 minutes of inactivity.');
                performLogout();
                return;
            }
            if (idle >= INACTIVITY_TIMEOUT_MS - WARNING_BEFORE_MS) {
                if (!warned) {
                    warned = true;
                    toast.warning('You will be logged out in about a minute because you have been inactive.', {
                        id: WARNING_TOAST_ID,
                        duration: WARNING_BEFORE_MS,
                        action: { label: 'Stay signed in', onClick: markActive },
                    });
                }
            } else if (warned) {
                // Another tab was used in the meantime.
                warned = false;
                toast.dismiss(WARNING_TOAST_ID);
            }
        };

        // Coming back to the tab (or waking the laptop): check at once instead of waiting for the next tick.
        const onVisible = () => { if (document.visibilityState === 'visible') check(); };

        write(lastActivity);
        const interval = setInterval(check, CHECK_EVERY_MS);
        ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, markActive, { passive: true }));
        document.addEventListener('visibilitychange', onVisible);

        return () => {
            clearInterval(interval);
            toast.dismiss(WARNING_TOAST_ID);
            ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, markActive));
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [performLogout]);
}
