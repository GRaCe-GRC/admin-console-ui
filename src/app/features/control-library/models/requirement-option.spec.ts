import { DashboardAuthority, DashboardRequirement } from '../../../core/dashboard/dashboard';
import { requirementOptions } from './requirement-option';

describe('requirementOptions', () => {
  const requirement = (provisionRef: string, children: DashboardRequirement[] = []): DashboardRequirement => ({
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id: provisionRef,
    provisionRef,
    heading: null,
    text: null,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedControls: [],
    children,
  });
  const file = {
    id: 'f-1',
    title: 'DORA (EUR-Lex)',
    sourceUrl: null,
    versionLabel: null,
    publicationDate: null,
    ingestionStatus: 'AWAITING_CONTENT' as const,
    contentType: null,
    sizeBytes: null,
    originalFileName: null,
    storedAt: null,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 0, total: 0 },
    requirements: [requirement('Art. 5', [requirement('Art. 5(1)', [requirement('Art. 5(1)(a)')]), requirement('Art. 5(2)')]), requirement('Art. 6')],
  };
  const framework = {
    id: 'fw-1',
    name: 'Digital Operational Resilience Act',
    shortName: 'DORA',
    citation: null,
    enabled: true,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 0, total: 0 },
    files: [file],
  };
  const authority: DashboardAuthority = {
    id: 'a-1',
    name: 'European Banking Authority',
    jurisdiction: 'EU',
    enabled: true,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    frameworks: [framework],
  };

  it('lists the lowest-level provisions of every file in tree order with their file, framework and authority', () => {
    const options = requirementOptions([authority]);

    expect(options.map((option) => option.requirement.provisionRef)).toEqual(['Art. 5(1)(a)', 'Art. 5(2)', 'Art. 6']);
    expect(options[0].file).toBe(file);
    expect(options[0].framework).toBe(framework);
    expect(options[0].authority).toBe(authority);
  });

  it('returns nothing without authorities', () => {
    expect(requirementOptions([])).toEqual([]);
  });
});
