import { apiSlice, type AppResponse } from './apiSlice';

/**
 * awaiting_payment: form saved, fee not paid -> active: fee confirmed (no guarantors or review for membership).
 * awaiting_guarantors and pending_review are only left on older applications; rejected: admin turned it down
 * (fee kept; apply and pay again).
 */
export type CoopMembershipStatus = 'awaiting_payment' | 'awaiting_guarantors' | 'pending_review' | 'rejected' | 'active';
export type CoopGuarantorStatus = 'pending' | 'accepted' | 'declined';

export interface CoopGuarantor {
    id: string;
    name: string;
    pimId: string | null;
    status: CoopGuarantorStatus;
    declineReason: string | null;
    respondedAt: string | null;
}

/** A request to this user to guarantee someone's loan, or a loan they already guarantee. */
export interface CoopGuarantee {
    id: string;
    applicantName: string;
    applicantUsername: string | null;
    applicantPimId: string | null;
    loanStatus: CoopLoanStatus;
    loanAmount: number;
    askedAt: string | null;
    respondedAt: string | null;
}

export interface CoopGuarantorRules {
    min: number;
    max: number;
    limitPerGuarantor: number;
}

export interface CoopGuarantorLookup {
    pimId: string;
    ok: boolean;
    name: string | null;
    reason: string | null;
}
export type CoopPaymentChannel = 'bank_transfer' | 'card';

export interface CoopMembership {
    id: string;
    status: CoopMembershipStatus;
    occupation: string;
    employerOrBusiness: string | null;
    employmentStatus: CoopEmploymentStatus | null;
    employmentDetails: Record<string, string | number>;
    residentialAddress: string;
    /** The member they named as having encouraged them to join. */
    referrer: { name: string; pimId: string | null } | null;
    rejectionReason: string | null;
    reviewedAt: string | null;
    feeAmount: number | null;
    feePaidAt: string | null;
    submittedAt: string | null;
}

export interface CoopPlan {
    id: string;
    name: string;
    description: string | null;
    lockDurationDays: number;
    /** Kept for older screens: 100 / savingsPercent. */
    loanMultiplier: number;
    /** The loan on offer. All or nothing: only a member who saves requiredSavings in full can request it. */
    loanAmount: number;
    savingsPercent: number;
    /** loanAmount x savingsPercent / 100, saved in any number of payments within the saving period. */
    requiredSavings: number;
    repaymentDurationDays: number;
    lateFeePercent: number;
    /** Lagos dates "YYYY-MM-DD", both inclusive; null = no limit. */
    registrationOpensOn: string | null;
    registrationClosesOn: string | null;
    /** upcoming: can't join yet (opens on registrationOpensOn). Closed plans aren't sent. */
    registrationState: 'upcoming' | 'open' | 'closed';
}

export type CoopLockStatus = 'pending_deposit' | 'locked' | 'matured' | 'loan_requested' | 'loan_active' | 'completed' | 'withdrawn' | 'abandoned';

/** A member's plan, on the terms they joined with. lockAmount is their total savings, top-ups included. */
export interface CoopLock {
    id: string;
    planId: string;
    planName: string;
    status: CoopLockStatus;
    lockAmount: number;
    lockDurationDays: number;
    loanMultiplier: number;
    /** Fixed-loan plans: 0 until requiredSavings is reached, then the plan's loan. Older plans: savings x loanMultiplier. */
    loanAmount: number;
    /** Fixed-loan plans only; null on older "x savings" plans. */
    targetLoanAmount: number | null;
    savingsPercent: number | null;
    requiredSavings: number | null;
    /** Saved enough to request the loan. */
    qualifies: boolean;
    repaymentDurationDays: number;
    lateFeePercent: number;
    lockedAt: string | null;
    maturesAt: string | null;
    withdrawnAt: string | null;
    closedAt: string | null;
    createdAt: string | null;
}

/** awaiting_guarantors: asked, waiting for 2 guarantors -> pending: admin to decide -> active ... ; cancelled by the member. */
export type CoopLoanStatus = 'awaiting_guarantors' | 'pending' | 'active' | 'overdue' | 'repaid' | 'rejected' | 'cancelled';

/** The open plan's latest loan request. `balance` is the cooperative balance: approved money not yet sent to the bank. */
export interface CoopLoan {
    id: string;
    status: CoopLoanStatus;
    amount: number;
    lateFeePercent: number;
    lateFeeAmount: number;
    amountRepaid: number;
    totalDue: number;
    outstanding: number;
    balance: number;
    rejectionReason: string | null;
    guarantors: CoopGuarantor[];
    acceptedGuarantors: number;
    requestedAt: string | null;
    disbursedAt: string | null;
    dueAt: string | null;
    repaidAt: string | null;
    lateFeeAppliedAt: string | null;
}

export interface CoopRepayment {
    id: string;
    amount: number;
    method: 'wallet' | 'coop_balance' | 'bank_transfer' | 'card';
    createdAt: string | null;
}

