import {
  Dashboard,
  DashboardAuthority,
  DashboardControl,
  DashboardControlGroup,
  DashboardFile,
  DashboardFramework,
  DashboardMappedControl,
  DashboardRequirement,
  ReviewStatus,
} from '../../../core/dashboard/dashboard';
import { blocksApproval, controlLabel, mappingLabel, requirementLabel, reviewQueue } from './review-queue';

describe('reviewQueue', () => {
  const review = (status: ReviewStatus) => ({ status, reviewedBy: null, reviewedAt: null, reviewComment: null });
  const mapped = (mappingId: string, controlId: string, controlRef: string, status: ReviewStatus): DashboardMappedControl => ({
    ...review(status),
    mappingId,
    controlId,
    controlRef,
    title: `Control ${controlRef}`,
    rationale: null,
  });
  const requirement = (id: string, status: ReviewStatus, extra: Partial<DashboardRequirement> = {}): DashboardRequirement => ({
    ...review(status),
    id,
    provisionRef: `Art. ${id}`,
    heading: `Heading ${id}`,
    text: null,
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedControls: [],
    children: [],
    ...extra,
  });
  const control = (id: string, status: ReviewStatus, enhancements: DashboardControl[] = []): DashboardControl => ({
    ...review(status),
    id,
    controlRef: id.toUpperCase(),
    title: `Control ${id}`,
    statement: null,
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedRequirements: [],
    enhancements,
  });
  const file = (id: string, requirements: DashboardRequirement[]): DashboardFile => ({
    id,
    title: `File ${id}`,
    sourceUrl: null,
    versionLabel: null,
    publicationDate: null,
    ingestionStatus: 'INGESTED',
    contentType: null,
    sizeBytes: null,
    originalFileName: null,
    storedAt: null,
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 0, total: 0 },
    requirements,
  });
  const framework = (id: string, files: DashboardFile[]): DashboardFramework => ({
    id,
    name: `Framework ${id}`,
    shortName: null,
    citation: null,
    enabled: true,
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 0, total: 0 },
    files,
  });
  const authority: DashboardAuthority = {
    id: 'a-1',
    name: 'European Banking Authority',
    jurisdiction: 'EU',
    enabled: true,
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'admin-console',
    frameworks: [],
  };
  const group = (id: string, controls: DashboardControl[], children: DashboardControlGroup[] = []): DashboardControlGroup => ({
    id,
    groupRef: id.toUpperCase(),
    title: `Group ${id}`,
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'admin-console',
    controls,
    children,
  });

  const ac2 = control('ac-2', 'APPROVED');
  const ac61 = control('ac-6-1', 'PENDING');
  const ac6 = control('ac-6', 'REJECTED', [ac61]);
  const ia2 = control('ia-2', 'PENDING');
  const pm1 = control('pm-1', 'PENDING');
  const child = requirement('5.1', 'PENDING', { mappedControls: [mapped('m-1', 'ac-2', 'AC-2', 'PENDING'), mapped('m-2', 'ac-6', 'AC-6', 'APPROVED')] });
  const parent = requirement('5', 'APPROVED', { children: [child, requirement('5.2', 'PENDING')] });
  const decided = requirement('6', 'REJECTED', { mappedControls: [mapped('m-3', 'ia-2', 'IA-2', 'PENDING')] });
  const lex = file('f-1', [parent, decided]);
  const quiet = file('f-2', [requirement('9', 'APPROVED')]);
  const dora = framework('fw-1', [lex, quiet]);
  const mica = framework('fw-2', [file('f-3', [requirement('1', 'APPROVED')])]);
  const ia = group('ia', [ia2]);
  const ac = group('ac', [ac2, ac6], [ia]);
  const dashboard: Dashboard = {
    authorities: [{ ...authority, frameworks: [dora, mica] }],
    controlGroups: [ac, group('sc', [control('sc-1', 'APPROVED')])],
    ungroupedControls: [pm1],
  };

  it('is empty without a dashboard', () => {
    expect(reviewQueue(null)).toEqual({ requirements: [], requirementCount: 0, controls: [], controlCount: 0, mappings: [] });
  });

  it('lists pending requirements at every level, grouped by framework and file, in tree order', () => {
    const queue = reviewQueue(dashboard);

    expect(queue.requirementCount).toBe(2);
    expect(queue.requirements.map((entry) => [entry.authority.id, entry.framework.id, entry.files.map((pending) => pending.file.id)])).toEqual([
      ['a-1', 'fw-1', ['f-1']],
    ]);
    expect(queue.requirements[0].files[0].requirements.map((pending) => pending.id)).toEqual(['5.1', '5.2']);
  });

  it('lists pending controls and enhancements by group, nested groups after their parent, ungrouped last', () => {
    const queue = reviewQueue(dashboard);

    expect(queue.controlCount).toBe(3);
    expect(queue.controls.map((entry) => [entry.group?.id ?? null, entry.controls.map((pending) => pending.id)])).toEqual([
      ['ac', ['ac-6-1']],
      ['ia', ['ia-2']],
      [null, ['pm-1']],
    ]);
  });

  it('lists pending mappings with their requirement, file, framework and the status of their control', () => {
    const queue = reviewQueue(dashboard);

    expect(
      queue.mappings.map((pending) => [pending.mapping.mappingId, pending.requirement.id, pending.file.id, pending.framework.id, pending.controlStatus]),
    ).toEqual([
      ['m-1', '5.1', 'f-1', 'fw-1', 'APPROVED'],
      ['m-3', '6', 'f-1', 'fw-1', 'PENDING'],
    ]);
  });

  it('treats a mapped control missing from the library as unknown', () => {
    const lone = file('f-9', [requirement('7', 'APPROVED', { mappedControls: [mapped('m-9', 'gone', 'XX-1', 'PENDING')] })]);
    const queue = reviewQueue({ authorities: [{ ...authority, frameworks: [framework('fw-9', [lone])] }], controlGroups: [], ungroupedControls: [] });

    expect(queue.mappings.map((pending) => pending.controlStatus)).toEqual(['UNKNOWN']);
  });

  it('says a mapping cannot be approved until its requirement and control are approved', () => {
    const [m1, m3] = reviewQueue(dashboard).mappings;

    expect(blocksApproval(m1)).toBe(true);
    expect(blocksApproval({ ...m1, requirement: { ...m1.requirement, status: 'APPROVED' } })).toBe(false);
    expect(blocksApproval({ ...m3, requirement: { ...m3.requirement, status: 'APPROVED' } })).toBe(true);
  });

  it('labels items for the review dialog', () => {
    const [m1] = reviewQueue(dashboard).mappings;

    expect(requirementLabel(child)).toBe('Art. 5.1 Heading 5.1');
    expect(requirementLabel({ ...child, heading: null })).toBe('Art. 5.1');
    expect(controlLabel(ac2)).toBe('AC-2 Control ac-2');
    expect(mappingLabel(m1)).toBe('Art. 5.1 ↔ AC-2 Control AC-2');
  });
});
