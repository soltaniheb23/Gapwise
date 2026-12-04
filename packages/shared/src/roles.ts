/**
 * Membership roles (charter, section 5; data model enum `membership_role`).
 * A user has exactly one role per organisation.
 */
export const ROLES = ['admin', 'auditor', 'viewer'] as const;
export type Role = (typeof ROLES)[number];
