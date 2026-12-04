/**
 * Bounds of the numeric scales (docs/data-model.md, sections 3, 6 and 7).
 * They match the CHECK constraints in the database.
 */

/** Likelihood of a finding: 1 to 4 (4×4 matrix aligned with BSI-Standard 200-3). */
export const LIKELIHOOD = { min: 1, max: 4 } as const;

/** Impact of a finding: 1 to 4. */
export const IMPACT = { min: 1, max: 4 } as const;

/** Risk score = likelihood × impact: 1 to 16. Calculated, never typed in. */
export const RISK_SCORE = {
  min: LIKELIHOOD.min * IMPACT.min,
  max: LIKELIHOOD.max * IMPACT.max,
} as const;

/** Maturity level of a control (current and target level): 0 to 5. */
export const MATURITY_LEVEL = { min: 0, max: 5 } as const;
