/**
 * Enum values from docs/data-model.md, section 4 "Enums".
 * Each list matches a PostgreSQL enum type of the same name; the tests in
 * enums.test.ts read the data model and fail if a list drifts from it.
 *
 * Order matters where it has a meaning (for example severity from low to critical).
 */

/** `mission_status` */
export const MISSION_STATUSES = ['planned', 'in_progress', 'closed'] as const;
export type MissionStatus = (typeof MISSION_STATUSES)[number];

/** `audit_type` */
export const AUDIT_TYPES = ['organizational', 'technical', 'physical', 'other'] as const;
export type AuditType = (typeof AUDIT_TYPES)[number];

/** `audit_status` */
export const AUDIT_STATUSES = ['planned', 'in_progress', 'done'] as const;
export type AuditStatus = (typeof AUDIT_STATUSES)[number];

/** `finding_status`. "Open" for the maturity cap rule means `open` or `in_progress`. */
export const FINDING_STATUSES = ['open', 'in_progress', 'resolved'] as const;
export type FindingStatus = (typeof FINDING_STATUSES)[number];

/** `finding_priority` */
export const FINDING_PRIORITIES = ['low', 'medium', 'high'] as const;
export type FindingPriority = (typeof FINDING_PRIORITIES)[number];

/**
 * `severity`, from lowest to highest.
 *
 * The severity BANDS (which risk score gives which severity) are deliberately
 * NOT defined here. They live in one place, the database function
 * `severity_for_risk_score` (docs/data-model.md, section 6), and the API reads
 * them from there. Do not copy them into TypeScript.
 */
export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export type Severity = (typeof SEVERITIES)[number];

/** `mapping_source` */
export const MAPPING_SOURCES = ['suggested', 'manual'] as const;
export type MappingSource = (typeof MAPPING_SOURCES)[number];

/** `mapping_status` */
export const MAPPING_STATUSES = ['pending', 'confirmed', 'rejected'] as const;
export type MappingStatus = (typeof MAPPING_STATUSES)[number];

/** `theme`: the four themes of ISO/IEC 27001:2022 Annex A. */
export const THEMES = ['organizational', 'people', 'physical', 'technological'] as const;
export type Theme = (typeof THEMES)[number];

/** `project_source` */
export const PROJECT_SOURCES = ['finding', 'incident', 'committee', 'other'] as const;
export type ProjectSource = (typeof PROJECT_SOURCES)[number];

/** `project_status` */
export const PROJECT_STATUSES = ['planned', 'in_progress', 'on_hold', 'done', 'cancelled'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** `task_status` */
export const TASK_STATUSES = ['todo', 'in_progress', 'done', 'cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** `ui_language` */
export const UI_LANGUAGES = ['en', 'de'] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];
