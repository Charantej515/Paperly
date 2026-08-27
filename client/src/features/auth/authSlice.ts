import { createSlice } from '@reduxjs/toolkit'

import type { User } from '../../types'

interface AuthState {
  user: User | null
  status: 'idle' | 'loading' | 'authenticated' | 'guest'
}

const initialState: AuthState = {
  user: null,
  status: 'idle',
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser: (state, action: { payload: User | null }) => {
      state.user = action.payload
      state.status = action.payload ? 'authenticated' : 'guest'
    },
    logout: (state) => {
      state.user = null
      state.status = 'guest'
    },
  },
})

export const { setUser, logout } = authSlice.actions
export default authSlice.reducer
