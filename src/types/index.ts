export const ROLES = {
    SUPER_ADMIN: 1,
    ADMIN: 2,
    CUSTOMER: 3,
    INFANT_ADMIN: 4,
    INFLUENCER: 5,
    SPONSOR: 6,
    SCHOOL: 7,
    PATRON: 8,
    STORE_GUEST: 9,
} as const;

// Roles that can use account switching (mirror of LINKABLE_ROLES in backend linked_account.service.ts)
export const LINKABLE_ROLES: number[] = [ROLES.CUSTOMER, ROLES.INFLUENCER, ROLES.SPONSOR, ROLES.PATRON, ROLES.SCHOOL];
// Roles that can start a new link (mirror of LINK_INITIATOR_ROLES in the backend). Others can only switch.
export const LINK_INITIATOR_ROLES: number[] = [ROLES.CUSTOMER];

export type Partner = {
    name?: string;
    email?: string;
    status?: boolean;
    activatedAt?: string | null;
    isUnitLeader?: boolean;
    createdAt?: string;
};

export type Wallet = {
    id?: number
    type: 'direct' | 'indirect' | 'central_treasury' | 'patronage' | 'earning' | 'shopping' | 'commission';
    amount: number;
    createdAt?: string;
    updatedAt?: string;
    userId?: number;
    isParentWallet?: boolean;
};

export interface Region {
    id: string;
    name: string;
    createdAt: string;
    updatedAt: string;
    max: number;
}

export interface DashboardStats {
    totalSales: number;
    migrationSales: number;
    isPendingLevel2Migration: boolean;
    wallets: Wallet[];
    region: Region | null;
    regionTotalUsers: number;
    assetDepot: number;
    assetDepotTarget: number;
    hasPendingActivation: boolean;
    activation?: {
        price: number;
        charge: number;
        infantFormFee: number;
        total: number;
    };
}

export interface User {
    id: string;
    patronId: string | null;
    name: string;
    username: string;
    email: string;
    phone: string;
    pictureUrl: string | null;
    cloudinaryPublicId: string | null;
    regionId: string;
    // Country state used for the weekly state migration. The user can change it themselves once.
    stateId?: string | null;
    // When the user used their one state change; set = only an admin can change it now
    stateChangedAt?: string | null;
    state?: { id: string; name: string; country: string } | null;
    nextOfKinName?: string | null;
    nextOfKinPhone?: string | null;
    role: number;
    accountState: number;
    country: string;
    emailVerificationCodeSentAt: string | null;
    emailVerifiedAt: string | null;
    status: boolean;
    bank: string | null;
    accountNumber: string | null;
    isInfant: boolean;
    birthDate: string | null;
    birthPlace: string | null;
    birthCertificate: string | null;
    lastSeen: string | null;
    activatedAt: string | null;
    isOnline: boolean;
    isSponsorAccount: boolean | null;
    accountActivationAcknowledgedAt: string | null;
    isUnitLeader: boolean;
    transferId: string | null;
    pimId: string | null;
    unblockingCode: string | null;
    blockedAt: string | null;
    createdAt: string;
    updatedAt: string;
    level: number;
    hasVerifiedLevel2: boolean;
    patronGroupId: string | null;
    storeInviteCode?: string | null;
    invitedById?: string | null;
    pendingPatronType?: string | null;
    patronActivated?: boolean;
    /** in a group organization (not an individual patron): never funds their own patronage wallet */
    isGroupPatron?: boolean;
    isOrganizationLeader?: boolean;
    /** suspended (users.is_deactivated), e.g. a patron facilitator deactivated by their leader */
    isDeactivated?: boolean;
    isPendingLevel2Migration?: boolean;
    canAccessAuction?: boolean;
    /** Cooperative is limited to the accounts in the backend's COOP_FEATURE_USERS for now. */
    canUseCooperative?: boolean;
    patronPlan?: {
        id: string;
        name: string;
        minAmount: number;
        maxAmount: number;
        earningPercentage: number | null;
    } | null;
    wallets?: Wallet[];
}

