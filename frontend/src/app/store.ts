import { configureStore } from '@reduxjs/toolkit';
import authReducer from '@/features/auth/store/authSlice';
import { configureAccessToken } from '@/shared/api/httpClient';

export const store = configureStore({
  reducer: {
    auth: authReducer,
  },
});

configureAccessToken(() => store.getState().auth.token);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
