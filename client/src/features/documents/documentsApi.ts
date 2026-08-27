import { createApi } from '@reduxjs/toolkit/query/react'
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query/react'

import { baseQueryWithRefresh, tokenStore } from '../../app/api'
import type {
  DocumentDetail,
  DocumentListItem,
  TiptapDoc,
  User,
} from '../../types'

export interface UpdateDocumentArgs {
  id: number
  title?: string
  content?: TiptapDoc | null
}

export const paperlyApi = createApi({
  reducerPath: 'paperlyApi',
  baseQuery: baseQueryWithRefresh,
  tagTypes: ['Document', 'Me'],
  endpoints: (builder) => ({
    getMe: builder.query<User, void>({
      query: () => ({ url: '/auth/me/' }),
      providesTags: ['Me'],
    }),

    getDocuments: builder.query<DocumentListItem[], void>({
      query: () => ({ url: '/documents/' }),
      providesTags: (result) =>
        result
          ? [
              ...result.map((d) => ({ type: 'Document' as const, id: d.id })),
              { type: 'Document', id: 'LIST' },
            ]
          : [{ type: 'Document', id: 'LIST' }],
    }),

    getDocument: builder.query<DocumentDetail, number>({
      query: (id) => ({ url: `/documents/${id}/` }),
      providesTags: (_result, _err, id) => [{ type: 'Document', id }],
    }),

    createDocument: builder.mutation<DocumentDetail, { title?: string }>({
      query: (body) => ({
        url: '/documents/',
        method: 'POST',
        body: body || {},
      }),
      invalidatesTags: [{ type: 'Document', id: 'LIST' }],
    }),

    updateDocument: builder.mutation<DocumentDetail, UpdateDocumentArgs>({
      query: ({ id, ...patch }) => ({
        url: `/documents/${id}/`,
        method: 'PATCH',
        body: patch,
      }),
      invalidatesTags: (_result, _err, { id }) => [
        { type: 'Document', id },
        { type: 'Document', id: 'LIST' },
      ],
    }),

    deleteDocument: builder.mutation<void, number>({
      query: (id) => ({
        url: `/documents/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'Document', id: 'LIST' }],
    }),

    shareDocument: builder.mutation<
      unknown,
      { id: number; email: string; permission: 'view' | 'edit' }
    >({
      query: ({ id, ...body }) => ({
        url: `/documents/${id}/share/`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _err, { id }) => [{ type: 'Document', id }],
    }),

    revokeShare: builder.mutation<unknown, { id: number; user_id: number }>({
      query: ({ id, user_id }) => ({
        url: `/documents/${id}/revoke/`,
        method: 'POST',
        body: { user_id },
      }),
      invalidatesTags: (_result, _err, { id }) => [{ type: 'Document', id }],
    }),

    searchUsers: builder.query<User[], string>({
      query: (q) => ({ url: '/users/search/', params: { q } }),
    }),

    uploadFile: builder.mutation<DocumentDetail, { id: number; file: File }>({
      queryFn: async ({ id, file }, _api, _opts, _base) => {
        const formData = new FormData()
        formData.append('file', file)
        try {
          const res = await fetch(`/api/documents/${id}/upload/`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${tokenStore.getAccess() ?? ''}`,
            },
            body: formData,
          })
          const data = await res.json()
          if (!res.ok) {
            const error = {
              status: res.status,
              data,
            } as FetchBaseQueryError
            return { error }
          }
          return { data: data as DocumentDetail }
        } catch (e) {
          const error: FetchBaseQueryError = {
            status: 'CUSTOM_ERROR',
            error: e instanceof Error ? e.message : String(e),
          }
          return { error }
        }
      },
      invalidatesTags: (_result, _err, { id }) => [
        { type: 'Document', id },
        { type: 'Document', id: 'LIST' },
      ],
    }),
  }),
})

export const {
  useGetMeQuery,
  useGetDocumentsQuery,
  useGetDocumentQuery,
  useCreateDocumentMutation,
  useUpdateDocumentMutation,
  useDeleteDocumentMutation,
  useShareDocumentMutation,
  useRevokeShareMutation,
  useSearchUsersQuery,
  useLazySearchUsersQuery,
  useUploadFileMutation,
} = paperlyApi
