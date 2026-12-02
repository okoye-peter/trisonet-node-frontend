import { apiSlice, type AppResponse } from './apiSlice';
import type { 
    User, 
    PatronDashboardResponse, 
    PatronBeneficiariesResponse,
    PatronMembersResponse,
    PatronGroupTransaction,
    PagaVirtualAccountDetails,
    PatronPlanDetail,
    PatronTransactionsResponse
} from '@/types';

export interface PatronAdminLinkRow {
    id: string;
    code: string;
    active: boolean;
    /** organization = an old per-organization link kept disabled because the leader already had their own */
    type: 'individual' | 'leader' | 'co-patron' | 'organization';
    name: string;
    /** the organization the patron belongs to (leader / co-patron) */
    organization: string | null;
    patron: { id: string; name: string; email: string } | null;
    patronageBalance: number;
    /** what the admin can still register from this patron's first funding */
    availableSlots: number;
    access: PatronAdminAccess;
    registered: number;
    earned: number;
}

/**
 * The admin only ever uses half of a patron's FIRST funding (individual: first activation payment;
 * organization patron: their share of the organization's first credit). Once that first funding is used
 * up, by anyone, the admin's access ends for good.
 */
export type PatronAdminAccessStatus = 'open' | 'not_funded' | 'quota_used' | 'first_funding_used' | 'needs_funding';

export interface PatronAdminAccess {
    firstFunding: number;
    firstFundingSlots: number;
    adminQuota: number;
    adminUsed: number;
    /** all registrations charged to the wallet so far (admin's and the patron's own) */
    registrations: number;
    adminSlots: number;
    walletSlots: number;
    status: PatronAdminAccessStatus;
}

export interface PatronAdminLinksResponse {
    activationFee: number;
    totals: { availableSlots: number; registered: number; earned: number };
    links: PatronAdminLinkRow[];
}

export interface PatronAdminMemberInfo {
    isAdminMember: boolean;
    adminMember: {
        name: string;
        patronageBalance: number;
        activationFee: number;
        availableSlots: number;
        firstFunding: number;
        firstFundingSlots: number;
        adminQuota: number;
        adminUsed: number;
        registrations: number;
        status: PatronAdminAccessStatus;
    } | null;
}