export interface ActivationCandidate {
    id: string;
    name: string;
    username: string;
    status: boolean;
    isInfant: boolean;
    role: number;
    sponsorId: string | null;
}

export interface UpdatePasswordRequest {
    currentPassword: string;
    password: string;
    confirmPassword: string;
}

export type VtuNetwork = 'MTN' | 'GLO' | 'AIRTEL' | '9MOBILE';

export interface VtuDataBundle {
    service_id: string;
    variation_id: number;
    service_name: string;
    data_plan: string;
    price: string;
    reseller_price: string;
    availability: string;
}

export interface VtuCablePackage {
    service_id: string;
    variation_id: number;
    service_name: string;
    package_bouquet: string;
    price: string;
    reseller_price: string;
    availability: string;
}

export interface VtuDataResponse {
    networks: string[];
    data_bundles: Record<string, VtuDataBundle[]>;
    wallets: Wallet[];
    packages: Record<string, VtuCablePackage[]>;
    providers: string[];
}

export interface BuyAirtimeRequest {
    amount: number;
    network: string;
    airtime_phone_no: string;
    airtime_wallet: string;
    withdrawal_pin: string;
}

export interface BuyDataRequest {
    data_bundle: string;
    data_network: string;
    data_phone_no: string;
    data_wallet: string;
    data_amount: number;
    withdrawal_pin: string;
}

export interface SubCableRequest {
    package: string;
    cabletv: string;
    dish_number: string;
    cable_amount: number;
    cable_wallet: string;
    withdrawal_pin: string;
}


export interface Bank {
    name: string;
    uuid: string;
    interInstitutionCode: string | null;
    sortCode: string | null;
    directDebitEnabled: boolean;
}

export interface BankAccountDetail {
    accountNumber: string;
    accountName: string;
    bankUUID: string;
    isValid: boolean;
}
export interface WardStats {
    wardSlotRemaining: number | 'unlimited';
    pricePerSlot: number;
    unlimitedSlotPrice: number;
}

export type Ward = User;

export interface PaginatedResult<T> {
    data: T[];
    meta: {
        totalItems: number;
        itemsPerPage: number;
        currentPage: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPreviousPage: boolean;
    };
}

export interface SchoolTerm {
    id: string;
    name: string;
}

export interface SchoolLevel {
    id: string;
    name: string;
}

export interface InfantSchoolFeeGroup {
    id: string;
    refNo: string;
    bank: string;
    accountNumber: string;
    user: {
        id: string;
        name: string;
        username: string;
        schoolUser?: {
            id: string;
            name: string;
        };
    };
}

export interface InfantSchoolFee {
    id: string;
    userId: string;
    amount: number;
    status: 'PENDING' | 'PAID' | 'REJECTED';
    accountNumber: string;
    bankName: string;
    schoolName: string;
    schoolClass: string;
    schoolTerm: string;
    createdAt: string;
    schoolTermRef?: SchoolTerm;
    schoolLevel?: SchoolLevel;
    infantSchoolFeeGroup?: InfantSchoolFeeGroup;
    user: {
        id: string;
        name: string;
        username: string;
    };
}

export interface WalletTransfer {
    id: string;
    senderWalletId: string;
    receiverWalletId: string;
    amount: number;
    reference: string | null;
    createdAt: string;
    updatedAt: string;
    senderWallet?: Wallet & {
        user: {
            id: string;
            name: string;
            transferId: string | null;
            pictureUrl: string | null;
        }
    };
    receiverWallet?: Wallet & {
        user: {
            id: string;
            name: string;
            transferId: string | null;
            pictureUrl: string | null;
        }
    };
}

export interface WithDrawal {
    id: string;
    userId: string | null;
    amount: string;
    bankName: string;
    accountNumber: string;
    isPaid: number;
    createdAt: string;
    updatedAt: string;
    oldBalance: string | null;
    newBalance: string | null;
    gkwthPrice: number | null;
    paystackRef: string | null;
    userType: 'customer' | 'admin' | string;
    userEmail: string | null;
    requestedAt: string | null;
    reference: string | null;
}

