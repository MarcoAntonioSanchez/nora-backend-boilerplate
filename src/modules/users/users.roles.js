/**
 * Roles available to individual user accounts.
 *
 * To add a project role, include it here and update the ck_users_role
 * constraint with a new migration.
 */
export const ADMIN_ROLE = 'admin';

export const DEFAULT_ROLE = 'user';

export const USER_ROLES = Object.freeze([ADMIN_ROLE, DEFAULT_ROLE]);
