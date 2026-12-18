import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { normalizeApiError } from '@/shared/api/apiError';
import { authApi } from '../api/auth.api';
import type { AuthUser, LoginRequest } from '../types/auth.types';
import {
  clearPersistedSession,
  readPersistedSession,
  writePersistedSession,
} from './sessionStorage';

export interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
}

interface SessionPayload {
  token: string;
  user: AuthUser;
}

const restored = readPersistedSession();

const initialState: AuthState = {
  user: restored?.user ?? null,
  token: restored?.token ?? null,
  isAuthenticated: restored !== null,
};

export const loginThunk = createAsyncThunk<
  SessionPayload,
  LoginRequest,
  { rejectValue: string }
>('auth/login', async (payload, { rejectWithValue }) => {
  try {
    const response = await authApi.login(payload);
    if (!response.token || !response.user) {
      return rejectWithValue(
        'The server returned an incomplete sign-in response. Please try again.',
      );
    }
    writePersistedSession(response.token, response.user);
    return { token: response.token, user: response.user };
  } catch (error) {
    const normalized = normalizeApiError(error);
    if (normalized.status !== null && normalized.status >= 500) {
      return rejectWithValue(
        'Sign-in did not go through. Check your username and password, then try again.',
      );
    }
    return rejectWithValue(normalized.message);
  }
});

export const completeOAuthThunk = createAsyncThunk<
  SessionPayload,
  { token: string },
  { rejectValue: string }
>('auth/completeOAuth', async ({ token }, { rejectWithValue }) => {
  try {
    const profile = await authApi.getProfile(token);
    const user: AuthUser = {
      id: profile.id,
      username: profile.username,
      email: profile.email,
      avatarUrl: profile.avatarUrl ?? null,
      createdAt: profile.createdAt,
      scoreTotal: profile.scoreTotal,
      matchesPlayed: profile.matchesPlayed,
      wins: profile.wins,
      rank: profile.rank,
    };
    writePersistedSession(token, user);
    return { token, user };
  } catch (error) {
    return rejectWithValue(normalizeApiError(error).message);
  }
});

export const logoutThunk = createAsyncThunk(
  'auth/logout',
  async (_argument, { dispatch }) => {
    // Clear the local session first so the UI responds immediately. The
    // backend logout is best-effort: it clears the HttpOnly cookie, but it
    // does not require a bearer token.
    clearPersistedSession();
    dispatch(sessionCleared());
    try {
      await authApi.logout();
    } catch {
      // Signing out locally must always succeed, even if the server call fails.
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionCleared(state) {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
    },
    /** Applies a server-confirmed profile change to the session snapshot so the
     *  Topbar, Account Menu and every page read the same identity. */
    profileUpdated(state, action: PayloadAction<Partial<AuthUser>>) {
      if (!state.user) return;
      state.user = { ...state.user, ...action.payload };
      if (state.token) writePersistedSession(state.token, state.user);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.isAuthenticated = true;
      })
      .addCase(completeOAuthThunk.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.isAuthenticated = true;
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
      });
  },
});

export const { sessionCleared, profileUpdated } = authSlice.actions;
export default authSlice.reducer;