export interface EarningTransaction {
    id: number;
    amount: number;
    type: string;
    reference: string;
    walletId: number;
    narration: string;
    createdAt: string;
    updatedAt: string;
}

export interface WithdrawalRequest {
    id: string;
    amountRequested: number;
    amountToTransfer: number;
    walletId: string | null;
    oldBalance: string;
    newBalance: string;
    userType: 'customer' | 'sponsor' | 'influencer' | 'patron' | null;
    bankName: string;
    bankCode: string | null;
    accountNumber: string;
    gkwthAmount: number | null;
    gkwthValue: number | null;
    userEmail: string;
    status: 'pending' | 'being_processed' | 'processed' | 'failed';
    reference: string | null;
    createdAt: string;
    updatedAt: string;
}

export type WithdrawalRequestStatus = 'pending' | 'being_processed' | 'processed' | 'failed';

export type LoanStatus = 'pending' | 'granted' | 'rejected' | 'cancelled';

export interface Loan {
    id: string;
    userId: string;
    walletId: string | null;
    status: LoanStatus;
    cancellationReason: string | null;
    quantityRequested: number;
    quantityGranted: number;
    quantityRepaid: number;
    acceptedAt: string | null;
    rejectedAt: string | null;
    resolvedAt: string | null;
    createdAt: string;
    updatedAt: string;
    gkwthPrice: number | null;
    isPaid: boolean;
    wallet?: {
        type: Wallet['type'];
    };
}

export interface UpdateProfileRequest {
    name?: string;
    phone?: string;
    next_of_kin_name?: string;
    next_of_kin_phone?: string;
}

export interface UpdateBankRequest {
    bank: string;
    bankUUID: string;
    accountNumber: string;
    currentPassword: string;
}
export interface Prize {
    id: string;
    name: string;
    url: string | null;
    type: 'awards' | string;
    position: number;
    location: string | null;
    createdAt?: string;
}

export interface UserAwards {
    rank: number;
    user: User;
    prizes: Prize[];
}

export interface PatronGroup {
    id: string;
    name: string;
    refNo: string;
    userId: string;
    createdAt: string;
    updatedAt: string;
    balance: number;
    type: string;
    planId: string | null;
    plan: string;
    planName?: string;
    isFunded?: boolean;
    minRequirement?: number;
    /** the organization's first credit and how much of it the leader has credited out (admin may only use first-funding money) */
    firstFunding?: { amount: number; distributed: number } | null;
    owner?: {
        id: string;
        name: string;
        email: string;
        phone: string;
    };
    _count?: {
        users: number;
    };
}

export interface PatronGroupTransaction {
    id: string;
    patronGroupId: string;
    userId: string | null;
    type: 'credit' | 'debit';
    amount: number;
    description: string | null;
    reference: string | null;
    status: 'pending' | 'success' | 'failed';
    walletId: string | null;
    charge: number;
    createdAt: string;
    user?: {
        id: string;
        name: string;
    };
}

export interface PagaVirtualAccountDetails {
    account_number: string;
    bank_name: string;
    account_name: string;
    expiry_date: string;
    virtual_account?: string;
    amount?: number;
    reference?: string;
    expires_at?: string | null;
    expiry_date_full?: string;
}

export interface PatronDashboardResponse {
    patronGroup: PatronGroup | null;
    members: (User & { _count: { patronees: number } })[];
    coPatrons: User[];
    transactions: PatronGroupTransaction[];
    meta: {
        totalMembers: number;
        totalPatrons: number;
        totalBeneficiaries: number;
        walletBalance: number;
        members: {
            total: number;
            page: number;
            totalPages: number;
        };
        /** this patron's beneficiaries, counted like the Beneficiaries page */
        beneficiaries?: {
            total: number;
        };
        transactions: {
            total: number;
            page: number;
            totalPages: number;
        };
    };
}
export interface PatronBeneficiary extends User {
    patron?: {
        id: string;
        name: string;
    };
}

