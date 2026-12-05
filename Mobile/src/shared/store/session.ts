import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from '../api/types';

export interface SessionState {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: User | null;
  deviceId: string | null;
  onboarded: boolean;
}

const initialState: SessionState = { status: 'loading', user: null, deviceId: null, onboarded: false };

const slice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    restored(state, action: PayloadAction<Pick<SessionState, 'user' | 'deviceId' | 'onboarded'>>) {
      Object.assign(state, action.payload);
      state.status = action.payload.user ? 'signedIn' : 'signedOut';
    },
    signedIn(state, action: PayloadAction<{ user: User; deviceId: string | null }>) {
      state.status = 'signedIn';
      state.user = action.payload.user;
      state.deviceId = action.payload.deviceId;
    },
    signedOut(state) {
      state.status = 'signedOut';
      state.user = null;
      state.deviceId = null;
    },
    userUpdated(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
    onboardingFinished(state) {
      state.onboarded = true;
    },
  },
});

export const sessionActions = slice.actions;
export const sessionReducer = slice.reducer;
