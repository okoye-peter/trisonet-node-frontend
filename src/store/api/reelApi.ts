import { apiSlice, type AppResponse } from './apiSlice';

export interface Reel {
    id: string;
    url: string;
    cloudinaryPublicId: string;
    fileType: 'image' | 'video';
    caption: string | null;
    createdAt: string;
    updatedAt: string;
    likeCount: number;
    commentCount: number;
    viewCount: number;
    likedByMe: boolean;
}

export interface ReelsPaginated {
    data: Reel[];
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
}

export interface ReelComment {
    id: string;
    comment: string;
    createdAt: string;
    isMine: boolean;
    user: { id: string; name: string; username: string | null; pictureUrl: string | null };
}

export interface ReelCommentsPage {
    data: ReelComment[];
    nextCursor: string | null;
    total: number;
}

export const reelApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        // Infinite feed: every page goes into one cache entry, appended in order and without repeats.
        getReels: builder.query<AppResponse<ReelsPaginated>, { page: number; limit: number }>({
            query: (params) => ({ url: 'reels', params }),
            serializeQueryArgs: ({ endpointName, queryArgs }) => `${endpointName}-${queryArgs.limit}`,
            merge: (cache, incoming, { arg }) => {
                if (!cache.data || !incoming.data || arg.page === 1) return incoming;
                const seen = new Set(cache.data.data.map((r) => r.id));
                cache.data.data.push(...incoming.data.data.filter((r) => !seen.has(r.id)));
                cache.data.current_page = incoming.data.current_page;
                cache.data.last_page = incoming.data.last_page;
                cache.data.total = incoming.data.total;
            },
            forceRefetch: ({ currentArg, previousArg }) => currentArg?.page !== previousArg?.page,
            keepUnusedDataFor: 0,
        }),
        getReel: builder.query<AppResponse<Reel>, string>({
            query: (id) => `reels/${id}`,
        }),
        setReelLike: builder.mutation<AppResponse<{ liked: boolean; likeCount: number }>, { id: string; liked: boolean }>({
            query: ({ id, liked }) => ({ url: `reels/${id}/like`, method: 'PUT', body: { liked } }),
        }),
        recordReelView: builder.mutation<AppResponse<null>, string>({
            query: (id) => ({ url: `reels/${id}/view`, method: 'POST' }),
        }),
        getReelComments: builder.query<AppResponse<ReelCommentsPage>, { id: string; cursor?: string | null }>({
            query: ({ id, cursor }) => ({ url: `reels/${id}/comments`, params: cursor ? { cursor } : undefined }),
            providesTags: (_r, _e, { id }) => [{ type: 'ReelComment', id }],
        }),
        addReelComment: builder.mutation<AppResponse<ReelComment>, { id: string; comment: string }>({
            query: ({ id, comment }) => ({ url: `reels/${id}/comments`, method: 'POST', body: { comment } }),
        }),
        deleteReelComment: builder.mutation<AppResponse<null>, { id: string; commentId: string }>({
            query: ({ id, commentId }) => ({ url: `reels/${id}/comments/${commentId}`, method: 'DELETE' }),
        }),
    }),
});

export const {
    useGetReelsQuery,
    useGetReelQuery,
    useSetReelLikeMutation,
    useRecordReelViewMutation,
    useLazyGetReelCommentsQuery,
    useAddReelCommentMutation,
    useDeleteReelCommentMutation,
} = reelApi;