export const patronApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        getPatronPlans: builder.query<AppResponse<PatronPlanDetail[]>, void>({
            query: () => 'patrons/plans',
        }),
        getPatronDashboard: builder.query<AppResponse<PatronDashboardResponse>, { page?: number; txPage?: number } | void>({
            query: (params) => ({
                url: 'patrons/dashboard',
                params: params || {},
            }),
            providesTags: ['User', 'Wallet'],
        }),
        getPatronMembers: builder.query<AppResponse<PatronMembersResponse>, { page?: number; search?: string } | void>({
            query: (params) => ({
                url: 'patrons/members',
                params: params || {},
            }),
            providesTags: ['User'],
        }),
        getPatronGroupMembers: builder.query<AppResponse<PatronMembersResponse>, { page?: number; search?: string } | void>({
            query: (params) => ({
                url: 'patrons/group-members',
                params: params || {},
            }),
            providesTags: ['User'],
        }),
        getPatronBeneficiaries: builder.query<AppResponse<PatronBeneficiariesResponse>, { page?: number } | void>({
            query: (params) => ({
                url: 'patrons/beneficiaries',
                params: params || {},
            }),
            providesTags: ['User'],
        }),
        addPatronMember: builder.mutation<AppResponse<User>, { name: string; email: string; phone: string; password?: string; isCoPatron?: boolean }>({
            query: ({ isCoPatron, ...body }) => ({
                url: isCoPatron ? 'patrons/add-co-patron' : 'patrons/members',
                method: 'POST',
                body,
            }),
            invalidatesTags: ['User'],
        }),
        /** Deactivate (active: false) or reactivate a patron facilitator. */
        setPatronFacilitatorStatus: builder.mutation<AppResponse<{ id: string; isDeactivated: boolean }>, { id: string; active: boolean }>({
            query: ({ id, active }) => ({
                url: `patrons/members/${id}/status`,
                method: 'PATCH',
                body: { active },
            }),
            invalidatesTags: ['User'],
        }),
        deletePatronFacilitator: builder.mutation<AppResponse<{ id: string }>, string>({
            query: (id) => ({
                url: `patrons/members/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['User'],
        }),
        createPatronGroup: builder.mutation<AppResponse<void>, { name: string; amount: number; type: string; plan: string }>({
            query: (body) => ({
                url: 'patrons/create-group',
                method: 'POST',
                body,
            }),
            invalidatesTags: ['User', 'Wallet'],
        }),
        creditPatronMember: builder.mutation<AppResponse<PatronGroupTransaction>, { amount: number; member_id: string }>({
            query: (body) => ({
                url: 'patrons/credit-member',
                method: 'POST',
                body,
            }),
            invalidatesTags: ['Wallet'],
        }),
        fundPatronGroup: builder.mutation<AppResponse<{ reference: string, amount: number, account_detail: PagaVirtualAccountDetails }>, { amount: number }>({
            query: (body) => ({
                url: 'patrons/fund-group',
                method: 'POST',
                body,
            }),
        }),
        topUpPatronGroup: builder.mutation<AppResponse<{ reference: string; amount: number; subtotal: number; charge: number; account_detail: PagaVirtualAccountDetails }>, { amount: number }>({
            query: (body) => ({
                url: 'patrons/top-up-group',
                method: 'POST',
                body,
            }),
        }),
        checkPatronFundingStatus: builder.query<AppResponse<{ status: string }>, string>({
            query: (reference) => `patrons/funding-status/${reference}`,
        }),
        sendPatronWithdrawalOtp: builder.mutation<AppResponse<void>, void>({
            query: () => ({
                url: 'patrons/withdrawal/otp',
                method: 'POST',
            }),
        }),
        getPatronTransactions: builder.query<AppResponse<PatronTransactionsResponse>, { page?: number; limit?: number } | void>({
            query: (params) => ({
                url: 'patrons/transactions',
                params: params || {},
            }),
            providesTags: ['Wallet'],
        }),
        getPatronEarnings: builder.query<AppResponse<{ 
            assetBalance: number; 
            gkwthBalance: number; 
            conversionRate: number; 
            maxConvertibleAmount: number;
            nextAllowedConversionDate: string | null;
            transactions: any[]; 
            meta: any 
        }>, { page?: number } | void>({
            query: (params) => ({
                url: 'patrons/earnings',
                params: params || {},
            }),
            providesTags: ['Wallet'],
        }),
        getPatronAdminMember: builder.query<AppResponse<PatronAdminMemberInfo>, void>({
            query: () => 'patrons/admin-member',
            providesTags: ['Wallet'],
        }),
        getPatronAdminLinks: builder.query<AppResponse<PatronAdminLinksResponse>, void>({
            query: () => 'patrons/admin-links',
            providesTags: ['Wallet'],
        }),
        convertPatronEarnings: builder.mutation<AppResponse<{ convertedAmount: number; conversionRate: number }>, { amount: number }>({
            query: (body) => ({
                url: 'earnings/convert',
                method: 'POST',
                body,
            }),
            invalidatesTags: ['Wallet'],
        }),
    }),
});

export const {
    useGetPatronPlansQuery,
    useGetPatronDashboardQuery,
    useGetPatronMembersQuery,
    useGetPatronGroupMembersQuery,
    useGetPatronBeneficiariesQuery,
    useAddPatronMemberMutation,
    useCreatePatronGroupMutation,
    useSetPatronFacilitatorStatusMutation,
    useDeletePatronFacilitatorMutation,
    useCreditPatronMemberMutation,
    useFundPatronGroupMutation,
    useTopUpPatronGroupMutation,
    useCheckPatronFundingStatusQuery,
    useLazyCheckPatronFundingStatusQuery,
    useSendPatronWithdrawalOtpMutation,
    useGetPatronTransactionsQuery,
    useGetPatronEarningsQuery,
    useConvertPatronEarningsMutation,
    useGetPatronAdminMemberQuery,
    useGetPatronAdminLinksQuery,
} = patronApi;
