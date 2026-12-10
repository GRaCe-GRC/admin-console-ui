import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { polyfillDialog } from '../../../../../testing/dialog';
import { chooseFile, fileOf } from '../../../../../testing/file-input';
import {
  Dashboard,
  DashboardAuthority,
  DashboardControl,
  DashboardFile,
  DashboardFramework,
  DashboardMappedControl,
  DashboardRequirement,
} from '../../../../core/dashboard/dashboard';
import { DashboardApi } from '../../../../core/dashboard/dashboard-api';
import { Notifications } from '../../../../core/notifications/notifications';
import { FileApi } from '../../data-access/file-api';
import { MappingApi } from '../../data-access/mapping-api';
import { RequirementApi } from '../../data-access/requirement-api';
import { ReviewApi } from '../../data-access/review-api';
import { ReviewRequest } from '../../../../shared/review/review-status';
import { UpdateFileRequest } from '../../models/file';
import { CreateMappingRequest, UpdateMappingRequest } from '../../models/mapping';
import { CreateRequirementRequest, UpdateRequirementRequest } from '../../models/requirement';
import { FilePage } from './file-page';

describe('FilePage', () => {
  const mapping: DashboardMappedControl = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    mappingId: '9d8c7b6a-0000-4000-8000-000000000001',
    controlId: '2b3c4d5e-0000-4000-8000-000000000001',
    controlRef: 'AC-2',
    title: 'Account Management',
    rationale: null,
  };

  function requirement(provisionRef: string, extra: Partial<DashboardRequirement> = {}): DashboardRequirement {
    return {
      id: `id-${provisionRef}`,
      provisionRef,
      heading: `Heading ${provisionRef}`,
      text: null,
      createdAt: '2026-10-04T09:00:00Z',
      createdBy: 'admin-console',
      status: 'APPROVED',
      reviewedBy: null,
      reviewedAt: null,
      reviewComment: null,
      mappedControls: [],
      children: [],
      ...extra,
    };
  }

  const art51 = requirement('Art. 5(1)', { mappedControls: [mapping] });
  const art52 = requirement('Art. 5(2)');
  const art5 = requirement('Art. 5', { children: [art51, art52] });
  const art6 = requirement('Art. 6', { mappedControls: [mapping] });
  const lex: DashboardFile = {
    id: '5e4d3c2b-0000-4000-8000-000000000001',
    title: 'DORA (EUR-Lex)',
    sourceUrl: 'https://eur-lex.europa.eu/eli/reg/2022/2554/oj',
    versionLabel: 'OJ L 333',
    publicationDate: '2022-12-27',
    ingestionStatus: 'AWAITING_CONTENT',
    contentType: null,
    sizeBytes: null,
    originalFileName: null,
    storedAt: null,
    createdAt: '2026-10-03T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 2, total: 3 },
    requirements: [art5, art6],
  };
  const dora: DashboardFramework = {
    id: '7a6b5c4d-0000-4000-8000-000000000001',
    name: 'Digital Operational Resilience Act',
    shortName: 'DORA',
    citation: null,
    enabled: true,
    createdAt: '2026-10-02T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 2, total: 3 },
    files: [lex],
  };
  const eba: DashboardAuthority = {
    id: '3f2c1a9e-7d4b-4e8a-9c1f-2b6d5e8a7c40',
    name: 'European Banking Authority',
    jurisdiction: 'EU',
    enabled: true,
    createdAt: '2026-10-01T10:15:30Z',
    createdBy: 'admin-console',
    frameworks: [{ ...dora, id: '1b2c3d4e-0000-4000-8000-000000000009', name: 'MiCA', files: [] }, dora],
  };

  function control(controlRef: string, id: string, title: string): DashboardControl {
    return { status: 'APPROVED', reviewedBy: null, reviewedAt: null, reviewComment: null, id, controlRef, title, statement: null, createdAt: '2026-10-05T09:00:00Z', createdBy: 'admin-console', mappedRequirements: [], enhancements: [] };
  }
  const ac2 = control('AC-2', mapping.controlId, 'Account Management');
  const ac3 = control('AC-3', '3c4d5e6f-0000-4000-8000-000000000002', 'Access Enforcement');

  function dashboardOf(file: DashboardFile): Observable<Dashboard> {
    return of({
      authorities: [{ ...eba, frameworks: [eba.frameworks[0], { ...dora, files: [file] }] }],
      controlGroups: [{ id: 'g-ac', groupRef: 'AC', title: 'Access Control', createdAt: '2026-10-05T09:00:00Z', createdBy: 'admin-console', controls: [ac2], children: [] }],
      ungroupedControls: [ac3],
    });
  }

  let get: ReturnType<typeof vi.fn<() => Observable<Dashboard>>>;
  let create: ReturnType<typeof vi.fn<(request: CreateRequirementRequest) => Observable<string | null>>>;
  let update: ReturnType<typeof vi.fn<(id: string, request: UpdateRequirementRequest) => Observable<void>>>;
  let remove: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let show: ReturnType<typeof vi.fn<(text: string) => void>>;
  let createMapping: ReturnType<typeof vi.fn<(request: CreateMappingRequest) => Observable<void>>>;
  let removeMapping: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let updateMapping: ReturnType<typeof vi.fn<(id: string, request: UpdateMappingRequest) => Observable<void>>>;
  let updateFile: ReturnType<typeof vi.fn<(id: string, request: UpdateFileRequest) => Observable<void>>>;
  let uploadFile: ReturnType<typeof vi.fn<(id: string, file: File) => Observable<number>>>;
  let review: ReturnType<typeof vi.fn<(kind: 'requirement' | 'mapping', id: string, request: ReviewRequest) => Observable<void>>>;
  let fixture: ComponentFixture<FilePage>;
  let page: HTMLElement;

  async function render(id = lex.id): Promise<void> {
    fixture = TestBed.createComponent(FilePage);
    fixture.componentRef.setInput('id', id);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return page.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function refs(): string[] {
    return Array.from(page.querySelectorAll('[role="treeitem"] .tag')).map((tag) => tag.textContent?.trim() ?? '');
  }

  function toggleUnmapped(): void {
    page.querySelector<HTMLButtonElement>('[data-testid="unmapped"]')!.click();
    fixture.detectChanges();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function dialog(testId: string): HTMLDialogElement {
    return page.querySelector<HTMLDialogElement>(`[data-testid="${testId}"]`)!;
  }

  function type(field: string, value: string): void {
    const input = page.querySelector<HTMLInputElement>(`[name="${field}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function openCreate(): Promise<void> {
    page.querySelector<HTMLButtonElement>('[data-testid="add"]')!.click();
    await settle();
  }

  async function submit(provisionRef: string): Promise<void> {
    type('provisionRef', provisionRef);
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();
  }

  async function select(ref: string): Promise<void> {
    page.querySelector<HTMLElement>(`[data-testid="node-${ref}"]`)!.click();
    await settle();
  }

  async function askToDelete(ref: string): Promise<void> {
    page.querySelector<HTMLButtonElement>(`[data-testid="delete-${ref}"]`)!.click();
    await settle();
  }

  async function confirmDelete(): Promise<void> {
    page.querySelector<HTMLButtonElement>('[data-testid="confirm-requirement-delete"]')!.click();
    await settle();
  }

  beforeAll(() => polyfillDialog());

  beforeEach(() => {
    get = vi.fn<() => Observable<Dashboard>>(() => dashboardOf(lex));
    create = vi.fn<(request: CreateRequirementRequest) => Observable<string | null>>(() => of('id-new'));
    update = vi.fn<(id: string, request: UpdateRequirementRequest) => Observable<void>>(() => of(undefined));
    remove = vi.fn<(id: string) => Observable<void>>(() => of(undefined));
    show = vi.fn<(text: string) => void>();
    createMapping = vi.fn<(request: CreateMappingRequest) => Observable<void>>(() => of(undefined));
    removeMapping = vi.fn<(id: string) => Observable<void>>(() => of(undefined));
    updateMapping = vi.fn<(id: string, request: UpdateMappingRequest) => Observable<void>>(() => of(undefined));
    updateFile = vi.fn<(id: string, request: UpdateFileRequest) => Observable<void>>(() => of(undefined));
    uploadFile = vi.fn<(id: string, file: File) => Observable<number>>(() => of(100));
    review = vi.fn<(kind: 'requirement' | 'mapping', id: string, request: ReviewRequest) => Observable<void>>(() => of(undefined));
    TestBed.configureTestingModule({
      imports: [FilePage],
      providers: [
        provideRouter([]),
        { provide: DashboardApi, useValue: { get } },
        { provide: RequirementApi, useValue: { create, update, delete: remove } },
        { provide: MappingApi, useValue: { create: createMapping, update: updateMapping, delete: removeMapping } },
        { provide: FileApi, useValue: { update: updateFile, upload: uploadFile } },
        { provide: ReviewApi, useValue: { review } },
        { provide: Notifications, useValue: { show } },
      ],
    });
  });

  it('shows the breadcrumb through the authority and the framework, and the file title', async () => {
    await render();

    const links = Array.from(page.querySelectorAll<HTMLAnchorElement>('.crumbs a'));
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Regulatory data', '/authorities'],
      ['European Banking Authority', `/authorities/${eba.id}`],
      ['Digital Operational Resilience Act', `/frameworks/${dora.id}`],
    ]);
    expect(text('crumb-current')).toBe('DORA (EUR-Lex)');
    expect(page.querySelector('h1')?.textContent?.trim()).toBe('DORA (EUR-Lex)');
  });

  it('shows the summary: version, publication date, source and coverage as a big bar', async () => {
    await render();

    const items = Array.from(page.querySelectorAll('[data-testid="summary"] > div')).map((item) => [
      item.querySelector('dt')?.textContent?.trim(),
      item.querySelector('dd')?.textContent?.replace(/\s+/g, ' ').trim(),
    ]);
    expect(items).toEqual([
      ['Version', 'OJ L 333'],
      ['Published', '27 Dec 2022'],
      ['Source', 'Open the source'],
      ['Coverage', '67% 2/3'],
    ]);
    const source = page.querySelector<HTMLAnchorElement>('.summary a.source')!;
    expect(source.getAttribute('href')).toBe(lex.sourceUrl);
    expect(source.getAttribute('target')).toBe('_blank');
    expect(source.getAttribute('rel')).toBe('noopener');
    expect(page.querySelector('.summary app-coverage-bar')?.classList).toContain('big');
  });

  it('says what is missing in the summary', async () => {
    get.mockReturnValue(dashboardOf({ ...lex, versionLabel: null, publicationDate: null, sourceUrl: null }));
    await render();

    expect(Array.from(page.querySelectorAll('.summary dd')).map((item) => item.textContent?.trim()).slice(0, 3)).toEqual([
      'None',
      'Unknown',
      'None',
    ]);
  });

  it('shows the requirements as a tree and counts every level', async () => {
    await render();

    expect(text('count')).toBe('4 requirements');
    expect(refs()).toEqual(['Art. 5', 'Art. 5(1)', 'Art. 5(2)', 'Art. 6']);
  });

  it('uses the singular for one requirement', async () => {
    get.mockReturnValue(dashboardOf({ ...lex, requirements: [art6] }));
    await render();

    expect(text('count')).toBe('1 requirement');
  });

  it('highlights the requirement that is selected', async () => {
    await render();

    page.querySelector<HTMLElement>('[data-testid="node-Art. 5(2)"]')!.click();
    fixture.detectChanges();

    expect(page.querySelector('[aria-selected="true"]')?.getAttribute('data-testid')).toBe('node-Art. 5(2)');
  });

  it('shows only the unmapped provisions and their ancestors with Unmapped only', async () => {
    await render();
    const toggle = page.querySelector<HTMLButtonElement>('[data-testid="unmapped"]')!;
    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    toggleUnmapped();

    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(refs()).toEqual(['Art. 5', 'Art. 5(2)']);

    toggleUnmapped();
    expect(refs()).toEqual(['Art. 5', 'Art. 5(1)', 'Art. 5(2)', 'Art. 6']);
  });

  it('says so when every provision has a mapped control', async () => {
    get.mockReturnValue(dashboardOf({ ...lex, requirements: [{ ...art5, children: [art51] }, art6] }));
    await render();

    toggleUnmapped();

    expect(text('all-mapped')).toBe('Every provision in this file has a mapped control.');
    expect(page.querySelector('[role="tree"]')).toBeNull();
  });

  it('shows the empty state when the file has no requirements', async () => {
    get.mockReturnValue(dashboardOf({ ...lex, requirements: [] }));
    await render();

    expect(text('count')).toBe('0 requirements');
    expect(text('empty')).toBe('This file has no requirements yet. Use the + button to add one.');

    toggleUnmapped();
    expect(text('empty')).toBe('This file has no requirements yet. Use the + button to add one.');
  });

  it('shows a friendly message for an unknown file', async () => {
    await render('00000000-0000-4000-8000-000000000000');

    expect(text('not-found')).toContain('File not found');
    expect(page.querySelector('[data-testid="not-found"] a')?.getAttribute('href')).toBe('/authorities');
    expect(text('crumb-current')).toBe('File');
    expect(page.querySelector('[data-testid="crumb-framework"]')).toBeNull();
    expect(page.querySelector('[data-testid="summary"]')).toBeNull();
  });

  it('shows a loading message until the dashboard arrives', async () => {
    get.mockReturnValue(new Subject<Dashboard>());
    await render();

    expect(text('loading')).toBe('Loading the file…');
  });

  it('shows a message when the dashboard cannot be loaded', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();

    expect(text('load-error')).toBe('The file could not be loaded. Try again later.');
    expect(page.querySelector('[data-testid="not-found"]')).toBeNull();
  });

  it('opens the create dialog at the top level when nothing is selected', async () => {
    await render();
    expect(dialog('create-dialog').open).toBe(false);

    await openCreate();

    expect(dialog('create-dialog').open).toBe(true);
    expect(text('placement')).toBe('Added at the top level of the file.');
    expect(document.activeElement).toBe(page.querySelector('#requirement-provision'));
  });

  it('defaults the parent to the selected requirement', async () => {
    await render();
    await select('Art. 5');

    await openCreate();

    expect(page.querySelector<HTMLSelectElement>('#requirement-parent')!.value).toBe(art5.id);
    expect(text('placement')).toBe('Added under Art. 5 Heading Art. 5. Clear Parent to add it at the top level.');
  });

  it('creates the requirement in this file, selects it, expands its parent, confirms and reloads', async () => {
    const added = requirement('Art. 6(1)', { id: 'id-new' });
    await render();
    await select('Art. 6');
    get.mockReturnValue(dashboardOf({ ...lex, requirements: [art5, { ...art6, children: [added] }] }));
    await openCreate();

    await submit('Art. 6(1)');

    expect(create).toHaveBeenCalledWith({ fileId: lex.id, parentRequirementId: art6.id, provisionRef: 'Art. 6(1)', heading: null, text: null });
    expect(dialog('create-dialog').open).toBe(false);
    expect(show).toHaveBeenCalledWith('Requirement created');
    expect(get).toHaveBeenCalledTimes(2);
    expect(text('count')).toBe('5 requirements');
    expect(page.querySelector('[aria-selected="true"]')?.getAttribute('data-testid')).toBe('node-Art. 6(1)');
  });

  it('keeps the selection when the server returns no id', async () => {
    create.mockReturnValue(of(null));
    await render();
    await select('Art. 6');
    await openCreate();

    await submit('Art. 7');

    expect(page.querySelector('[aria-selected="true"]')?.getAttribute('data-testid')).toBe('node-Art. 6');
  });

  it('shows the server message for a duplicate provision', async () => {
    const detail = "Provision 'Art. 6' already exists in file";
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
    await render();
    await openCreate();

    await submit('Art. 6');

    expect(dialog('create-dialog').open).toBe(true);
    expect(text('create-error')).toBe(detail);
    expect(show).not.toHaveBeenCalled();
  });

  it('falls back to default messages for create errors without detail', async () => {
    await render();
    const cases: [number, string][] = [
      [409, 'This file already has this provision.'],
      [400, 'The parent must be a requirement of this file.'],
      [404, 'This file or the parent requirement no longer exists.'],
      [502, 'The requirement could not be created. Try again later.'],
    ];
    for (const [status, message] of cases) {
      create.mockReturnValue(throwError(() => new HttpErrorResponse({ status, error: {} })));
      await openCreate();
      await submit('Art. 7');
      expect(text('create-error')).toBe(message);
    }
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('shows the server message for a parent in another file', async () => {
    const detail = 'The parent requirement belongs to another file';
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { detail } })));
    await render();
    await openCreate();

    await submit('Art. 7');

    expect(text('create-error')).toBe(detail);
  });

  it('shows the field errors the server returns', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { provisionRef: 'must not be blank' } } })));
    await render();
    await openCreate();

    await submit('Art. 7');

    expect(text('provisionRef-error')).toBe('must not be blank');
    expect(text('create-error')).toBe('Check the highlighted fields.');
  });

  it('closes the create dialog on cancel and clears earlier errors when reopened', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();
    await openCreate();
    await submit('Art. 7');

    page.querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
    await settle();
    expect(dialog('create-dialog').open).toBe(false);

    await openCreate();
    expect(page.querySelector('[data-testid="create-error"]')).toBeNull();
    expect(page.querySelector<HTMLInputElement>('#requirement-provision')!.value).toBe('');
  });

  it('asks for confirmation before deleting a requirement without children', async () => {
    await render();

    await askToDelete('Art. 5(2)');

    expect(dialog('delete-dialog').open).toBe(true);
    expect(text('requirement-delete-text')).toContain('Art. 5(2) Heading Art. 5(2) will be removed from the regulatory database');
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes the requirement, clears the selection, confirms and reloads', async () => {
    await render();
    await select('Art. 5(2)');
    get.mockReturnValue(dashboardOf({ ...lex, requirements: [{ ...art5, children: [art51] }, art6] }));
    await askToDelete('Art. 5(2)');

    await confirmDelete();

    expect(remove).toHaveBeenCalledWith(art52.id);
    expect(dialog('delete-dialog').open).toBe(false);
    expect(show).toHaveBeenCalledWith('Requirement deleted');
    expect(get).toHaveBeenCalledTimes(2);
    expect(text('count')).toBe('3 requirements');
    expect(page.querySelector('[aria-selected="true"]')).toBeNull();
  });

  it('keeps another selected requirement after a delete', async () => {
    await render();
    await select('Art. 5(1)');
    await askToDelete('Art. 5(2)');

    await confirmDelete();

    expect(page.querySelector('[aria-selected="true"]')?.getAttribute('data-testid')).toBe('node-Art. 5(1)');
  });

  it('explains before deleting that a requirement with children cannot be deleted yet', async () => {
    await render();

    await askToDelete('Art. 5');

    expect(text('requirement-delete-blocked')).toBe('It has 2 child requirements. Delete them first, then delete this requirement.');
    expect(page.querySelector('[data-testid="confirm-requirement-delete"]')).toBeNull();
  });

  it('shows the server message and reloads when the server says the requirement has children', async () => {
    const detail = `Requirement ${art52.id} has child requirements. Delete them first.`;
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
    await render();
    get.mockReturnValue(dashboardOf({ ...lex, requirements: [{ ...art5, children: [art51, { ...art52, children: [requirement('Art. 5(2)(a)')] }] }, art6] }));
    await askToDelete('Art. 5(2)');

    await confirmDelete();

    expect(dialog('delete-dialog').open).toBe(true);
    expect(text('requirement-delete-error')).toBe(detail);
    expect(get).toHaveBeenCalledTimes(2);
    expect(text('requirement-delete-blocked')).toBe('It has 1 child requirement. Delete it first, then delete this requirement.');
  });

  it('falls back to default messages for delete errors', async () => {
    await render();
    const cases: [number, string][] = [
      [409, 'This requirement has child requirements or mapped controls. Remove them first.'],
      [400, 'The requirement could not be deleted.'],
      [404, 'This requirement no longer exists. The list has been refreshed.'],
      [502, 'The requirement could not be deleted. Try again later.'],
    ];
    for (const [status, message] of cases) {
      remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status, error: {} })));
      await askToDelete('Art. 5(2)');
      await confirmDelete();
      expect(text('requirement-delete-error')).toBe(message);
    }
    expect(get).toHaveBeenCalledTimes(3);
    expect(show).not.toHaveBeenCalled();
  });

  it('closes the delete dialog on cancel without deleting and clears the error next time', async () => {
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();
    await askToDelete('Art. 5(2)');
    await confirmDelete();

    page.querySelector<HTMLButtonElement>('[data-testid="cancel-requirement-delete"]')!.click();
    await settle();
    expect(dialog('delete-dialog').open).toBe(false);

    await askToDelete('Art. 5(2)');
    expect(page.querySelector('[data-testid="requirement-delete-error"]')).toBeNull();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  async function openMap(): Promise<void> {
    page.querySelector<HTMLButtonElement>('[data-testid="map-open"]')!.click();
    await settle();
  }

  async function pick(ref: string): Promise<void> {
    page.querySelector<HTMLButtonElement>(`[data-testid="pick-${ref}"]`)!.click();
    await settle();
  }

  it('asks to select a requirement before showing mapped controls', async () => {
    await render();

    expect(text('panel-empty')).toBe('Select a requirement to see and map its controls.');
  });

  it('shows the mapped controls of the selected requirement', async () => {
    await render();

    await select('Art. 5(1)');

    expect(text('panel-requirement')).toBe('Art. 5(1) Heading Art. 5(1)');
    expect(text('panel-count')).toBe('1 control');
    expect(page.querySelector('[data-testid="mapping-AC-2"] a')?.getAttribute('href')).toBe(`/controls/${mapping.controlId}`);
  });

  it('opens the picker over every control, with the mapped ones disabled', async () => {
    await render();
    await select('Art. 5(1)');

    await openMap();

    expect(dialog('map-dialog').open).toBe(true);
    expect(text('map-sub')).toBe('Art. 5(1) Heading Art. 5(1)');
    expect(page.querySelector<HTMLButtonElement>('[data-testid="pick-AC-2"]')!.disabled).toBe(true);
    expect(page.querySelector<HTMLButtonElement>('[data-testid="pick-AC-3"]')!.disabled).toBe(false);
    expect(document.activeElement).toBe(page.querySelector('#map-search'));
  });

  it('maps the picked control with its rationale, closes the picker, confirms and reloads', async () => {
    await render();
    await select('Art. 5(2)');
    get.mockReturnValue(
      dashboardOf({
        ...lex,
        requirements: [{ ...art5, children: [art51, { ...art52, mappedControls: [{ ...mapping, mappingId: 'new', controlId: ac3.id, controlRef: 'AC-3' }] }] }, art6],
      }),
    );
    await openMap();
    page.querySelector<HTMLTextAreaElement>('#map-rationale')!.value = 'Enforces the roles';

    await pick('AC-3');

    expect(createMapping).toHaveBeenCalledWith({ requirementId: art52.id, controlId: ac3.id, rationale: 'Enforces the roles' });
    expect(dialog('map-dialog').open).toBe(false);
    expect(show).toHaveBeenCalledWith('Control mapped');
    expect(get).toHaveBeenCalledTimes(2);
    expect(text('panel-count')).toBe('1 control');
  });

  it('shows the server message and reloads for a pair that is already mapped', async () => {
    const detail = 'The requirement is already mapped to the control';
    createMapping.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
    await render();
    await select('Art. 5(2)');
    await openMap();

    await pick('AC-3');

    expect(dialog('map-dialog').open).toBe(true);
    expect(text('map-error')).toBe(detail);
    expect(get).toHaveBeenCalledTimes(2);
    expect(show).not.toHaveBeenCalled();
  });

  it('falls back to default messages for mapping errors', async () => {
    await render();
    await select('Art. 5(2)');
    const cases: [number, string][] = [
      [409, 'This control is already mapped to the requirement.'],
      [404, 'The requirement or the control no longer exists.'],
      [400, 'The control could not be mapped.'],
      [502, 'The control could not be mapped. Try again later.'],
    ];
    for (const [status, message] of cases) {
      createMapping.mockReturnValue(throwError(() => new HttpErrorResponse({ status, error: {} })));
      await openMap();
      await pick('AC-3');
      expect(text('map-error')).toBe(message);
    }
  });

  it('clears an earlier mapping error and closes the picker on Close', async () => {
    createMapping.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();
    await select('Art. 5(2)');
    await openMap();
    await pick('AC-3');

    page.querySelector<HTMLButtonElement>('[data-testid="map-cancel"]')!.click();
    await settle();
    expect(dialog('map-dialog').open).toBe(false);

    await openMap();
    expect(page.querySelector('[data-testid="map-error"]')).toBeNull();
  });

  describe('reviews', () => {
    const pending51 = { ...art51, status: 'PENDING' as const, mappedControls: [{ ...mapping, status: 'PENDING' as const }] };
    const pendingLex = { ...lex, requirements: [{ ...art5, children: [pending51, art52] }, art6] };

    function within(selector: string, testId: string): HTMLButtonElement {
      return page.querySelector<HTMLButtonElement>(`${selector} [data-testid="${testId}"]`)!;
    }

    async function clickButton(button: HTMLButtonElement): Promise<void> {
      button.click();
      await settle();
    }

    async function comment(value: string): Promise<void> {
      const textarea = page.querySelector<HTMLTextAreaElement>('#review-comment')!;
      textarea.value = value;
      textarea.dispatchEvent(new Event('input'));
      await settle();
    }

    async function submitReview(): Promise<void> {
      page.querySelector('[data-testid="review-dialog"] form')!.dispatchEvent(new Event('submit'));
      await settle();
    }

    it('approves a pending requirement from the tree with a comment, then confirms and reloads', async () => {
      get.mockReturnValue(dashboardOf(pendingLex));
      await render();

      await clickButton(within('[data-testid="node-Art. 5(1)"]', 'review-approve'));

      expect(dialog('review-dialog').open).toBe(true);
      expect(page.querySelector('#review-title')?.textContent?.trim()).toBe('Approve requirement');
      expect(text('review-subject')).toBe('Art. 5(1) Heading Art. 5(1)');
      expect(page.querySelector('[data-testid="node-Art. 5(1)"]')?.getAttribute('aria-selected')).toBe('true');

      await comment(' Matches the published text. ');
      await submitReview();

      expect(review).toHaveBeenCalledWith('requirement', 'id-Art. 5(1)', { status: 'APPROVED', comment: 'Matches the published text.' });
      expect(show).toHaveBeenCalledWith('Requirement approved');
      expect(get).toHaveBeenCalledTimes(2);
      expect(dialog('review-dialog').open).toBe(false);
    });

    it('offers no review buttons in the tree for decided requirements', async () => {
      await render();

      expect(page.querySelector('[data-testid="node-Art. 6"] [data-testid="review-actions"]')).toBeNull();
    });

    it('rejects a pending requirement from the panel', async () => {
      get.mockReturnValue(dashboardOf(pendingLex));
      await render();
      await select('Art. 5(1)');

      await clickButton(within('[data-testid="panel-review"]', 'review-reject'));
      await submitReview();

      expect(review).toHaveBeenCalledWith('requirement', 'id-Art. 5(1)', { status: 'REJECTED', comment: null });
      expect(show).toHaveBeenCalledWith('Requirement rejected');
    });

    it('reopens an approved requirement from the panel', async () => {
      await render();
      await select('Art. 6');

      await clickButton(within('[data-testid="panel-review"]', 'review-reopen'));
      expect(page.querySelector('#review-title')?.textContent?.trim()).toBe('Reopen requirement');
      await submitReview();

      expect(review).toHaveBeenCalledWith('requirement', 'id-Art. 6', { status: 'PENDING', comment: null });
      expect(show).toHaveBeenCalledWith('Requirement reopened');
    });

    it('approves a pending mapping from the panel', async () => {
      get.mockReturnValue(dashboardOf(pendingLex));
      await render();
      await select('Art. 5(1)');

      await clickButton(within('[data-testid="mapping-AC-2"]', 'review-approve'));
      expect(page.querySelector('#review-title')?.textContent?.trim()).toBe('Approve mapping');
      expect(text('review-subject')).toBe('Art. 5(1) ↔ AC-2 Account Management');
      await submitReview();

      expect(review).toHaveBeenCalledWith('mapping', mapping.mappingId, { status: 'APPROVED', comment: null });
      expect(show).toHaveBeenCalledWith('Mapping approved');
    });

    it('keeps the dialog open with the server message when the mapping rule blocks an approval', async () => {
      const detail = `Mapping ${mapping.mappingId} needs an approved requirement and control. Approve them first.`;
      review.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
      get.mockReturnValue(dashboardOf(pendingLex));
      await render();
      await select('Art. 5(1)');

      await clickButton(within('[data-testid="mapping-AC-2"]', 'review-approve'));
      await submitReview();

      expect(dialog('review-dialog').open).toBe(true);
      expect(text('review-error')).toBe(detail);
      expect(show).not.toHaveBeenCalled();
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('explains and reloads when the item no longer exists', async () => {
      review.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();
      await select('Art. 6');

      await clickButton(within('[data-testid="panel-review"]', 'review-reopen'));
      await submitReview();

      expect(text('review-error')).toBe('This requirement no longer exists. The page has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('asks to try again later for other failures, and starts clean when opened again', async () => {
      review.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();
      await select('Art. 6');

      await clickButton(within('[data-testid="panel-review"]', 'review-reopen'));
      await comment('Draft');
      await submitReview();
      expect(text('review-error')).toBe('The review could not be saved. Try again later.');
      expect(get).toHaveBeenCalledTimes(1);

      await clickButton(page.querySelector<HTMLButtonElement>('[data-testid="review-cancel"]')!);
      expect(dialog('review-dialog').open).toBe(false);

      await clickButton(within('[data-testid="panel-review"]', 'review-reopen'));
      expect(page.querySelector('[data-testid="review-error"]')).toBeNull();
      expect(page.querySelector<HTMLTextAreaElement>('#review-comment')!.value).toBe('');
    });
  });

  it('removes a mapping, confirms and reloads', async () => {
    await render();
    await select('Art. 5(1)');
    get.mockReturnValue(dashboardOf({ ...lex, requirements: [{ ...art5, children: [{ ...art51, mappedControls: [] }, art52] }, art6] }));

    page.querySelector<HTMLButtonElement>('[data-testid="unmap-AC-2"]')!.click();
    await settle();

    expect(removeMapping).toHaveBeenCalledWith(mapping.mappingId);
    expect(show).toHaveBeenCalledWith('Mapping removed');
    expect(text('no-mappings')).toBe('No controls mapped to this requirement yet.');
  });

  it('explains when the mapping no longer exists and reloads', async () => {
    removeMapping.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await render();
    await select('Art. 5(1)');

    page.querySelector<HTMLButtonElement>('[data-testid="unmap-AC-2"]')!.click();
    await settle();

    expect(text('panel-error')).toBe('This mapping no longer exists. The list has been refreshed.');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('explains other remove failures and clears the message when another requirement is selected', async () => {
    removeMapping.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();
    await select('Art. 5(1)');

    page.querySelector<HTMLButtonElement>('[data-testid="unmap-AC-2"]')!.click();
    await settle();
    expect(text('panel-error')).toBe('The mapping could not be removed. Try again later.');

    await select('Art. 5(1)');
    expect(text('panel-error')).toBe('The mapping could not be removed. Try again later.');

    await select('Art. 6');
    expect(page.querySelector('[data-testid="panel-error"]')).toBeNull();
  });

  it('empties the panel when the selected requirement is deleted', async () => {
    await render();
    await select('Art. 5(2)');
    await askToDelete('Art. 5(2)');

    await confirmDelete();

    expect(text('panel-empty')).toBe('Select a requirement to see and map its controls.');
  });

  describe('editing the file', () => {
    function fileDialog(): HTMLDialogElement {
      return dialog('file-dialog');
    }

    async function openFileEdit(): Promise<void> {
      page.querySelector<HTMLButtonElement>('[data-testid="edit-file"]')!.click();
      await settle();
    }

    function typeInFile(field: string, value: string): void {
      const input = fileDialog().querySelector<HTMLInputElement>(`[name="${field}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }

    async function submitFile(): Promise<void> {
      fileDialog().querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
    }

    function fileError(): string | undefined {
      return fileDialog().querySelector('[data-testid="create-error"]')?.textContent?.trim();
    }

    it('opens the file form prefilled from the page header', async () => {
      await render();
      expect(page.querySelector('[data-testid="edit-file"]')?.getAttribute('aria-label')).toBe('Edit DORA (EUR-Lex)');

      await openFileEdit();

      expect(fileDialog().open).toBe(true);
      expect(fileDialog().querySelector('#file-create-title')?.textContent?.trim()).toBe('Edit file');
      expect(fileDialog().textContent).toContain('A published version of Digital Operational Resilience Act.');
      expect(fileDialog().querySelector<HTMLInputElement>('#file-title')!.value).toBe('DORA (EUR-Lex)');
      expect(fileDialog().querySelector<HTMLInputElement>('#file-publication-date')!.value).toBe('2022-12-27');
      expect(document.activeElement).toBe(fileDialog().querySelector('#file-title'));
    });

    it('saves the file with a cleared source as null, confirms and shows the new summary', async () => {
      await render();
      get.mockReturnValue(dashboardOf({ ...lex, sourceUrl: null, versionLabel: 'OJ L 334' }));
      await openFileEdit();
      typeInFile('versionLabel', 'OJ L 334');
      typeInFile('sourceUrl', '');

      await submitFile();

      expect(updateFile).toHaveBeenCalledWith(lex.id, {
        title: 'DORA (EUR-Lex)',
        versionLabel: 'OJ L 334',
        publicationDate: '2022-12-27',
        sourceUrl: null,
      });
      expect(fileDialog().open).toBe(false);
      expect(show).toHaveBeenCalledWith('File saved');
      expect(page.querySelector('.summary .tag')?.textContent?.trim()).toBe('OJ L 334');
      expect(page.querySelector('.summary .source')).toBeNull();
    });

    it('shows the field errors and a conflict in the form', async () => {
      updateFile.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { title: 'must not be blank' } } })));
      updateFile.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
      await render();
      await openFileEdit();

      await submitFile();
      expect(fileDialog().querySelector('[data-testid="title-error"]')?.textContent?.trim()).toBe('must not be blank');
      expect(fileError()).toBe('Check the highlighted fields.');

      typeInFile('title', 'DORA');
      await submitFile();
      expect(fileError()).toBe('The file could not be saved.');
    });

    it('explains and reloads when the file no longer exists', async () => {
      updateFile.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();
      await openFileEdit();

      await submitFile();

      expect(get).toHaveBeenCalledTimes(2);
      expect(fileError()).toBe('This file no longer exists. The page has been refreshed.');
    });

    it('explains other save failures and closes on cancel', async () => {
      updateFile.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();
      await openFileEdit();

      await submitFile();
      expect(fileError()).toBe('The file could not be saved. Try again later.');

      fileDialog().querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
      await settle();
      expect(fileDialog().open).toBe(false);
    });
  });

  describe('editing a requirement', () => {
    async function openEdit(ref: string): Promise<void> {
      page.querySelector<HTMLButtonElement>(`[data-testid="edit-${ref}"]`)!.click();
      await settle();
    }

    async function submitForm(): Promise<void> {
      page.querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
    }

    it('opens the requirement form prefilled, without the parent', async () => {
      await render();

      await openEdit('Art. 5(1)');

      expect(dialog('create-dialog').open).toBe(true);
      expect(page.querySelector('#requirement-create-title')?.textContent?.trim()).toBe('Edit requirement');
      expect(page.querySelector<HTMLInputElement>('#requirement-provision')!.value).toBe('Art. 5(1)');
      expect(page.querySelector<HTMLInputElement>('#requirement-heading')!.value).toBe('Heading Art. 5(1)');
      expect(dialog('create-dialog').querySelector('select')).toBeNull();
      expect(document.activeElement).toBe(page.querySelector('#requirement-provision'));
    });

    it('saves the provision, heading and text, confirms and reloads', async () => {
      await render();
      get.mockReturnValue(dashboardOf({ ...lex, requirements: [{ ...art5, children: [{ ...art51, heading: null }, art52] }, art6] }));
      await openEdit('Art. 5(1)');
      type('heading', '');
      type('text', 'New text');

      await submitForm();

      expect(update).toHaveBeenCalledWith(art51.id, { provisionRef: 'Art. 5(1)', heading: null, text: 'New text' });
      expect(create).not.toHaveBeenCalled();
      expect(dialog('create-dialog').open).toBe(false);
      expect(show).toHaveBeenCalledWith('Requirement saved');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('shows a duplicate provision and the field errors in the form', async () => {
      const detail = "Provision 'Art. 6' already exists in file";
      update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
      update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { provisionRef: 'must not be blank' } } })));
      await render();
      await openEdit('Art. 5(1)');

      await submitForm();
      expect(text('create-error')).toBe(detail);

      await submitForm();
      expect(text('provisionRef-error')).toBe('must not be blank');
      expect(text('create-error')).toBe('Check the highlighted fields.');
      expect(show).not.toHaveBeenCalled();
    });

    it('explains and reloads when the requirement no longer exists', async () => {
      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: {} })));
      await render();
      await openEdit('Art. 5(1)');

      await submitForm();

      expect(text('create-error')).toBe('This requirement no longer exists. The list has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('explains other save failures', async () => {
      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();
      await openEdit('Art. 5(1)');

      await submitForm();

      expect(text('create-error')).toBe('The requirement could not be saved. Try again later.');
    });

    it('opens an empty New requirement form under the selection after an edit', async () => {
      await render();
      await select('Art. 6');
      await openEdit('Art. 5(1)');
      page.querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
      await settle();

      await openCreate();

      expect(page.querySelector('#requirement-create-title')?.textContent?.trim()).toBe('New requirement');
      expect(page.querySelector<HTMLInputElement>('#requirement-provision')!.value).toBe('');
      expect(page.querySelector<HTMLSelectElement>('#requirement-parent')!.value).toBe(art6.id);
    });
  });

  it('explains before deleting that a requirement with mapped controls cannot be deleted yet', async () => {
    await render();

    await askToDelete('Art. 6');

    expect(text('requirement-delete-mapped')).toBe('It has 1 mapped control. Remove it first, then delete this requirement.');
    expect(page.querySelector('[data-testid="confirm-requirement-delete"]')).toBeNull();
    expect(remove).not.toHaveBeenCalled();
  });

  describe('editing a rationale', () => {
    function rationaleDialog(): HTMLDialogElement {
      return dialog('rationale-dialog');
    }

    async function openRationale(): Promise<void> {
      await select('Art. 5(1)');
      page.querySelector<HTMLButtonElement>('[data-testid="edit-mapping-AC-2"]')!.click();
      await settle();
    }

    function typeRationale(value: string): void {
      const textarea = rationaleDialog().querySelector<HTMLTextAreaElement>('#mapping-rationale')!;
      textarea.value = value;
      textarea.dispatchEvent(new Event('input'));
    }

    async function submitRationale(): Promise<void> {
      rationaleDialog().querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
    }

    function rationaleError(): string | undefined {
      return rationaleDialog().querySelector('[data-testid="rationale-form-error"]')?.textContent?.trim();
    }

    it('opens the rationale dialog for the mapping, prefilled', async () => {
      await render();

      await openRationale();

      expect(rationaleDialog().open).toBe(true);
      expect(text('rationale-sub')).toBe('Why AC-2 Account Management satisfies Art. 5(1) Heading Art. 5(1).');
      expect(rationaleDialog().querySelector<HTMLTextAreaElement>('#mapping-rationale')!.value).toBe('');
      expect(document.activeElement).toBe(rationaleDialog().querySelector('#mapping-rationale'));
    });

    it('saves the rationale, confirms and shows it after the reload', async () => {
      await render();
      get.mockReturnValue(dashboardOf({ ...lex, requirements: [{ ...art5, children: [{ ...art51, mappedControls: [{ ...mapping, rationale: 'Covers it' }] }, art52] }, art6] }));
      await openRationale();
      typeRationale(' Covers it ');

      await submitRationale();

      expect(updateMapping).toHaveBeenCalledWith(mapping.mappingId, { rationale: 'Covers it' });
      expect(rationaleDialog().open).toBe(false);
      expect(show).toHaveBeenCalledWith('Rationale saved');
      expect(page.querySelector('[data-testid="mapping-AC-2"] .r')?.textContent?.trim()).toBe('Covers it');
    });

    it('clears the rationale with an empty field', async () => {
      await render();
      await openRationale();

      await submitRationale();

      expect(updateMapping).toHaveBeenCalledWith(mapping.mappingId, { rationale: null });
    });

    it('shows field errors and other bad requests in the dialog', async () => {
      updateMapping.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { rationale: 'is too long' } } })));
      updateMapping.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 400, error: {} })));
      await render();
      await openRationale();

      await submitRationale();
      expect(rationaleDialog().querySelector('[data-testid="rationale-error"]')?.textContent?.trim()).toBe('is too long');
      expect(rationaleError()).toBe('Check the highlighted fields.');

      await submitRationale();
      expect(rationaleError()).toBe('The rationale could not be saved.');
      expect(show).not.toHaveBeenCalled();
    });

    it('explains and reloads when the mapping no longer exists', async () => {
      updateMapping.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();
      await openRationale();

      await submitRationale();

      expect(rationaleError()).toBe('This mapping no longer exists. The list has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('explains other failures and closes on cancel', async () => {
      updateMapping.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();
      await openRationale();

      await submitRationale();
      expect(rationaleError()).toBe('The rationale could not be saved. Try again later.');

      rationaleDialog().querySelector<HTMLButtonElement>('[data-testid="rationale-cancel"]')!.click();
      await settle();
      expect(rationaleDialog().open).toBe(false);
    });
  });

  describe('original', () => {
    const stored: DashboardFile = {
      ...lex,
      ingestionStatus: 'STORED',
      contentType: 'application/pdf',
      sizeBytes: 1258291,
      originalFileName: 'dora-oj-l-333.pdf',
      storedAt: '2026-12-09T14:05:00Z',
    };

    function uploadDialog(): HTMLDialogElement {
      return dialog('upload-dialog');
    }

    async function openUpload(): Promise<void> {
      page.querySelector<HTMLButtonElement>('[data-testid="upload"]')!.click();
      await settle();
    }

    async function uploadPdf(pdf = fileOf('dora.pdf', 'application/pdf')): Promise<File> {
      chooseFile(uploadDialog().querySelector<HTMLInputElement>('[data-testid="upload-input"]')!, pdf);
      await settle();
      uploadDialog().querySelector<HTMLButtonElement>('[data-testid="upload-submit"]')!.click();
      await settle();
      return pdf;
    }

    function uploadError(): string | undefined {
      return uploadDialog().querySelector('[data-testid="upload-error"]')?.textContent?.trim();
    }

    it('shows a file awaiting its original with an upload button and no download', async () => {
      await render();

      expect(text('status')).toBe('Awaiting content');
      expect(page.querySelector('[data-testid="status"]')?.classList).toContain('warn');
      expect(text('upload')).toBe('Upload PDF');
      expect(text('original-hint')).toBe('Upload the PDF of this file (at most 50 MB).');
      expect(page.querySelector('[data-testid="download"]')).toBeNull();
      expect(page.querySelector('[data-testid="original-size"]')).toBeNull();
    });

    it('shows the stored original: status, name, size, stored date and a download link', async () => {
      get.mockReturnValue(dashboardOf(stored));
      await render();

      expect(text('status')).toBe('Stored');
      expect(page.querySelector('[data-testid="status"]')?.classList).toContain('info');
      expect(text('original-name')).toBe('dora-oj-l-333.pdf');
      expect(text('original-size')).toBe('1.2 MB');
      expect(text('original-stored')).toBe('09 Dec 2026, 14:05 UTC');
      expect(page.querySelector('[data-testid="upload"]')).toBeNull();
      expect(page.querySelector('[data-testid="original-hint"]')).toBeNull();
      const link = page.querySelector<HTMLAnchorElement>('[data-testid="download"]')!;
      expect(link.tagName).toBe('A');
      expect(link.textContent?.trim()).toBe('Download');
      expect(link.getAttribute('href')).toBe(`/api/dashboard/files/${lex.id}/content`);
      expect(link.getAttribute('download')).toBe('dora-oj-l-333.pdf');
    });

    it('shows an ingested original and says when the name and the stored date are missing', async () => {
      get.mockReturnValue(dashboardOf({ ...stored, ingestionStatus: 'INGESTED', originalFileName: null, storedAt: null }));
      await render();

      expect(text('status')).toBe('Ingested');
      expect(page.querySelector('[data-testid="status"]')?.classList).toContain('ok');
      expect(text('original-name')).toBe('Unnamed');
      expect(text('original-stored')).toBe('Unknown');
      expect(page.querySelector('[data-testid="download"]')?.getAttribute('download')).toBe('');
    });

    it('shows an unknown status without upload or download', async () => {
      get.mockReturnValue(dashboardOf({ ...lex, ingestionStatus: 'UNKNOWN' }));
      await render();

      expect(text('status')).toBe('Unknown');
      expect(page.querySelector('[data-testid="status"]')?.classList).toContain('off');
      expect(page.querySelector('[data-testid="upload"]')).toBeNull();
      expect(page.querySelector('[data-testid="download"]')).toBeNull();
    });

    it('uploads the chosen PDF with progress, confirms and shows the stored original', async () => {
      const progress = new Subject<number>();
      uploadFile.mockReturnValue(progress);
      await render();
      await openUpload();
      expect(uploadDialog().open).toBe(true);
      expect(uploadDialog().querySelector('[data-testid="upload-sub"]')?.textContent).toContain('DORA (EUR-Lex)');
      expect(document.activeElement).toBe(uploadDialog().querySelector('[data-testid="upload-input"]'));

      const pdf = await uploadPdf();
      expect(uploadFile).toHaveBeenCalledWith(lex.id, pdf);
      progress.next(0);
      progress.next(60);
      await settle();
      expect(uploadDialog().querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('60');
      expect(uploadDialog().querySelector<HTMLButtonElement>('[data-testid="upload-submit"]')!.disabled).toBe(true);

      get.mockReturnValue(dashboardOf(stored));
      progress.next(100);
      progress.complete();
      await settle();

      expect(uploadDialog().open).toBe(false);
      expect(show).toHaveBeenCalledWith('Original uploaded');
      expect(get).toHaveBeenCalledTimes(2);
      expect(text('status')).toBe('Stored');
      expect(page.querySelector('[data-testid="download"]')).not.toBeNull();
    });

    it('keeps the dialog open on Escape while uploading, and not afterwards', async () => {
      const progress = new Subject<number>();
      uploadFile.mockReturnValue(progress);
      await render();
      await openUpload();
      await uploadPdf();

      const escape = new Event('cancel', { cancelable: true });
      uploadDialog().dispatchEvent(escape);
      expect(escape.defaultPrevented).toBe(true);

      progress.error(new HttpErrorResponse({ status: 502 }));
      await settle();
      const later = new Event('cancel', { cancelable: true });
      uploadDialog().dispatchEvent(later);
      expect(later.defaultPrevented).toBe(false);
    });

    it('does not send a file that is not a PDF', async () => {
      await render();
      await openUpload();

      chooseFile(uploadDialog().querySelector<HTMLInputElement>('[data-testid="upload-input"]')!, fileOf('notes.docx', 'application/msword'));
      await settle();

      expect(uploadDialog().querySelector('[data-testid="upload-problem"]')?.textContent?.trim()).toBe('Choose a PDF file (.pdf).');
      expect(uploadDialog().querySelector<HTMLButtonElement>('[data-testid="upload-submit"]')!.disabled).toBe(true);
      expect(uploadFile).not.toHaveBeenCalled();
    });

    it('shows a conflict from the server and reloads', async () => {
      const detail = `File ${lex.id} already has content. Create a new file for a new version.`;
      uploadFile.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { status: 409, detail } })));
      await render();
      await openUpload();

      await uploadPdf();

      expect(uploadError()).toBe(detail);
      expect(uploadDialog().open).toBe(true);
      expect(show).not.toHaveBeenCalled();
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('explains and reloads when the file no longer exists', async () => {
      uploadFile.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();
      await openUpload();

      await uploadPdf();

      expect(uploadError()).toBe('This file no longer exists. The page has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it.each([
      [400, { errors: { file: 'must not be null' } }, 'must not be null'],
      [413, { detail: 'The file is larger than 50 MB.' }, 'The file is larger than 50 MB.'],
      [415, { detail: 'Only PDF files are accepted.' }, 'Only PDF files are accepted.'],
      [502, null, 'The file could not be uploaded. Try again later.'],
    ])('shows the %s error in the dialog without reloading', async (status, error, message) => {
      uploadFile.mockReturnValue(throwError(() => new HttpErrorResponse({ status, error })));
      await render();
      await openUpload();

      await uploadPdf();

      expect(uploadError()).toBe(message);
      expect(uploadDialog().querySelector<HTMLButtonElement>('[data-testid="upload-submit"]')!.disabled).toBe(false);
      expect(get).toHaveBeenCalledTimes(1);
    });

    it('clears the last error and choice when opened again, and closes on cancel', async () => {
      uploadFile.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();
      await openUpload();
      await uploadPdf();

      uploadDialog().querySelector<HTMLButtonElement>('[data-testid="upload-cancel"]')!.click();
      await settle();
      expect(uploadDialog().open).toBe(false);

      await openUpload();
      expect(uploadError()).toBeUndefined();
      expect(uploadDialog().querySelector('[data-testid="upload-chosen"]')).toBeNull();
    });
  });
});