/** Money that went into the open plan. */
export interface CoopDeposit {
    id: string;
    /** What went into savings. */
    amount: number;
    /** Paga's charge on top of the savings (0 if none). Optional: older backends don't send it. */
    processingFee?: number;
    /** What the partner actually paid: savings + processing fee. */
    totalPaid?: number;
    type: 'deposit' | 'topup';
    channel: CoopPaymentChannel;
    /** pending: paid by bank transfer or card but not confirmed by Paga yet. */
    status: 'paid' | 'pending';
    reference: string;
    paidAt: string | null;
    createdAt: string | null;
}

export interface CoopOverview {
    eligible: boolean;
    ineligibleReason: string | null;
    membershipFee: number;
    membership: CoopMembership | null;
    guarantorRules: CoopGuarantorRules;
    /** People asking this user to be their guarantor, waiting for an answer. */
    guarantorRequests: CoopGuarantee[];
    /** People this user has agreed to guarantee. */
    guaranteeing: CoopGuarantee[];
    plans: CoopPlan[];
    openLock: CoopLock | null;
    /** The open plan's first deposit and top-ups, newest first. */
    deposits: CoopDeposit[];
    loan: CoopLoan | null;
    repayments: CoopRepayment[];
    pendingBankPayouts: number;
    hasBankDetails: boolean;
    bankName: string | null;
    accountNumberLast4: string | null;
    /** Finished plans; load them with useGetCoopHistoryQuery. */
    pastPlanCount: number;
}

export type CoopPastStatus = 'completed' | 'withdrawn' | 'abandoned';

export interface CoopHistoryParams {
    status?: CoopPastStatus;
    q?: string;
    from?: string; // YYYY-MM-DD
    to?: string;   // YYYY-MM-DD
    sort?: 'newest' | 'oldest';
    page?: number;
    limit?: number;
}

export interface CoopHistoryItem extends CoopLock {
    deposits: CoopDeposit[];
    loans: (CoopLoan & { repayments: CoopRepayment[] })[];
}

export interface CoopHistory {
    items: CoopHistoryItem[];
    meta: { page: number; limit: number; total: number; totalPages: number };
    counts: Partial<Record<CoopPastStatus | 'all', number>>;
    summary: { plansFinished: number; totalBorrowed: number; totalRepaid: number; totalLateFees: number; savingsWithdrawn: number };
}

export type CoopEmploymentStatus = 'employed' | 'self_employed' | 'student' | 'unemployed' | 'retired';

export interface CoopMembershipForm {
    employmentStatus: CoopEmploymentStatus;
    employmentDetails: Record<string, string | number | null>;
    residentialAddress: string;
    referrerPim?: string | null;
}

export interface CoopPaymentStart {
    reference: string;
    channel: CoopPaymentChannel;
    accountDetail?: {
        accountName: string;
        bankName: string;
        accountNumber: string;
        amount: number;
        expiresAt: string | null;
    };
    checkout?: {
        publicKey: string;
        amount: number;
        email: string;
        phoneNumber: string;
    };
}

export interface CoopPaymentStatus {
    reference: string;
    purpose: 'membership_fee' | 'lock_deposit' | 'lock_topup' | 'loan_repayment';
    status: 'pending' | 'paid' | 'failed' | 'mismatch';
    amount: number;
    paidAt: string | null;
}