export interface PatronBeneficiariesResponse {
    beneficiaries: PatronBeneficiary[];
    meta: {
        total: number;
        page: number;
        totalPages: number;
    };
}
export interface PatronMembersResponse {
    members: (User & { _count: { patronees: number } })[];
    meta: {
        total: number;
        page: number;
        totalPages: number;
    };
}

export interface PatronPlanDetail {
    id: string;
    name: string;
    plan: string;
    minAmount: number;
    maxAmount: number;
    returns: number;
    createdAt: string;
    updatedAt: string;
}

export interface PatronTransaction {
    id: string;
    type: string;
    category: string;
    amount: number;
    description: string;
    status: 'success' | 'pending' | 'failed';
    createdAt: string;
    reference: string | null;
}

export interface PatronTransactionsResponse {
    transactions: PatronTransaction[];
    meta: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

export interface ConvertEarningsResponse {
    convertedAmount: number;
    conversionRate: number;
}

export interface GuardianWardSlotPurchase {
    id: string;
    type: 'limited' | 'unlimited';
    quantityPurchased: number | null;
    quantityLeft: number | null;
    userId: string;
    status: 'pending' | 'success' | 'failed';
    price: number;
    charges: number | null;
    reference: string | null;
    createdAt: string;
    updatedAt: string;
}

export type AuctionStatus = 'scheduled' | 'active' | 'ended' | 'awaiting_payment' | 'completed' | 'cancelled';
export type AuctionVisibility = 'public' | 'followers' | 'private';
export type AuctionBidStatus = 'pending' | 'accepted' | 'rejected' | 'superseded' | 'refunded';

export interface AuctionUserSummary {
    id: string;
    name: string;
    pictureUrl: string | null;
}

export interface AuctionBid {
    id: string;
    auctionListingId: string;
    bidderId: string;
    amount: number;
    status: AuctionBidStatus;
    isBuyItNow: boolean;
    createdAt: string;
    bidder?: AuctionUserSummary;
}

export interface AuctionYourStanding {
    lastBidAmount: number;
    position: number | null;
    totalBidders: number;
    totalBidsPlaced: number;
    isOutbid: boolean;
}

export interface AuctionListing {
    id: string;
    sellerId: string;
    gkwthAmount: number;
    startingBid: number;
    buyItNowPrice: number | null;
    visibility: AuctionVisibility;
    status: AuctionStatus;
    startsAt: string;
    endsAt: string;
    acceptedBidId: string | null;
    settlementType: 'accepted_bid' | 'buy_it_now' | 'cron_auto_accept' | 'ended_early' | null;
    claimDeadlineAt: string | null;
    createdAt: string;
    seller?: AuctionUserSummary;
    bids?: AuctionBid[];
    currentTopBid: number;
    bidCount: number;
    bidderCount: number;
    yourStanding?: AuctionYourStanding | null;
    sellerStats?: { completedAuctions: number; averageRating: number | null; reviewCount: number };
}

export interface AuctionSettings {
    locked: boolean;
    commissionPercent: number;
    cardChargePercent: number;
    minGkwthAmount: number;
    maxPrice: number | null;
}

export interface AuctionClaimResponse {
    reference: string;
    amount: number;
    expiresAt: string;
    bankTransfer: {
        accountName: string | null;
        bankName: string | null;
        accountNumber: string | null;
        amount: number;
    };
    cardPayment: {
        publicKey: string | undefined;
        email: string | undefined;
        phoneNumber: string;
        amount: number;
        chargePercent: number;
    };
}

export interface AuctionTransaction {
    id: string;
    auctionListingId: string;
    winningBidId: string | null;
    sellerId: string;
    buyerId: string;
    gkwthAmount: number;
    grossAmount: number;
    platformFee: number;
    netAmount: number;
    settlementType: 'accepted_bid' | 'buy_it_now' | 'cron_auto_accept' | 'ended_early';
    reference: string;
    createdAt: string;
    auctionListing?: AuctionListing & { seller?: AuctionUserSummary };
}

export interface MyAuctionsResponse {
    active: AuctionListing[];
    past: (AuctionListing & { transactions: AuctionTransaction[] })[];
    stats: {
        activeCount: number;
        totalBidsReceived: number;
        totalEarnedAllTime: number;
    };
}

export type AuctionBidOutcome = 'active' | 'pending' | 'awaiting_payment' | 'won' | 'lost';

export interface MyBidHistoryItem extends AuctionListing {
    yourBid: number;
    outcome: AuctionBidOutcome;
    transaction: AuctionTransaction | null;
}

export interface MyBidHistoryResponse extends PaginatedResult<MyBidHistoryItem> {
    stats: {
        activeBidsCount: number;
        wonCount: number;
        totalSpent: number;
    };
}

export interface ShopCategory {
    id: string;
    name: string;
    displayName: string;
}

export interface ShopProductImage {
    id: string;
    image: string;
    isDefault: boolean;
}

export interface ShopReviewSummary {
    average: number;
    count: number;
}

export interface ShopProduct {
    id: string;
    name: string;
    description: string;
    quantity: number;
    price: number;
    image: string;
    images: ShopProductImage[];
    categoryId: string;
    category?: ShopCategory;
    isReturnable: boolean;
    reviewSummary: ShopReviewSummary;
    // null = sold by Trisonet itself
    seller?: { id: string; name: string; logo: string } | null;
}

export interface ShopProductReview {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    reviewerName: string;
}

export interface ShopReviewableOrderItem {
    orderItemId: string;
    productId: string;
    productName: string;
    productImage: string;
    orderRefNo: string;
    deliveredAt: string;
}

export interface ShopOrderItem {
    id: string;
    productId: string;
    quantity: number;
    price: number;
    product?: {
        id: string;
        name: string;
        image: string;
    };
    isReturnable?: boolean;
    hasActiveReturn?: boolean;
    returnStatus?: 'requested' | 'returned' | null;
    canReturn?: boolean;
    // True only when an admin cancelled (and refunded) this item's part of the order.
    isCancelled?: boolean;
}

export interface ShopShippingDetails {
    fullName: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    paymentMethod?: string;
}

export type ShopOrderPaymentStatus = 'pending' | 'paid' | 'failed';

export interface ShopOrderVirtualAccount {
    bank_name: string;
    account_name: string;
    account_number: string;
    amount: number;
    expires_at: string | null;
}

export type ShopOrderShippingStatus = 'cancelled' | 'pending' | 'shipped' | 'delivered' | null;

export interface ShopOrder {
    id: string;
    refNo: string;
    status: boolean;
    shipping: ShopShippingDetails | null;
    total?: number;
    createdAt: string;
    paymentStatus: ShopOrderPaymentStatus;
    paymentReference?: string;
    virtualAccount?: ShopOrderVirtualAccount;
    shippingStatus: ShopOrderShippingStatus;
    // When the whole order (its last item) was delivered; the return window starts here.
    deliveredAt?: string | null;
    canCancel: boolean;
    canReturn: boolean;
    daysLeftToReturn: number | null;
    returnWindowExpired: boolean;
    items: ShopOrderItem[];
}

export interface CreateShopOrderPayload {
    items: { productId: string; quantity: number }[];
    shipping: {
        fullName: string;
        phone: string;
        address: string;
        city: string;
        state: string;
    };
}

export interface StoreInviteCode {
    code: string;
}

export interface StoreInviteCommissionLog {
    id: string;
    type: string;
    status: 'success' | 'failed' | 'skipped';
    amount: number | null;
    createdAt: string;
}

export interface StoreInviteCommissionSummary {
    total: number;
    logs: StoreInviteCommissionLog[];
}

export type StoreGuestUpgradeStatus = 'pending' | 'completed' | 'expired' | 'cancelled';

export interface StoreGuestUpgradeRequest {
    id: string;
    userId: string;
    status: StoreGuestUpgradeStatus;
    startedAt: string;
    deadlineAt: string;
    completedAt: string | null;
    expiredAt: string | null;
}

export type SellerStoreStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface SellerStoreFields {
    name: string;
    description: string;
    logo: string;
    logoPublicId?: string | null;
    phone: string;
    address: string;
    stateId?: string | null;
}

export interface SellerStore extends SellerStoreFields {
    id: string;
    state: { id: string; name: string } | null;
    status: SellerStoreStatus;
    reviewComment: string | null;
    reviewedAt: string | null;
    approvedAt: string | null;
    // An approved store's edit awaiting review - the fields above stay live until it's approved.
    pendingChanges: Partial<SellerStoreFields> | null;
    pendingChangesStatus: 'pending' | 'rejected' | null;
    canListProducts: boolean;
    createdAt: string;
}

export interface MySellerStore {
    eligible: boolean;
    reason?: string;
    store: SellerStore | null;
}

export interface UploadedFile {
    url: string;
    public_id: string;
}

export type SellerProductStatus = 'pending' | 'approved' | 'rejected';

export type SellerOrderStatus = 'pending' | 'shipped' | 'delivered' | 'cancelled';

export interface SellerOrder {
    id: string;
    refNo: string;
    status: SellerOrderStatus;
    // 'shipped' while pending; null otherwise - only an admin marks an order delivered.
    nextStatus: 'shipped' | null;
    items: { id: string; productId: string; name: string; image: string; quantity: number; price: number }[];
    itemCount: number;
    total: number;
    payout: { gross: number; commissionRate: number; commission: number; net: number; status: string } | null;
    buyer: { name: string; phone: string | null };
    deliveryAddress: string | null;
    // Who is delivering it - required when the seller marks it shipped.
    courier: { name: string; phone: string | null } | null;
    shippedAt: string | null;
    deliveredAt: string | null;
    // Must be delivered within 14 days of payment; null once delivered or cancelled.
    deliverBy: string | null;
    daysLeftToDeliver: number | null;
    isOverdue: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface SellerOrderList extends PaginatedResult<SellerOrder> {
    statusCounts: Record<SellerOrderStatus, number>;
}

export interface SellerProductInput {
    name: string;
    description: string;
    price: number;
    quantity: number;
    categoryId: string;
    isReturnable: boolean;
    // The first image is the product's main image.
    images: { url: string; publicId?: string }[];
}

export interface SellerProduct {
    id: string;
    name: string;
    description: string;
    price: number;
    quantity: number;
    isReturnable: boolean;
    categoryId: string;
    category: ShopCategory | null;
    images: { id: string; url: string; publicId: string | null; isDefault: boolean }[];
    status: SellerProductStatus;
    reviewComment: string | null;
    reviewedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface StateMigrationProgress {
    weekStartsAt: string;
    weekEndsAt: string;
    // null for accounts without a state
    state: { id: string; name: string; country: string } | null;
    // no state yet, and the user's country has states to pick from
    canSelectState?: boolean;
    weeklyTarget?: number;
    registeredCount?: number;
    remaining?: number;
    targetReached?: boolean;
    leaderName?: string | null;
    isLeader?: boolean;
    leaderCommission?: number | null;
    // level-2 partners only (null otherwise): what they still need to earn daily
    dailyEarning?: DailyEarningProgress | null;
}

export interface DailyEarningProgress {
    // activated adults they brought since the referral system start; the one that migrated them counts
    referralTarget: number;
    referralCount: number;
    referralsLeft: number;
    hasReferralTarget: boolean;
    hasState: boolean;
    // their state hit last week's target (daily earning is paid all of this week)
    stateTargetMet: boolean;
    verified: boolean;
    eligible: boolean;
}
