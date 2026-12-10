import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { polyfillDialog } from '../../../../../testing/dialog';
import {
  Dashboard,
  DashboardAuthority,
  DashboardControl,
  DashboardControlGroup,
  DashboardMappedRequirement,
  DashboardRequirement,
} from '../../../../core/dashboard/dashboard';
import { DashboardApi } from '../../../../core/dashboard/dashboard-api';
import { Notifications } from '../../../../core/notifications/notifications';
import { ControlApi } from '../../data-access/control-api';
import { MappingApi } from '../../data-access/mapping-api';
import { ReviewApi } from '../../data-access/review-api';
import { ReviewRequest } from '../../../../shared/review/review-status';
import { UpdateControlRequest } from '../../models/control';
import { UpdateMappingRequest } from '../../models/mapping';
import { CreateMappingRequest } from '../../models/mapping';
import { ControlPage } from './control-page';

describe('ControlPage', () => {
  const requirement = (id: string, provisionRef: string, heading: string): DashboardRequirement => ({
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id,
    provisionRef,
    heading,
    text: null,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedControls: [],
    children: [],
  });
  const eba: DashboardAuthority = {
    id: 'a-eba',
    name: 'European Banking Authority',
    jurisdiction: 'EU',
    enabled: true,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    frameworks: [
      {
        id: 'fw-dora',
        name: 'Digital Operational Resilience Act',
        shortName: 'DORA',
        citation: null,
        enabled: true,
        createdAt: '2026-11-01T09:00:00Z',
        createdBy: 'admin-console',
        coverage: { mapped: 1, total: 2 },
        files: [
          {
            id: 'f-dora',
            title: 'DORA (EUR-Lex)',
            sourceUrl: null,
            versionLabel: null,
            publicationDate: null,
            ingestionStatus: 'AWAITING_CONTENT',
            contentType: null,
            sizeBytes: null,
            originalFileName: null,
            storedAt: null,
            createdAt: '2026-11-01T09:00:00Z',
            createdBy: 'admin-console',
            coverage: { mapped: 1, total: 2 },
            requirements: [requirement('r-51', 'Art. 5(1)', 'Management body'), requirement('r-52', 'Art. 5(2)', 'Roles and responsibilities')],
          },
        ],
      },
    ],
  };
  const mapped = (mappingId: string, requirementId: string, provisionRef: string, frameworkId: string): DashboardMappedRequirement => ({
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    mappingId,
    requirementId,
    provisionRef,
    heading: 'Heading',
    fileId: 'f-dora',
    fileTitle: 'DORA (EUR-Lex)',
    frameworkId,
    frameworkName: frameworkId,
    authorityId: 'a-eba',
    authorityName: 'European Banking Authority',
    rationale: null,
  });
  const control = (id: string, controlRef: string, title: string, extra: Partial<DashboardControl> = {}): DashboardControl => ({
    id,
    controlRef,
    title,
    statement: null,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    mappedRequirements: [],
    enhancements: [],
    ...extra,
  });
  const ac61 = control('c-ac61', 'AC-6(1)', 'Authorize Access to Security Functions');
  const ac62 = control('c-ac62', 'AC-6(2)', 'Non-privileged Access');
  const ac6 = control('c-ac6', 'AC-6', 'Least Privilege', {
    statement: 'Employ the principle of least privilege.',
    mappedRequirements: [mapped('m-1', 'r-51', 'Art. 5(1)', 'fw-dora'), mapped('m-2', 'r-9', 'Art. 9', 'fw-mica'), mapped('m-3', 'r-6', 'Art. 6', 'fw-dora')],
    enhancements: [ac61, ac62],
  });
  const ac: DashboardControlGroup = {
    id: 'g-ac',
    groupRef: 'AC',
    title: 'Access Control',
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    controls: [ac6],
    children: [],
  };
  const pm1 = control('c-pm1', 'PM-1', 'Program Plan');

  function dashboardOf(groups: DashboardControlGroup[], ungrouped: DashboardControl[] = [pm1]): Observable<Dashboard> {
    return of({ authorities: [eba], controlGroups: groups, ungroupedControls: ungrouped });
  }

  let get: ReturnType<typeof vi.fn<() => Observable<Dashboard>>>;
  let create: ReturnType<typeof vi.fn<(request: CreateMappingRequest) => Observable<void>>>;
  let updateMapping: ReturnType<typeof vi.fn<(id: string, request: UpdateMappingRequest) => Observable<void>>>;
  let update: ReturnType<typeof vi.fn<(id: string, request: UpdateControlRequest) => Observable<void>>>;
  let remove: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let show: ReturnType<typeof vi.fn<(text: string) => void>>;
  let review: ReturnType<typeof vi.fn<(kind: 'control' | 'mapping', id: string, request: ReviewRequest) => Observable<void>>>;
  let fixture: ComponentFixture<ControlPage>;
  let page: HTMLElement;

  async function render(id = ac6.id): Promise<void> {
    fixture = TestBed.createComponent(ControlPage);
    fixture.componentRef.setInput('id', id);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function text(testId: string): string | undefined {
    return page.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  async function click(testId: string): Promise<void> {
    page.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)!.click();
    await settle();
  }

  function summary(): string[][] {
    return Array.from(page.querySelectorAll('.summary > div')).map((item) => [
      item.querySelector('dt')!.textContent!.trim(),
      item.querySelector('dd')!.textContent!.replace(/\s+/g, ' ').trim(),
    ]);
  }

  function dialog(): HTMLDialogElement {
    return page.querySelector<HTMLDialogElement>('[data-testid="map-dialog"]')!;
  }

  beforeAll(() => polyfillDialog());

  beforeEach(() => {
    get = vi.fn<() => Observable<Dashboard>>(() => dashboardOf([ac]));
    create = vi.fn<(request: CreateMappingRequest) => Observable<void>>(() => of(undefined));
    remove = vi.fn<(id: string) => Observable<void>>(() => of(undefined));
    updateMapping = vi.fn<(id: string, request: UpdateMappingRequest) => Observable<void>>(() => of(undefined));
    update = vi.fn<(id: string, request: UpdateControlRequest) => Observable<void>>(() => of(undefined));
    show = vi.fn<(text: string) => void>();
    review = vi.fn<(kind: 'control' | 'mapping', id: string, request: ReviewRequest) => Observable<void>>(() => of(undefined));
    TestBed.configureTestingModule({
      imports: [ControlPage],
      providers: [
        provideRouter([]),
        { provide: DashboardApi, useValue: { get } },
        { provide: MappingApi, useValue: { create, update: updateMapping, delete: remove } },
        { provide: ControlApi, useValue: { update } },
        { provide: Notifications, useValue: { show } },
        { provide: ReviewApi, useValue: { review } },
      ],
    });
  });

  it('shows the review status of the control, who decided, when and the comment', async () => {
    get.mockReturnValue(
      dashboardOf([
        { ...ac, controls: [{ ...ac6, status: 'REJECTED', reviewedBy: 'admin-console', reviewedAt: '2026-12-10T09:30:00Z', reviewComment: 'Too broad.' }] },
      ]),
    );
    await render();

    expect(text('review-by')).toBe('Rejected by admin-console on 10 Dec 2026, 09:30 UTC');
    expect(text('review-comment')).toBe('Too broad.');
    expect(page.querySelector('[data-testid="control-review"] [data-testid="review-status"]')?.classList.contains('danger')).toBe(true);
  });

  it('shows the review status of each mapped requirement', async () => {
    get.mockReturnValue(
      dashboardOf([{ ...ac, controls: [{ ...ac6, mappedRequirements: [{ ...mapped('m-1', 'r-51', 'Art. 5(1)', 'fw-dora'), status: 'PENDING' }] }] }]),
    );
    await render();

    expect(text('mapping-review-Art. 5(1)')).toBe('Pending review Approve Reject');
  });

  it('shows the breadcrumb through the group and the control with its statement', async () => {
    await render();

    const links = Array.from(page.querySelectorAll<HTMLAnchorElement>('.crumbs a'));
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Control library', '/control-library'],
      ['AC · Access Control', '/control-library/g-ac'],
    ]);
    expect(text('crumb-current')).toBe('AC-6');
    expect(page.querySelector('h1')?.textContent?.trim()).toBe('AC-6 Least Privilege');
    expect(text('statement')).toBe('Employ the principle of least privilege.');
  });

  it('shows the summary: group, enhancements, mapped requirements and frameworks covered', async () => {
    await render();

    expect(summary()).toEqual([
      ['Group', 'AC Access Control'],
      ['Enhancements', 'AC-6(1), AC-6(2)'],
      ['Mapped requirements', '3'],
      ['Frameworks covered', '2'],
      ['Review', 'Approved Reopen No review recorded yet'],
    ]);
    expect(Array.from(page.querySelectorAll('[data-testid="enhancements"] a')).map((link) => link.getAttribute('href'))).toEqual([
      '/controls/c-ac61',
      '/controls/c-ac62',
    ]);
    expect(text('frameworks-label')).toBe('across 2 frameworks');
  });

  it('says which control an enhancement enhances', async () => {
    await render(ac61.id);

    expect(summary()[1]).toEqual(['Enhancements', 'Enhancement of AC-6']);
    expect(page.querySelector('[data-testid="enhancements"] a')?.getAttribute('href')).toBe('/controls/c-ac6');
    expect(text('crumb-group')).toBe('AC · Access Control');
    expect(page.querySelector('[data-testid="statement"]')).toBeNull();
    expect(text('frameworks-label')).toBe('across 0 frameworks');
    expect(text('mappings-empty')).toContain('not mapped to any requirement yet');
  });

  it('shows an ungrouped control', async () => {
    await render(pm1.id);

    expect(summary().slice(0, 2)).toEqual([
      ['Group', 'Ungrouped'],
      ['Enhancements', 'None'],
    ]);
    expect(page.querySelector('[data-testid="crumb-group"]')?.getAttribute('href')).toBe('/control-library/ungrouped');
    expect(text('crumb-group')).toBe('Ungrouped controls');
  });

  it('lists the mapped requirements', async () => {
    await render();

    expect(page.querySelectorAll('app-mapped-requirement-table tbody tr')).toHaveLength(3);
    expect(page.querySelector('a.req-link')?.getAttribute('href')).toBe('/files/f-dora');
  });

  it('shows a friendly message for an unknown control', async () => {
    await render('00000000-0000-4000-8000-000000000000');

    expect(text('not-found')).toContain('Control not found');
    expect(page.querySelector('[data-testid="not-found"] a')?.getAttribute('href')).toBe('/control-library');
    expect(text('crumb-current')).toBe('Control');
    expect(page.querySelector('[data-testid="crumb-group"]')).toBeNull();
  });

  it('shows a loading message until the dashboard arrives', async () => {
    get.mockReturnValue(new Subject<Dashboard>());
    await render();

    expect(text('loading')).toBe('Loading the control…');
    expect(page.querySelector('[data-testid="not-found"]')).toBeNull();
  });

  it('shows a message when the dashboard cannot be loaded', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();

    expect(text('load-error')).toBe('The control could not be loaded. Try again later.');
    expect(page.querySelector('[data-testid="not-found"]')).toBeNull();
  });

  describe('mapping to a requirement', () => {
    it('opens the picker with the requirements of every framework and the mapped ones disabled', async () => {
      await render();
      expect(dialog().open).toBe(false);

      await click('map-open');

      expect(dialog().open).toBe(true);
      expect(text('picker-control')).toBe('AC-6 Least Privilege');
      expect(page.querySelector('[data-testid="pick-Art. 5(1)"]')?.getAttribute('aria-disabled')).toBe('true');
      expect(page.querySelector('[data-testid="pick-Art. 5(2)"]')?.getAttribute('aria-disabled')).toBe('false');
      expect(document.activeElement).toBe(page.querySelector('#map-search'));
    });

    it('maps the picked requirement, closes the picker, confirms and reloads', async () => {
      await render();
      await click('map-open');
      const rationale = page.querySelector<HTMLTextAreaElement>('#map-rationale')!;
      rationale.value = 'Defines the ICT roles.';
      rationale.dispatchEvent(new Event('input'));

      await click('pick-Art. 5(2)');

      expect(create).toHaveBeenCalledWith({ requirementId: 'r-52', controlId: 'c-ac6', rationale: 'Defines the ICT roles.' });
      expect(dialog().open).toBe(false);
      expect(show).toHaveBeenCalledWith('Requirement mapped');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('shows the server 409 and reloads', async () => {
      const detail = 'Requirement r-52 is already mapped to control c-ac6';
      create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
      await render();
      await click('map-open');

      await click('pick-Art. 5(2)');

      expect(dialog().open).toBe(true);
      expect(text('picker-error')).toBe(detail);
      expect(get).toHaveBeenCalledTimes(2);
      expect(show).not.toHaveBeenCalled();
    });

    it('falls back to default messages', async () => {
      await render();
      await click('map-open');

      const cases: [number, string][] = [
        [409, 'This control is already mapped to that requirement.'],
        [404, 'The requirement or the control no longer exists. The list has been refreshed.'],
        [400, 'The mapping is not valid.'],
        [502, 'The mapping could not be created. Try again later.'],
      ];
      for (const [status, message] of cases) {
        create.mockReturnValue(throwError(() => new HttpErrorResponse({ status, error: {} })));
        await click('pick-Art. 5(2)');
        expect(text('picker-error')).toBe(message);
      }
    });

    it('closes the picker and clears earlier errors when reopened', async () => {
      create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();
      await click('map-open');
      await click('pick-Art. 5(2)');

      await click('picker-cancel');
      expect(dialog().open).toBe(false);

      await click('map-open');
      expect(page.querySelector('[data-testid="picker-error"]')).toBeNull();
    });
  });

  describe('removing a mapping', () => {
    it('removes it, confirms and reloads', async () => {
      await render();

      await click('unmap-Art. 9');

      expect(remove).toHaveBeenCalledWith('m-2');
      expect(show).toHaveBeenCalledWith('Mapping removed');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('refreshes and explains when the mapping no longer exists', async () => {
      remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();

      await click('unmap-Art. 9');

      expect(text('remove-error')).toBe('This mapping no longer exists. The page has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
      expect(show).not.toHaveBeenCalled();
    });

    it('explains other failures and clears the message on the next try', async () => {
      remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();

      await click('unmap-Art. 9');
      expect(text('remove-error')).toBe('The mapping could not be removed. Try again later.');
      expect(get).toHaveBeenCalledTimes(1);

      remove.mockReturnValue(of(undefined));
      await click('unmap-Art. 9');
      expect(page.querySelector('[data-testid="remove-error"]')).toBeNull();
    });
  });

  describe('editing the control', () => {
    function editDialog(): HTMLDialogElement {
      return page.querySelector<HTMLDialogElement>('[data-testid="edit-dialog"]')!;
    }

    function field(name: string): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement {
      return editDialog().querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[name="${name}"]`)!;
    }

    function options(name: string): string[] {
      return Array.from(editDialog().querySelectorAll<HTMLOptionElement>(`select[name="${name}"] option`)).map((option) => option.value);
    }

    async function submit(): Promise<void> {
      editDialog().querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
    }

    function formError(): string | undefined {
      return editDialog().querySelector('[data-testid="create-error"]')?.textContent?.trim();
    }

    it('opens the form with the current values from the edit button', async () => {
      await render();
      expect(page.querySelector('[data-testid="edit-control"]')?.getAttribute('aria-label')).toBe('Edit AC-6');

      await click('edit-control');

      expect(editDialog().open).toBe(true);
      expect(editDialog().querySelector('h2')?.textContent?.trim()).toBe('Edit control');
      expect(options('groupId')).toEqual(['', 'g-ac']);
      expect(field('groupId').value).toBe('g-ac');
      expect(editDialog().querySelector('select[name="parentControlId"]')).toBeNull();
      expect(field('controlRef').value).toBe('AC-6');
      expect(field('statement').value).toBe('Employ the principle of least privilege.');
      expect(document.activeElement).toBe(field('controlRef'));
    });

    it('offers the other controls of the group as the parent of an enhancement', async () => {
      await render(ac61.id);

      await click('edit-control');

      expect(options('parentControlId')).toEqual(['', 'c-ac6', 'c-ac62']);
      expect(field('parentControlId').value).toBe('c-ac6');
    });

    it('saves, closes the dialog, confirms and reloads', async () => {
      await render();
      await click('edit-control');
      field('title').value = 'Least Privilege Access';
      field('title').dispatchEvent(new Event('input'));

      await submit();

      expect(update).toHaveBeenCalledWith('c-ac6', {
        groupId: 'g-ac',
        parentControlId: null,
        controlRef: 'AC-6',
        title: 'Least Privilege Access',
        statement: 'Employ the principle of least privilege.',
      });
      expect(editDialog().open).toBe(false);
      expect(show).toHaveBeenCalledWith('Control saved');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('shows the server message for a parent loop', async () => {
      const detail = 'A control cannot enhance itself or one of its enhancements';
      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { detail } })));
      await render(ac61.id);
      await click('edit-control');

      await submit();

      expect(editDialog().open).toBe(true);
      expect(formError()).toBe(detail);
      expect(show).not.toHaveBeenCalled();
    });

    it('shows field errors, duplicates, missing controls and other failures', async () => {
      await render();
      await click('edit-control');

      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { title: 'must not be blank' } } })));
      await submit();
      expect(editDialog().querySelector('[data-testid="title-error"]')?.textContent?.trim()).toBe('must not be blank');
      expect(formError()).toBe('Check the highlighted fields.');
      field('title').value = 'Least Privilege';
      field('title').dispatchEvent(new Event('input'));

      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
      await submit();
      expect(formError()).toBe('A control with this reference already exists.');

      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: {} })));
      await submit();
      expect(formError()).toBe('The control could not be saved. Try again later.');

      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await submit();
      expect(formError()).toBe('The control could not be saved. Try again later.');
      expect(get).toHaveBeenCalledTimes(1);

      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await submit();
      expect(formError()).toBe('The control, its group or the control it enhances no longer exists. The page has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('closes on cancel', async () => {
      await render();
      await click('edit-control');

      editDialog().querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
      await settle();

      expect(editDialog().open).toBe(false);
      expect(update).not.toHaveBeenCalled();
    });
  });

  describe('editing a rationale', () => {
    function rationaleDialog(): HTMLDialogElement {
      return page.querySelector<HTMLDialogElement>('[data-testid="rationale-dialog"]')!;
    }

    function textarea(): HTMLTextAreaElement {
      return rationaleDialog().querySelector<HTMLTextAreaElement>('#mapping-rationale')!;
    }

    function type(value: string): void {
      textarea().value = value;
      textarea().dispatchEvent(new Event('input'));
    }

    async function submit(): Promise<void> {
      rationaleDialog().querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
    }

    function formError(): string | undefined {
      return rationaleDialog().querySelector('[data-testid="rationale-form-error"]')?.textContent?.trim();
    }

    beforeEach(() => {
      get.mockReturnValue(
        dashboardOf([{ ...ac, controls: [{ ...ac6, mappedRequirements: [{ ...mapped('m-1', 'r-51', 'Art. 5(1)', 'fw-dora'), rationale: 'Covers it.' }, mapped('m-2', 'r-9', 'Art. 9', 'fw-mica')] }] }]),
      );
    });

    it('opens the dialog for the row with its rationale', async () => {
      await render();

      await click('edit-mapping-Art. 5(1)');

      expect(rationaleDialog().open).toBe(true);
      expect(text('mapping-rationale-sub')).toBe('Why this control satisfies Art. 5(1) Heading (fw-dora).');
      expect(textarea().value).toBe('Covers it.');
      expect(document.activeElement).toBe(textarea());
    });

    it('opens an empty rationale for a mapping without one', async () => {
      await render();
      await click('edit-mapping-Art. 5(1)');
      type('Changed');
      rationaleDialog().querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
      await settle();
      expect(rationaleDialog().open).toBe(false);

      await click('edit-mapping-Art. 9');

      expect(textarea().value).toBe('');
    });

    it('saves the rationale, closes the dialog, confirms and reloads', async () => {
      await render();
      await click('edit-mapping-Art. 9');
      type('Access to systems is restricted.');

      await submit();

      expect(updateMapping).toHaveBeenCalledWith('m-2', { rationale: 'Access to systems is restricted.' });
      expect(rationaleDialog().open).toBe(false);
      expect(show).toHaveBeenCalledWith('Mapping saved');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('clears the rationale when it is emptied', async () => {
      await render();
      await click('edit-mapping-Art. 5(1)');
      type('');

      await submit();

      expect(updateMapping).toHaveBeenCalledWith('m-1', { rationale: null });
    });

    it('explains a missing mapping and reloads, and other failures', async () => {
      await render();
      await click('edit-mapping-Art. 5(1)');

      updateMapping.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await submit();
      expect(formError()).toBe('The rationale could not be saved. Try again later.');
      expect(get).toHaveBeenCalledTimes(1);

      updateMapping.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await submit();
      expect(rationaleDialog().open).toBe(true);
      expect(formError()).toBe('This mapping no longer exists. The page has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
      expect(show).not.toHaveBeenCalled();
    });

    it('shows field errors next to the rationale', async () => {
      updateMapping.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { rationale: 'is too long' } } })));
      await render();
      await click('edit-mapping-Art. 5(1)');

      await submit();

      expect(text('rationale-error')).toBe('is too long');
      expect(formError()).toBe('Check the highlighted fields.');
    });

    it('closes on cancel without saving', async () => {
      await render();
      await click('edit-mapping-Art. 5(1)');

      rationaleDialog().querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
      await settle();

      expect(rationaleDialog().open).toBe(false);
      expect(updateMapping).not.toHaveBeenCalled();
    });
  });

  describe('reviews', () => {
    async function press(selector: string, testId: string): Promise<void> {
      page.querySelector<HTMLButtonElement>(`${selector} [data-testid="${testId}"]`)!.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    async function submitReview(comment = ''): Promise<void> {
      const textarea = page.querySelector<HTMLTextAreaElement>('#review-comment')!;
      textarea.value = comment;
      textarea.dispatchEvent(new Event('input'));
      page.querySelector('[data-testid="review-dialog"] form')!.dispatchEvent(new Event('submit'));
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    function reviewDialog(): HTMLDialogElement {
      return page.querySelector<HTMLDialogElement>('[data-testid="review-dialog"]')!;
    }

    it('reopens the approved control from the summary', async () => {
      await render();

      await press('[data-testid="control-review"]', 'review-reopen');
      expect(page.querySelector('#review-title')?.textContent?.trim()).toBe('Reopen control');
      expect(text('review-subject')).toBe('AC-6 Least Privilege');
      await submitReview();

      expect(review).toHaveBeenCalledWith('control', 'c-ac6', { status: 'PENDING', comment: null });
      expect(show).toHaveBeenCalledWith('Control reopened');
      expect(get).toHaveBeenCalledTimes(2);
      expect(reviewDialog().open).toBe(false);
    });

    it('rejects a pending control from the summary', async () => {
      get.mockReturnValue(dashboardOf([{ ...ac, controls: [{ ...ac6, status: 'PENDING' }] }]));
      await render();

      await press('[data-testid="control-review"]', 'review-reject');
      await submitReview('Duplicates AC-5.');

      expect(review).toHaveBeenCalledWith('control', 'c-ac6', { status: 'REJECTED', comment: 'Duplicates AC-5.' });
      expect(show).toHaveBeenCalledWith('Control rejected');
    });

    it('approves a pending mapping and shows the mapping rule when it blocks the approval', async () => {
      const detail = 'Mapping m-1 needs an approved requirement and control. Approve them first.';
      review.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
      get.mockReturnValue(
        dashboardOf([{ ...ac, controls: [{ ...ac6, mappedRequirements: [{ ...mapped('m-1', 'r-51', 'Art. 5(1)', 'fw-dora'), status: 'PENDING' }] }] }]),
      );
      await render();

      await press('[data-testid="mapping-Art. 5(1)"]', 'review-approve');
      expect(page.querySelector('#review-title')?.textContent?.trim()).toBe('Approve mapping');
      expect(text('review-subject')).toBe('AC-6 ↔ Art. 5(1) Heading (fw-dora)');
      await submitReview();

      expect(review).toHaveBeenCalledWith('mapping', 'm-1', { status: 'APPROVED', comment: null });
      expect(text('review-error')).toBe(detail);
      expect(reviewDialog().open).toBe(true);
      expect(get).toHaveBeenCalledTimes(2);

      review.mockReturnValue(of(undefined));
      await submitReview();
      expect(show).toHaveBeenCalledWith('Mapping approved');
      expect(reviewDialog().open).toBe(false);
    });

    it('explains a mapping that no longer exists and reloads', async () => {
      review.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();

      await press('[data-testid="mapping-Art. 5(1)"]', 'review-reopen');
      await submitReview();

      expect(text('review-error')).toBe('This mapping no longer exists. The page has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
    });
  });
});