export const coopApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        getCoopOverview: builder.query<AppResponse<CoopOverview>, void>({
            query: () => 'coop/overview',
            providesTags: ['Coop'],
        }),
        getCoopGuarantorRequests: builder.query<AppResponse<CoopGuarantee[]>, void>({
            query: () => 'coop/guarantor-requests',
            providesTags: ['Coop'],
        }),
        getCoopHistory: builder.query<AppResponse<CoopHistory>, CoopHistoryParams>({
            query: (params) => {
                const qs = new URLSearchParams();
                Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '') qs.set(k, String(v)); });
                return `coop/history?${qs.toString()}`;
            },
            providesTags: ['Coop'],
        }),
        submitCoopMembership: builder.mutation<AppResponse<CoopMembership>, CoopMembershipForm>({
            query: (body) => ({ url: 'coop/membership', method: 'POST', body }),
            invalidatesTags: ['Coop'],
        }),
        lookupCoopReferrer: builder.query<AppResponse<CoopGuarantorLookup>, string>({
            query: (pim) => `coop/referrer/lookup?pim=${encodeURIComponent(pim)}`,
            keepUnusedDataFor: 30,
        }),
        lookupCoopGuarantor: builder.query<AppResponse<CoopGuarantorLookup>, string>({
            query: (pim) => `coop/guarantors/lookup?pim=${encodeURIComponent(pim)}`,
            keepUnusedDataFor: 30,
        }),
        addCoopGuarantor: builder.mutation<AppResponse<CoopLoan>, { pim: string }>({
            query: (body) => ({ url: 'coop/loan/guarantors', method: 'POST', body }),
            invalidatesTags: ['Coop'],
        }),
        removeCoopGuarantor: builder.mutation<AppResponse<CoopLoan>, string>({
            query: (id) => ({ url: `coop/loan/guarantors/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Coop'],
        }),
        acceptCoopGuarantee: builder.mutation<AppResponse<{ status: string; applicationComplete: boolean }>, { id: string; pin: string }>({
            query: ({ id, pin }) => ({ url: `coop/guarantor-requests/${id}/accept`, method: 'POST', body: { pin } }),
            invalidatesTags: ['Coop'],
        }),
        declineCoopGuarantee: builder.mutation<AppResponse<{ status: string }>, { id: string; reason?: string | null }>({
            query: ({ id, reason }) => ({ url: `coop/guarantor-requests/${id}/decline`, method: 'POST', body: { reason: reason || null } }),
            invalidatesTags: ['Coop'],
        }),
        payCoopMembershipFee: builder.mutation<AppResponse<CoopPaymentStart>, { channel: CoopPaymentChannel }>({
            query: (body) => ({ url: 'coop/membership/fee', method: 'POST', body }),
        }),
        // No deposit needed. No cache invalidation: the join dialog may go on to take a first deposit; the page refetches when it closes.
        joinCoopPlan: builder.mutation<AppResponse<{ lock: CoopLock }>, { planId: string }>({
            query: ({ planId }) => ({ url: `coop/plans/${planId}/join`, method: 'POST', body: {} }),
        }),
        // No invalidation, as above.
        topUpCoopLock: builder.mutation<AppResponse<CoopPaymentStart>, { amount: number; channel: CoopPaymentChannel }>({
            query: (body) => ({ url: 'coop/lock/topup', method: 'POST', body }),
        }),
        leaveCoopPlan: builder.mutation<AppResponse<{ left: boolean }>, void>({
            query: () => ({ url: 'coop/plan/leave', method: 'POST' }),
            invalidatesTags: ['Coop'],
        }),
        /** Sends matured savings straight to the member's bank (a plan with nothing saved is just closed, no PIN needed). */
        withdrawCoopSavings: builder.mutation<AppResponse<{ status: 'sent' | 'processing' | 'closed'; amount: number; charges: number; sent: number }>, { pin?: string }>({
            query: (body) => ({ url: 'coop/lock/withdraw', method: 'POST', body }),
            invalidatesTags: ['Coop'],
        }),
        requestCoopLoan: builder.mutation<AppResponse<CoopLoan>, { guarantorPims: string[] }>({
            query: (body) => ({ url: 'coop/loan/request', method: 'POST', body }),
            invalidatesTags: ['Coop'],
        }),
        cancelCoopLoanRequest: builder.mutation<AppResponse<{ cancelled: boolean }>, void>({
            query: () => ({ url: 'coop/loan/cancel', method: 'POST' }),
            invalidatesTags: ['Coop'],
        }),
        withdrawCoopLoanBalance: builder.mutation<AppResponse<{ status: 'sent' | 'processing'; amount: number; charges: number; sent: number }>, { amount: number; pin: string }>({
            query: (body) => ({ url: 'coop/loan/withdraw', method: 'POST', body }),
            invalidatesTags: ['Coop'],
        }),
        // No invalidation: transfer details stay on screen; the page refetches once the payment is confirmed.
        payCoopLoanRepayment: builder.mutation<AppResponse<CoopPaymentStart>, { amount: number; channel: CoopPaymentChannel }>({
            query: (body) => ({ url: 'coop/loan/repay/pay', method: 'POST', body }),
        }),
        getCoopPaymentStatus: builder.query<AppResponse<CoopPaymentStatus>, string>({
            query: (reference) => `coop/payments/${reference}/status`,
            keepUnusedDataFor: 0,
        }),
    }),
});

export const {
    useGetCoopOverviewQuery,
    useGetCoopHistoryQuery,
    useSubmitCoopMembershipMutation,
    usePayCoopMembershipFeeMutation,
    useLazyLookupCoopGuarantorQuery,
    useLazyLookupCoopReferrerQuery,
    useGetCoopGuarantorRequestsQuery,
    useAddCoopGuarantorMutation,
    useRemoveCoopGuarantorMutation,
    useAcceptCoopGuaranteeMutation,
    useDeclineCoopGuaranteeMutation,
    useLazyGetCoopPaymentStatusQuery,
    useJoinCoopPlanMutation,
    useTopUpCoopLockMutation,
    useLeaveCoopPlanMutation,
    useWithdrawCoopSavingsMutation,
    useRequestCoopLoanMutation,
    useCancelCoopLoanRequestMutation,
    useWithdrawCoopLoanBalanceMutation,
    usePayCoopLoanRepaymentMutation,
} = coopApi;
