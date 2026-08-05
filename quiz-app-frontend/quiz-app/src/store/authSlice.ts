import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { authApi, type LoginPayload } from '../api/authApi';
import type { AuthState, User } from '../features/auth/types/auth.types';

// ── Async thunk ────────────────────────────────────────────────
export const loginThunk = createAsyncThunk(
  'auth/login',
  async (payload: LoginPayload, { rejectWithValue }) => {
    try {
      const res = await authApi.login(payload);
      return res; // { user, token }
    } catch (err: any) {
      const data = err?.response?.data;
      const message =
        data?.message ||
        data?.error ||
        (typeof data === 'string' ? data : null) ||
        'Login failed. Please try again.';
      return rejectWithValue(message);
    }
  }
);

// ── Initial state ──────────────────────────────────────────────
const storedToken = localStorage.getItem('token');
let storedUser: User | null = null;
try {
  storedUser = localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')!) : null;
} catch {
  localStorage.removeItem('user');
}

const initialState: AuthState = {
  user: storedUser,
  token: storedToken ?? null,
  isAuthenticated: !!storedToken,
  isLoading: false,
  error: null,
};

// ── Slice ──────────────────────────────────────────────────────
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.error = null;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    },
    clearError(state) {
      state.error = null;
    },
    setCredentials(state, action: PayloadAction<{ user: User; token: string }>) {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.isAuthenticated = true;
      localStorage.setItem('token', action.payload.token);
      localStorage.setItem('user', JSON.stringify(action.payload.user));
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        const { user, token } = action.payload as { user: User; token: string };
        state.user = user;
        state.token = token;
        state.isAuthenticated = true;
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const { logout, clearError, setCredentials } = authSlice.actions;
export default authSlice.reducer;