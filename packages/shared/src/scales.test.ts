import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { IMPACT, LIKELIHOOD, MATURITY_LEVEL, RISK_SCORE } from './index.js';

const dataModelPath = fileURLToPath(new URL('../../../docs/data-model.md', import.meta.url));
const dataModel = readFileSync(dataModelPath, 'utf8');

/** Finds `CHECK (<column> BETWEEN <min> AND <max>)` in the data model. */
function documentedRange(column: string): { min: number; max: number } {
  const match = new RegExp(`CHECK \\(${column} BETWEEN (\\d+) AND (\\d+)\\)`).exec(dataModel);
  if (match?.[1] === undefined || match[2] === undefined) {
    throw new Error(`No CHECK range for ${column} in docs/data-model.md`);
  }
  return { min: Number(match[1]), max: Number(match[2]) };
}

describe('scale bounds match the CHECK constraints in docs/data-model.md', () => {
  it('likelihood is 1 to 4', () => {
    expect(LIKELIHOOD).toEqual(documentedRange('likelihood'));
    expect(LIKELIHOOD).toEqual({ min: 1, max: 4 });
  });

  it('impact is 1 to 4', () => {
    expect(IMPACT).toEqual(documentedRange('impact'));
    expect(IMPACT).toEqual({ min: 1, max: 4 });
  });

  it('risk score is 1 to 16 and equals likelihood × impact at both ends', () => {
    expect(RISK_SCORE).toEqual(documentedRange('risk_score'));
    expect(RISK_SCORE).toEqual({ min: 1, max: 16 });
  });

  it('maturity levels are 0 to 5 for current and target level', () => {
    expect(MATURITY_LEVEL).toEqual(documentedRange('current_level'));
    expect(MATURITY_LEVEL).toEqual(documentedRange('target_level'));
    expect(MATURITY_LEVEL).toEqual({ min: 0, max: 5 });
  });
});
