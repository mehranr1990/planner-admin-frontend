import type * as T from './types';

/**
 * One interface for both data modes. Live implements only operations present
 * in the approved OpenAPI snapshot; everything else rejects with a
 * `not_connected` ApiFailure and is never simulated. Mock implements the same
 * shapes from deterministic synthetic data and is never used in production.
 */
export interface AdminTransport {
  readonly mode: 'live' | 'mock';

  auth: {
    signIn(email: string, password: string): Promise<T.SignInResult>;
    signOut(): Promise<void>;
    session(r?: T.ReadOptions): Promise<T.AdminSession>;
    enableTwoFactor(password: string): Promise<T.EnrollmentResult>;
    verifyTotp(code: string): Promise<void>;
    verifyBackupCode(code: string): Promise<void>;
    listSessions(): Promise<T.OwnSession[]>;
    revokeSession(token: string): Promise<void>;
    revokeSessions(): Promise<void>;
    revokeOtherSessions(): Promise<void>;
  };

  dashboard: {
    get(q: T.DashboardQuery, r?: T.ReadOptions): Promise<T.Dashboard>;
    exportCsv(q: T.DashboardQuery): Promise<string>;
  };

  users: {
    list(q: T.UserListQuery, r?: T.ReadOptions): Promise<T.UserPage>;
    get(id: string, r?: T.ReadOptions): Promise<T.AdminUser>;
    update(id: string, b: T.UserUpdateBody, o?: T.MutationOptions): Promise<T.AdminUser>;
    suspend(id: string, b: T.UserSuspendBody, o?: T.MutationOptions): Promise<T.AdminUser>;
    reactivate(id: string, b: T.UserReasonBody, o?: T.MutationOptions): Promise<T.AdminUser>;
    revokeSessions(id: string, b: T.UserReasonBody, o?: T.MutationOptions): Promise<T.AdminUser>;
    recovery(id: string, b: T.UserReasonBody, o?: T.MutationOptions): Promise<T.AdminUser>;
    verifyEmail(id: string, b: T.UserVerifyEmailBody, o?: T.MutationOptions): Promise<T.AdminUser>;
    resendVerification(id: string, b: T.ResendVerificationBody, o: T.MutationOptions): Promise<T.QueuedVerification>;
    memberships(id: string, q: T.MembershipListQuery, r?: T.ReadOptions): Promise<T.MembershipPage>;
    bulkPreview(b: T.BulkPreviewBody, o?: T.MutationOptions): Promise<T.BulkPreview>;
    bulkExecute(b: T.BulkExecuteBody, o?: T.MutationOptions): Promise<T.BulkExecute>;
  };

  workspaces: {
    /** PERSONAL returns the owner-approved Personal policy (read-only); it is never a creatable type. */
    retentionPolicies(context: 'TEAM' | 'COMPANY' | 'PERSONAL', r?: T.ReadOptions): Promise<T.RetentionCatalog>;
    list(q: T.WorkspaceListQuery, r?: T.ReadOptions): Promise<T.WorkspacePage>;
    get(id: string, r?: T.ReadOptions): Promise<T.AdminWorkspace>;
    create(b: T.WorkspaceCreateBody, o?: T.MutationOptions): Promise<T.AdminWorkspace>;
    update(id: string, b: T.WorkspaceUpdateBody, o?: T.MutationOptions): Promise<T.WorkspaceUpdateResult>;
    suspend(id: string, b: T.WorkspaceSuspendBody, o?: T.MutationOptions): Promise<T.AdminWorkspace>;
    reactivate(id: string, b: T.WorkspaceReasonBody, o?: T.MutationOptions): Promise<T.AdminWorkspace>;
    ownerTransfer(id: string, b: T.OwnerTransferBody, o?: T.MutationOptions): Promise<T.ScopeMutationResult>;
    memberships(id: string, q: T.MembershipListQuery, r?: T.ReadOptions): Promise<T.MembershipPage>;
    addMembership(id: string, b: T.MembershipAddBody, o?: T.MutationOptions): Promise<T.ScopeMutationResult>;
    removeMembership(id: string, b: T.MembershipRemoveBody, o?: T.MutationOptions): Promise<T.ScopeMutationResult>;
    changeRole(id: string, b: T.MembershipRoleBody, o?: T.MutationOptions): Promise<T.ScopeMutationResult>;
    invitations(id: string, q: T.InvitationListQuery, r?: T.ReadOptions): Promise<T.InvitationPage>;
    cancelInvitation(id: string, b: T.InvitationActionBody, o?: T.MutationOptions): Promise<T.ScopeMutationResult>;
    resendInvitation(id: string, b: T.InvitationActionBody, o?: T.MutationOptions): Promise<T.ScopeMutationResult>;
  };

  /** Support category and moderation reason catalogs. No DELETE exists: retire with enabled/archived. */
  catalogs: {
    supportQueues(r?: T.ReadOptions): Promise<T.SupportQueueList>;
    supportCategories(q: T.SupportCategoryQuery, r?: T.ReadOptions): Promise<T.SupportCategoryPage>;
    createSupportCategory(b: T.SupportCategoryCreateBody, o: T.MutationOptions): Promise<T.SupportCategory>;
    updateSupportCategory(id: string, b: T.SupportCategoryPatchBody, o: T.MutationOptions): Promise<T.SupportCategory>;
    moderationReasons(q: T.ModerationReasonQuery, r?: T.ReadOptions): Promise<T.ModerationReasonPage>;
    createModerationReason(b: T.ModerationReasonCreateBody, o: T.MutationOptions): Promise<T.ModerationReason>;
    updateModerationReason(id: string, b: T.ModerationReasonPatchBody, o: T.MutationOptions): Promise<T.ModerationReason>;
  };

  /**
   * Preserved prototype-only development workflows. Published F2–F7 Live
   * screens use generated contracts/request.ts. Live rejects these legacy
   * keys; they can never act as a fallback for failed real requests.
   */
  provisional: ProvisionalApi;
}

/** Fixture reads and simulated mutations, keyed by page/operation id. */
export interface ProvisionalApi {
  read<R>(key: string, params?: Record<string, unknown>, r?: import("./types").ReadOptions): Promise<R>;
  mutate(operation: string, target: string, input?: Record<string, unknown>): Promise<ProvisionalOutcome>;
}

export interface ProvisionalOutcome {
  /** Server-like outcome; mock decides per operation. */
  status: 'confirmed' | 'queued' | 'pending_approval' | 'scheduled';
  reference: string;
}
