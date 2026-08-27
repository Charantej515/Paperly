import { configureStore } from '@reduxjs/toolkit'

import authReducer from '../features/auth/authSlice'
import { paperlyApi } from '../features/documents/documentsApi'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [paperlyApi.reducerPath]: paperlyApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(paperlyApi.middleware),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
