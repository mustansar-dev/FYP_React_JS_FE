import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  user: null,
  ready: false,
  storageNotice: '',
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionRestored(state, action) {
      state.user = action.payload || null;
      state.ready = true;
      state.storageNotice = '';
    },
    sessionAccepted(state, action) {
      state.user = action.payload;
      state.ready = true;
      state.storageNotice = '';
    },
    userUpdated(state, action) {
      state.user = action.payload;
    },
    sessionCleared(state) {
      state.user = null;
      state.ready = true;
      state.storageNotice = '';
    },
    sessionRestoreFailed(state, action) {
      state.user = null;
      state.ready = true;
      state.storageNotice = action.payload || '';
    },
  },
});

export const authActions = authSlice.actions;
export default authSlice.reducer;
