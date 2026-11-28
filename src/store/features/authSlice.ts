import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { User } from '@/types';
import { hasSessionHint, setSessionHint } from '@/lib/session';

/**
 * Login state. Tokens are NOT kept here or in localStorage any more: the API holds the session in httpOnly
 * cookies (see lib/session.ts). `isAuthenticated` starts from a non-secret hint and is confirmed by the
 * profile request (AuthGuard); a 401 that can't be refreshed logs the user out.
 */
interface AuthState {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;
}

// NOTE: Do NOT read localStorage here — this runs on the server during SSR and would cause a hydration
// mismatch. `initAuth` is dispatched on the client after mount (Providers).
const initialState: AuthState = {
    user: null,
    isAuthenticated: false,
    // true until Providers has checked the hint / moved an old localStorage session to cookies
    isLoading: true,
    error: null,
};

export const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        loginStart: (state) => {
            state.isLoading = true;
            state.error = null;
        },
        /** The API has just set the session cookies (login, registration, handoff). */
        loginSuccess: (state, action: PayloadAction<{ user: User }>) => {
            state.isLoading = false;
            state.isAuthenticated = true;
            state.user = action.payload.user;
            setSessionHint(true);
        },
        loginFailure: (state, action: PayloadAction<string>) => {
            state.isLoading = false;
            state.error = action.payload;
        },
        /** Clears local state only. To end the server session too, use useLogout / serverLogout(). */
        logout: (state) => {
            state.user = null;
            state.isAuthenticated = false;
            state.isLoading = false;
            setSessionHint(false);
        },
        setAuthStatus: (state, action: PayloadAction<boolean>) => {
            state.isAuthenticated = action.payload;
        },
        setUser: (state, action: PayloadAction<User>) => {
            state.user = action.payload;
        },
        /** Client-only, after mount (and after any old localStorage session was moved to cookies). */
        initAuth: (state) => {
            state.isAuthenticated = hasSessionHint();
            state.isLoading = false;
        },
    },
});

export const { loginStart, loginSuccess, loginFailure, logout, setAuthStatus, setUser, initAuth } = authSlice.actions;

export default authSlice.reducer;
