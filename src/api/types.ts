import type { operations } from './schema';

type Json<Op extends keyof operations> = operations[Op] extends {
  responses: { 200: { content: { 'application/json': infer R } } };
}
  ? R
  : never;
type Body<Op extends keyof operations> = operations[Op] extends {
  requestBody?: { content: { 'application/json': infer B } };
}
  ? B
  : never;
type Query<Op extends keyof operations> = operations[Op] extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;

/* ---- P0 session ---- */
export type AdminSession = Json<'platformAdminSession'>;

/* ---- P1 dashboard ---- */
export type DashboardQuery = Query<'platformAdminManagement_get_dashboard'>;
export type Dashboard = Json<'platformAdminManagement_get_dashboard'>;

/* ---- P1 users ---- */
export type UserListQuery = Query<'platformAdminManagement_get_users'>;
export type UserPage = Json<'platformAdminManagement_get_users'>;
export type SystemEmailPage = Json<'platformAdminManagement_get_system_emails'>;
export type SystemEmail = SystemEmailPage['items'][number];
export type SystemEmailQuery = Query<'platformAdminManagement_get_system_emails'>;
export type SystemEmailRetry = Body<'platformAdminManagement_post_system_emails__id_retry'>;
export type AdminUser = UserPage['items'][number];
export type UserUpdateBody = Body<'platformAdminManagement_patch_users__id'>;
export type UserSuspendBody = Body<'platformAdminManagement_post_users__id_suspend'>;
export type UserReasonBody = Body<'platformAdminManagement_post_users__id_reactivate'>;
export type UserVerifyEmailBody = Body<'platformAdminManagement_post_users__id_verify_email'>;
export type ResendVerificationBody = Body<'platformAdminManagement_post_users__id_resend_verification'>;
export type QueuedVerification = Json<'platformAdminManagement_post_users__id_resend_verification'>;
export type RetentionCatalog = Json<'platformAdminManagement_get_workspaces_retention_policies'>;
export type BulkPreviewBody = Body<'platformAdminManagement_post_users_bulk_preview'>;
export type BulkPreview = Json<'platformAdminManagement_post_users_bulk_preview'>;
export type BulkExecuteBody = Body<'platformAdminManagement_post_users_bulk_execute'>;
export type BulkExecute = Json<'platformAdminManagement_post_users_bulk_execute'>;

/* ---- P1 workspaces ---- */
export type WorkspaceListQuery = Query<'platformAdminManagement_get_workspaces'>;
export type WorkspacePage = Json<'platformAdminManagement_get_workspaces'>;
export type AdminWorkspace = WorkspacePage['items'][number];
export type WorkspaceCreateBody = Body<'platformAdminManagement_post_workspaces'>;
export type WorkspaceUpdateBody = Body<'platformAdminManagement_patch_workspaces__id'>;
export type WorkspaceUpdateResult = Json<'platformAdminManagement_patch_workspaces__id'>;
export type WorkspaceSuspendBody = Body<'platformAdminManagement_post_workspaces__id_suspend'>;
export type WorkspaceReasonBody = Body<'platformAdminManagement_post_workspaces__id_reactivate'>;
export type OwnerTransferBody = Body<'platformAdminManagement_post_workspaces__id_owner_transfers'>;
export type ScopeMutationResult = Json<'platformAdminManagement_post_workspaces__id_owner_transfers'>;

/* ---- P1 memberships & invitations ---- */
export type MembershipListQuery = Query<'platformAdminManagement_get_workspaces__id_memberships'>;
export type MembershipPage = Json<'platformAdminManagement_get_workspaces__id_memberships'>;
export type AdminMembership = MembershipPage['items'][number];
export type MembershipAddBody = Body<'platformAdminManagement_post_workspaces__id_memberships'>;
export type MembershipRemoveBody = Body<'platformAdminManagement_post_workspaces__id_memberships_remove'>;
export type MembershipRoleBody = Body<'platformAdminManagement_patch_workspaces__id_memberships_role'>;
export type InvitationListQuery = Query<'platformAdminManagement_get_workspaces__id_invitations'>;
export type InvitationPage = Json<'platformAdminManagement_get_workspaces__id_invitations'>;
export type AdminInvitation = InvitationPage['items'][number];
export type InvitationActionBody = Body<'platformAdminManagement_post_workspaces__id_invitations_cancel'>;

export type MemberRole = MembershipRoleBody['role'];
export const MEMBER_ROLES: MemberRole[] = ['ADMIN', 'MANAGER', 'LEAD', 'ORG_ADMIN', 'DEPT_MANAGER', 'TEAM_LEAD', 'MEMBER', 'VIEWER'];

/* ---- P0 auth (response bodies are untyped `object` in the contract — gap G-05) ---- */
export interface SignInResult {
  /** Better Auth two-factor redirect flag, when present. */
  twoFactorRedirect: boolean;
}
export interface EnrollmentResult {
  totpURI: string;
  backupCodes: string[];
}
export interface OwnSession {
  /** Opaque token used only to address revoke-session; never stored. */
  token: string;
  id?: string;
  createdAt?: string;
  updatedAt?: string;
  expiresAt?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/** Mutation context: reason/internal note are in the body; the key is a header. */
export interface MutationOptions {
  idempotencyKey?: string;
}

export interface ReadOptions {
  signal?: AbortSignal;
}

/* ---- P4 engagement catalogs (C04/C05) ---- */
export type SupportQueueList = Json<'platformAdminP4_get_support_queues'>;
export type SupportQueue = SupportQueueList['items'][number];
export type SupportCategoryQuery = Query<'platformAdminP4_get_support_categories'>;
export type SupportCategoryPage = Json<'platformAdminP4_get_support_categories'>;
export type SupportCategory = SupportCategoryPage['items'][number];
export type SupportCategoryCreateBody = Body<'platformAdminP4_post_support_categories'>;
export type SupportCategoryPatchBody = Body<'platformAdminP4_patch_support_categories__id'>;
export type ModerationReasonQuery = Query<'platformAdminP4_get_moderation_reasons'>;
export type ModerationReasonPage = Json<'platformAdminP4_get_moderation_reasons'>;
export type ModerationReason = ModerationReasonPage['items'][number];
export type ModerationReasonCreateBody = Body<'platformAdminP4_post_moderation_reasons'>;
export type ModerationReasonPatchBody = Body<'platformAdminP4_patch_moderation_reasons__id'>;
export type ModerationTargetKind = ModerationReason['targetKinds'][number];
