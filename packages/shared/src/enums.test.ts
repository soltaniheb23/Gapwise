import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  AUDIT_STATUSES,
  AUDIT_TYPES,
  FINDING_PRIORITIES,
  FINDING_STATUSES,
  MAPPING_SOURCES,
  MAPPING_STATUSES,
  MISSION_STATUSES,
  PROJECT_SOURCES,
  PROJECT_STATUSES,
  ROLES,
  SEVERITIES,
  TASK_STATUSES,
  THEMES,
  UI_LANGUAGES,
} from './index.js';

const dataModelPath = fileURLToPath(new URL('../../../docs/data-model.md', import.meta.url));
const dataModel = readFileSync(dataModelPath, 'utf8');

/** Reads the "Enums" table of docs/data-model.md section 4 into { enum type: values }. */
function readEnumTable(markdown: string): Map<string, string[]> {
  const section = /## 4\. Enums\n([\s\S]*?)\n## 5\./.exec(markdown)?.[1];
  if (section === undefined) {
    throw new Error('Section "## 4. Enums" not found in docs/data-model.md');
  }
  const enums = new Map<string, string[]>();
  for (const line of section.split('\n')) {
    const match = /^\| `([a-z_]+)` \| ([^|]+) \|/.exec(line);
    if (match?.[1] === undefined || match[2] === undefined) continue;
    const values = [...match[2].matchAll(/`([a-z_]+)`/g)].map((m) => m[1] ?? '');
    enums.set(match[1], values);
  }
  return enums;
}

const documented = readEnumTable(dataModel);

const exported: Record<string, readonly string[]> = {
  membership_role: ROLES,
  mission_status: MISSION_STATUSES,
  audit_type: AUDIT_TYPES,
  audit_status: AUDIT_STATUSES,
  finding_status: FINDING_STATUSES,
  finding_priority: FINDING_PRIORITIES,
  severity: SEVERITIES,
  mapping_source: MAPPING_SOURCES,
  mapping_status: MAPPING_STATUSES,
  theme: THEMES,
  project_source: PROJECT_SOURCES,
  project_status: PROJECT_STATUSES,
  task_status: TASK_STATUSES,
  ui_language: UI_LANGUAGES,
};

describe('enum values match docs/data-model.md section 4', () => {
  it('finds all 14 enum types in the data model', () => {
    expect([...documented.keys()].sort()).toEqual(Object.keys(exported).sort());
  });

  it.each(Object.entries(exported))('%s has the documented values in order', (name, values) => {
    expect(values).toEqual(documented.get(name));
  });

  it('has no duplicate values in any list', () => {
    for (const values of Object.values(exported)) {
      expect(new Set(values).size).toBe(values.length);
    }
  });
});

describe('roles', () => {
  it('are admin, auditor and viewer (charter, section 5)', () => {
    expect(ROLES).toEqual(['admin', 'auditor', 'viewer']);
  });
});
