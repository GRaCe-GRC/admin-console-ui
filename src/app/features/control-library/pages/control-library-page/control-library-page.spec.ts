import type { MockInstance } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { polyfillDialog } from '../../../../../testing/dialog';
import { Dashboard, DashboardControl, DashboardControlGroup, DashboardMappedRequirement } from '../../../../core/dashboard/dashboard';
import { DashboardApi } from '../../../../core/dashboard/dashboard-api';
import { Notifications } from '../../../../core/notifications/notifications';
import { ControlApi } from '../../data-access/control-api';
import { ControlGroupApi } from '../../data-access/control-group-api';
import { ReviewApi } from '../../data-access/review-api';
import { ReviewRequest } from '../../../../shared/review/review-status';
import { CreateControlRequest, UpdateControlRequest } from '../../models/control';
import { CreateControlGroupRequest, UpdateControlGroupRequest } from '../../models/control-group';
import { ControlLibraryPage } from './control-library-page';

describe('ControlLibraryPage', () => {
  const control = (id: string, controlRef: string, title: string, enhancements: DashboardControl[] = []): DashboardControl => ({
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id,
    controlRef,
    title,
    statement: `${title} statement`,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedRequirements: [],
    enhancements,
  });
  const ac61 = control('c-ac61', 'AC-6(1)', 'Authorize Access to Security Functions');
  const ac2 = control('c-ac2', 'AC-2', 'Account Management');
  const ac6 = control('c-ac6', 'AC-6', 'Least Privilege', [ac61]);
  const ac1: DashboardControlGroup = {
    id: 'g-ac1',
    groupRef: 'AC.1',
    title: 'Account policies',
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    controls: [],
    children: [],
  };
  const ac: DashboardControlGroup = { ...ac1, id: 'g-ac', groupRef: 'AC', title: 'Access Control', controls: [ac2, ac6], children: [ac1] };
  const ia: DashboardControlGroup = { ...ac1, id: 'g-ia', groupRef: 'IA', title: 'Identification and Authentication', controls: [control('c-ia2', 'IA-2', 'Identification')] };
  const loose = control('c-pm1', 'PM-1', 'Program Plan');

  const mapped = (mappingId: string): DashboardMappedRequirement => ({
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    mappingId,
    requirementId: `r-${mappingId}`,
    provisionRef: 'Art. 5(1)',
    heading: null,
    fileId: 'f-1',
    fileTitle: 'DORA (EUR-Lex)',
    frameworkId: 'fw-1',
    frameworkName: 'DORA',
    authorityId: 'a-1',
    authorityName: 'European Banking Authority',
    rationale: null,
  });

  function dashboardOf(controlGroups: DashboardControlGroup[], ungroupedControls: DashboardControl[] = []): Observable<Dashboard> {
    return of({ authorities: [], controlGroups, ungroupedControls });
  }

  let get: ReturnType<typeof vi.fn<() => Observable<Dashboard>>>;
  let createGroup: ReturnType<typeof vi.fn<(request: CreateControlGroupRequest) => Observable<string | null>>>;
  let updateGroup: ReturnType<typeof vi.fn<(id: string, request: UpdateControlGroupRequest) => Observable<void>>>;
  let updateControl: ReturnType<typeof vi.fn<(id: string, request: UpdateControlRequest) => Observable<void>>>;
  let deleteGroup: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let createControl: ReturnType<typeof vi.fn<(request: CreateControlRequest) => Observable<void>>>;
  let deleteControl: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let show: ReturnType<typeof vi.fn<(text: string) => void>>;
  let review: ReturnType<typeof vi.fn<(kind: 'control' | 'mapping', id: string, request: ReviewRequest) => Observable<void>>>;
  let navigate: MockInstance<Router['navigate']>;
  let fixture: ComponentFixture<ControlLibraryPage>;
  let page: HTMLElement;

  async function render(groupId?: string): Promise<void> {
    fixture = TestBed.createComponent(ControlLibraryPage);
    if (groupId) {
      fixture.componentRef.setInput('groupId', groupId);
    }
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return page.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function dialog(testId: string): HTMLDialogElement {
    return page.querySelector<HTMLDialogElement>(`[data-testid="${testId}"]`)!;
  }

  function type(dialogId: string, field: string, value: string): void {
    const input = dialog(dialogId).querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${field}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function click(testId: string): Promise<void> {
    page.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)!.click();
    await settle();
  }

  async function submitGroup(groupRef = 'SC', title = 'System and Communications Protection'): Promise<void> {
    await click('add-group');
    type('group-dialog', 'groupRef', groupRef);
    type('group-dialog', 'title', title);
    dialog('group-dialog').querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();
  }

  async function submitControl(controlRef = 'AC-17', title = 'Remote Access', statement = ''): Promise<void> {
    await click('add-control');
    type('control-dialog', 'controlRef', controlRef);
    type('control-dialog', 'title', title);
    type('control-dialog', 'statement', statement);
    dialog('control-dialog').querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();
  }

  function options(dialogId: string, name: string): string[] {
    return Array.from(dialog(dialogId).querySelectorAll<HTMLOptionElement>(`select[name="${name}"] option`)).map((option) => option.value);
  }

  function value(dialogId: string, name: string): string {
    return dialog(dialogId).querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[name="${name}"]`)!.value;
  }

  function choose(dialogId: string, name: string, choice: string): void {
    const select = dialog(dialogId).querySelector<HTMLSelectElement>(`select[name="${name}"]`)!;
    select.value = choice;
    select.dispatchEvent(new Event('change'));
  }

  async function submit(dialogId: string): Promise<void> {
    dialog(dialogId).querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();
  }

  function formError(dialogId: string): string | undefined {
    return dialog(dialogId).querySelector('[data-testid="create-error"]')?.textContent?.trim();
  }

  function refs(): string[] {
    return Array.from(page.querySelectorAll('tbody .tag')).map((tag) => tag.textContent!.trim());
  }

  beforeAll(() => polyfillDialog());

  beforeEach(() => {
    get = vi.fn<() => Observable<Dashboard>>(() => dashboardOf([ac, ia]));
    createGroup = vi.fn<(request: CreateControlGroupRequest) => Observable<string | null>>(() => of('g-sc'));
    updateGroup = vi.fn<(id: string, request: UpdateControlGroupRequest) => Observable<void>>(() => of(undefined));
    updateControl = vi.fn<(id: string, request: UpdateControlRequest) => Observable<void>>(() => of(undefined));
    deleteGroup = vi.fn<(id: string) => Observable<void>>(() => of(undefined));
    createControl = vi.fn<(request: CreateControlRequest) => Observable<void>>(() => of(undefined));
    deleteControl = vi.fn<(id: string) => Observable<void>>(() => of(undefined));
    show = vi.fn<(text: string) => void>();
    review = vi.fn<(kind: 'control' | 'mapping', id: string, request: ReviewRequest) => Observable<void>>(() => of(undefined));
    TestBed.configureTestingModule({
      imports: [ControlLibraryPage],
      providers: [
        provideRouter([]),
        { provide: DashboardApi, useValue: { get } },
        { provide: ControlGroupApi, useValue: { create: createGroup, update: updateGroup, delete: deleteGroup } },
        { provide: ControlApi, useValue: { create: createControl, update: updateControl, delete: deleteControl } },
        { provide: Notifications, useValue: { show } },
        { provide: ReviewApi, useValue: { review } },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  it('shows the breadcrumb, the heading and the groups', async () => {
    await render();

    expect(page.querySelector('.crumbs a')?.getAttribute('href')).toBe('/control-library');
    expect(page.querySelector('h1')?.textContent?.trim()).toBe('Controls');
    expect(page.querySelector('.eyebrow')?.textContent?.trim()).toBe('Control library');
    expect(text('group-count')).toBe('3');
    expect(Array.from(page.querySelectorAll('.tree .tag')).map((tag) => tag.textContent?.trim())).toEqual(['AC', 'AC.1', 'IA']);
  });

  it('selects the first group when none is in the URL', async () => {
    await render();

    expect(text('crumb-current')).toBe('Access Control');
    expect(text('controls-title')).toBe('AC · Access Control');
    expect(text('control-count')).toBe('3 controls');
    expect(refs()).toEqual(['AC-2', 'AC-6', 'AC-6(1)']);
    expect(page.querySelector('[data-testid="group-AC"] a')?.getAttribute('aria-current')).toBe('page');
  });

  it('shows the group from the URL', async () => {
    await render('g-ia');

    expect(text('controls-title')).toBe('IA · Identification and Authentication');
    expect(text('control-count')).toBe('1 control');
    expect(refs()).toEqual(['IA-2']);
  });

  it('shows an empty nested group', async () => {
    await render('g-ac1');

    expect(text('controls-title')).toBe('AC.1 · Account policies');
    expect(text('control-count')).toBe('0 controls');
    expect(text('controls-empty')).toBe('This group has no controls yet. Use the + button to add one.');
  });

  it('shows the ungrouped controls under their own entry', async () => {
    get.mockReturnValue(dashboardOf([ia], [loose]));
    await render('ungrouped');

    expect(text('crumb-current')).toBe('Ungrouped controls');
    expect(text('controls-title')).toBe('Ungrouped controls');
    expect(refs()).toEqual(['PM-1']);
  });

  it('selects the ungrouped controls when there are no groups', async () => {
    get.mockReturnValue(dashboardOf([], [loose]));
    await render();

    expect(text('controls-title')).toBe('Ungrouped controls');
    expect(text('group-count')).toBe('0');
    expect(refs()).toEqual(['PM-1']);
  });

  it('explains an unknown group', async () => {
    await render('00000000-0000-4000-8000-000000000000');

    expect(text('controls-title')).toBe('Group not found');
    expect(text('crumb-current')).toBe('Group not found');
    expect(text('controls-empty')).toBe('There is no control group with this id. It may have been deleted.');
    expect(page.querySelector('.tree a[aria-current="page"]')).toBeNull();
  });

  it('shows empty states when the library is empty', async () => {
    get.mockReturnValue(dashboardOf([]));
    await render();

    expect(text('groups-empty')).toBe('No control groups yet. Use the + button to add one.');
    expect(text('controls-title')).toBe('Controls');
    expect(text('controls-empty')).toBe('There are no controls yet. Use the + buttons to add a group or a control.');
  });

  it('shows a loading message until the dashboard arrives', async () => {
    get.mockReturnValue(new Subject<Dashboard>());
    await render();

    expect(text('loading')).toBe('Loading the control library…');
    expect(page.querySelector('.split')).toBeNull();
  });

  it('shows a message when the dashboard cannot be loaded', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();

    expect(text('load-error')).toBe('The control library could not be loaded. Try again later.');
    expect(page.querySelector('.split')).toBeNull();
  });

  describe('creating a group', () => {
    it('opens the dialog from the + button and focuses the reference', async () => {
      await render();
      expect(dialog('group-dialog').open).toBe(false);

      await click('add-group');

      expect(dialog('group-dialog').open).toBe(true);
      expect(document.activeElement).toBe(page.querySelector('#control-group-ref'));
      expect(Array.from(dialog('group-dialog').querySelectorAll('option')).map((option) => option.value)).toEqual(['', 'g-ac', 'g-ac1', 'g-ia']);
    });

    it('creates the group, closes the dialog, confirms, reloads and selects it', async () => {
      await render();

      await submitGroup();

      expect(createGroup).toHaveBeenCalledWith({ parentGroupId: null, groupRef: 'SC', title: 'System and Communications Protection' });
      expect(dialog('group-dialog').open).toBe(false);
      expect(show).toHaveBeenCalledWith('Control group created');
      expect(get).toHaveBeenCalledTimes(2);
      expect(navigate).toHaveBeenCalledWith(['/control-library', 'g-sc']);
    });

    it('stays on the selected group when the new id is unknown', async () => {
      createGroup.mockReturnValue(of(null));
      await render();

      await submitGroup();

      expect(show).toHaveBeenCalledWith('Control group created');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('keeps the dialog open and shows the server message for a duplicate reference', async () => {
      const detail = "A control group with ref 'AC' already exists";
      createGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
      await render();

      await submitGroup('AC');

      expect(dialog('group-dialog').open).toBe(true);
      expect(text('create-error')).toBe(detail);
      expect(show).not.toHaveBeenCalled();
    });

    it('falls back to a default message for a duplicate without detail', async () => {
      createGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
      await render();

      await submitGroup('AC');

      expect(text('create-error')).toBe('A control group with this reference already exists.');
    });

    it('shows the field errors the server returns', async () => {
      createGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { title: 'must not be blank' } } })));
      await render();

      await submitGroup();

      expect(text('title-error')).toBe('must not be blank');
      expect(text('create-error')).toBe('Check the highlighted fields.');
    });

    it('explains when the parent group no longer exists and reloads', async () => {
      createGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();

      await submitGroup();

      expect(text('create-error')).toBe('The parent group no longer exists.');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('explains other failures', async () => {
      createGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();

      await submitGroup();

      expect(text('create-error')).toBe('The control group could not be created. Try again later.');
    });

    it('closes on cancel and clears earlier errors when reopened', async () => {
      createGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();
      await submitGroup();

      dialog('group-dialog').querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
      await settle();
      expect(dialog('group-dialog').open).toBe(false);

      await click('add-group');
      expect(dialog('group-dialog').querySelector('[data-testid="create-error"]')).toBeNull();
      expect(page.querySelector<HTMLInputElement>('#control-group-ref')!.value).toBe('');
    });
  });

  describe('creating a control', () => {
    it('opens the dialog for the selected group with its controls as possible parents', async () => {
      await render();

      await click('add-control');

      expect(dialog('control-dialog').open).toBe(true);
      expect(text('control-form-sub')).toBe('In AC · Access Control.');
      expect(Array.from(dialog('control-dialog').querySelectorAll('option')).map((option) => option.value)).toEqual(['', 'c-ac2', 'c-ac6', 'c-ac61']);
      expect(document.activeElement).toBe(page.querySelector('#control-ref'));
    });

    it('creates the control in the selected group, closes the dialog, confirms and reloads', async () => {
      await render();

      await submitControl('AC-17', 'Remote Access', 'Establish usage restrictions.');

      expect(createControl).toHaveBeenCalledWith({
        groupId: 'g-ac',
        parentControlId: null,
        controlRef: 'AC-17',
        title: 'Remote Access',
        statement: 'Establish usage restrictions.',
      });
      expect(dialog('control-dialog').open).toBe(false);
      expect(show).toHaveBeenCalledWith('Control created');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('creates an ungrouped control from the ungrouped entry', async () => {
      get.mockReturnValue(dashboardOf([ia], [loose]));
      await render('ungrouped');

      await submitControl('PM-2');

      expect(text('control-form-sub')).toBe('Not in a group.');
      expect(createControl).toHaveBeenCalledWith({ groupId: null, parentControlId: null, controlRef: 'PM-2', title: 'Remote Access', statement: null });
    });

    it('offers no + for an unknown group', async () => {
      await render('00000000-0000-4000-8000-000000000000');

      expect(page.querySelector('[data-testid="add-control"]')).toBeNull();
    });

    it('shows the server message for a duplicate reference', async () => {
      const detail = "A control with ref 'AC-2' already exists";
      createControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
      await render();

      await submitControl('AC-2');

      expect(dialog('control-dialog').open).toBe(true);
      expect(dialog('control-dialog').querySelector('[data-testid="create-error"]')?.textContent?.trim()).toBe(detail);
    });

    it('falls back to default messages', async () => {
      createControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
      await render();
      await submitControl('AC-2');
      expect(dialog('control-dialog').querySelector('[data-testid="create-error"]')?.textContent?.trim()).toBe(
        'A control with this reference already exists.',
      );

      createControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      dialog('control-dialog').querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
      expect(dialog('control-dialog').querySelector('[data-testid="create-error"]')?.textContent?.trim()).toBe(
        'The group or the control it enhances no longer exists.',
      );

      createControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      dialog('control-dialog').querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
      expect(dialog('control-dialog').querySelector('[data-testid="create-error"]')?.textContent?.trim()).toBe(
        'The control could not be created. Try again later.',
      );
    });

    it('closes on cancel', async () => {
      await render();
      await click('add-control');

      dialog('control-dialog').querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
      await settle();

      expect(dialog('control-dialog').open).toBe(false);
    });
  });

  describe('editing a group', () => {
    it('opens the form with the current values and without the group itself and its descendants as parents', async () => {
      await render();

      await click('edit-group-AC');

      expect(dialog('group-dialog').open).toBe(true);
      expect(dialog('group-dialog').querySelector('h2')?.textContent?.trim()).toBe('Edit control group');
      expect(dialog('group-dialog').querySelector('button[type="submit"]')?.textContent?.trim()).toBe('Save');
      expect(options('group-dialog', 'parentGroupId')).toEqual(['', 'g-ia']);
      expect(value('group-dialog', 'parentGroupId')).toBe('');
      expect(value('group-dialog', 'groupRef')).toBe('AC');
      expect(value('group-dialog', 'title')).toBe('Access Control');
      expect(document.activeElement).toBe(page.querySelector('#control-group-ref'));
    });

    it('prefills the parent of a nested group', async () => {
      await render();

      await click('edit-group-AC.1');

      expect(options('group-dialog', 'parentGroupId')).toEqual(['', 'g-ac', 'g-ia']);
      expect(value('group-dialog', 'parentGroupId')).toBe('g-ac');
    });

    it('saves every field, closes the dialog, confirms and reloads', async () => {
      await render();
      await click('edit-group-AC.1');
      choose('group-dialog', 'parentGroupId', 'g-ia');
      type('group-dialog', 'title', 'Account rules');

      await submit('group-dialog');

      expect(updateGroup).toHaveBeenCalledWith('g-ac1', { parentGroupId: 'g-ia', groupRef: 'AC.1', title: 'Account rules' });
      expect(createGroup).not.toHaveBeenCalled();
      expect(dialog('group-dialog').open).toBe(false);
      expect(show).toHaveBeenCalledWith('Control group saved');
      expect(get).toHaveBeenCalledTimes(2);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('sends a cleared parent as null', async () => {
      await render();
      await click('edit-group-AC.1');
      choose('group-dialog', 'parentGroupId', '');

      await submit('group-dialog');

      expect(updateGroup).toHaveBeenCalledWith('g-ac1', { parentGroupId: null, groupRef: 'AC.1', title: 'Account policies' });
    });

    it('shows the server message for a parent loop', async () => {
      const detail = 'A control group cannot be moved under itself or one of its child groups';
      updateGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { detail } })));
      await render();
      await click('edit-group-AC.1');

      await submit('group-dialog');

      expect(dialog('group-dialog').open).toBe(true);
      expect(formError('group-dialog')).toBe(detail);
      expect(show).not.toHaveBeenCalled();
    });

    it('shows field errors, duplicates and other failures in the form', async () => {
      await render();
      await click('edit-group-AC.1');

      updateGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { groupRef: 'must not be blank' } } })));
      await submit('group-dialog');
      expect(text('groupRef-error')).toBe('must not be blank');
      expect(formError('group-dialog')).toBe('Check the highlighted fields.');
      type('group-dialog', 'groupRef', 'AC.1');

      updateGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
      await submit('group-dialog');
      expect(formError('group-dialog')).toBe('A control group with this reference already exists.');

      updateGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: {} })));
      await submit('group-dialog');
      expect(formError('group-dialog')).toBe('The control group could not be saved. Try again later.');

      updateGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await submit('group-dialog');
      expect(formError('group-dialog')).toBe('The control group could not be saved. Try again later.');
      expect(get).toHaveBeenCalledTimes(1);
    });

    it('explains when the group no longer exists and reloads', async () => {
      updateGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();
      await click('edit-group-AC.1');

      await submit('group-dialog');

      expect(formError('group-dialog')).toBe('The control group or its parent no longer exists. The library has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('opens an empty create form after an edit', async () => {
      await render();
      await click('edit-group-AC');
      await click('add-group');

      expect(dialog('group-dialog').querySelector('h2')?.textContent?.trim()).toBe('New control group');
      expect(value('group-dialog', 'groupRef')).toBe('');
      expect(options('group-dialog', 'parentGroupId')).toEqual(['', 'g-ac', 'g-ac1', 'g-ia']);
    });
  });

  describe('editing a control', () => {
    it('opens the form with the current values and without the control itself as a parent', async () => {
      await render();

      await click('edit-control-AC-6(1)');

      expect(dialog('control-dialog').open).toBe(true);
      expect(dialog('control-dialog').querySelector('h2')?.textContent?.trim()).toBe('Edit control');
      expect(dialog('control-dialog').querySelector('button[type="submit"]')?.textContent?.trim()).toBe('Save');
      expect(options('control-dialog', 'groupId')).toEqual(['', 'g-ac', 'g-ac1', 'g-ia']);
      expect(value('control-dialog', 'groupId')).toBe('g-ac');
      expect(options('control-dialog', 'parentControlId')).toEqual(['', 'c-ac2', 'c-ac6']);
      expect(value('control-dialog', 'parentControlId')).toBe('c-ac6');
      expect(value('control-dialog', 'controlRef')).toBe('AC-6(1)');
      expect(value('control-dialog', 'statement')).toBe('Authorize Access to Security Functions statement');
    });

    it('does not offer the enhancements of the control as its parent', async () => {
      await render();

      await click('edit-control-AC-6');

      expect(options('control-dialog', 'parentControlId')).toEqual(['', 'c-ac2']);
      expect(value('control-dialog', 'parentControlId')).toBe('');
    });

    it('moves the control to another group, clearing the parent that is not in it', async () => {
      await render();
      await click('edit-control-AC-6(1)');

      choose('control-dialog', 'groupId', 'g-ia');
      await settle();
      expect(options('control-dialog', 'parentControlId')).toEqual(['', 'c-ia2']);
      expect(value('control-dialog', 'parentControlId')).toBe('');
      type('control-dialog', 'statement', '');
      await submit('control-dialog');

      expect(updateControl).toHaveBeenCalledWith('c-ac61', {
        groupId: 'g-ia',
        parentControlId: null,
        controlRef: 'AC-6(1)',
        title: 'Authorize Access to Security Functions',
        statement: null,
      });
      expect(createControl).not.toHaveBeenCalled();
      expect(dialog('control-dialog').open).toBe(false);
      expect(show).toHaveBeenCalledWith('Control saved');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('takes a control out of its group', async () => {
      get.mockReturnValue(dashboardOf([ac, ia], [loose]));
      await render();
      await click('edit-control-AC-2');

      choose('control-dialog', 'groupId', '');
      await settle();
      expect(options('control-dialog', 'parentControlId')).toEqual(['', 'c-pm1']);
      await submit('control-dialog');

      expect(updateControl).toHaveBeenCalledWith('c-ac2', expect.objectContaining({ groupId: null, parentControlId: null }));
    });

    it('offers the ungrouped controls when editing an ungrouped control', async () => {
      get.mockReturnValue(dashboardOf([ia], [loose, control('c-pm2', 'PM-2', 'Senior Officer')]));
      await render('ungrouped');

      await click('edit-control-PM-2');

      expect(value('control-dialog', 'groupId')).toBe('');
      expect(options('control-dialog', 'parentControlId')).toEqual(['', 'c-pm1']);
    });

    it('shows the server message for a parent loop', async () => {
      const detail = 'A control cannot enhance itself or one of its enhancements';
      updateControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { detail } })));
      await render();
      await click('edit-control-AC-2');

      await submit('control-dialog');

      expect(dialog('control-dialog').open).toBe(true);
      expect(formError('control-dialog')).toBe(detail);
    });

    it('explains duplicates, missing controls and other failures', async () => {
      await render();
      await click('edit-control-AC-2');

      updateControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
      await submit('control-dialog');
      expect(formError('control-dialog')).toBe('A control with this reference already exists.');

      updateControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await submit('control-dialog');
      expect(formError('control-dialog')).toBe('The control could not be saved. Try again later.');
      expect(get).toHaveBeenCalledTimes(1);

      updateControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await submit('control-dialog');
      expect(formError('control-dialog')).toBe('The control, its group or the control it enhances no longer exists. The library has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('opens the create form for the selected group after an edit', async () => {
      await render();
      await click('edit-control-AC-6(1)');
      await click('add-control');

      expect(text('control-form-sub')).toBe('In AC · Access Control.');
      expect(dialog('control-dialog').querySelector('select[name="groupId"]')).toBeNull();
      expect(value('control-dialog', 'controlRef')).toBe('');
      expect(options('control-dialog', 'parentControlId')).toEqual(['', 'c-ac2', 'c-ac6', 'c-ac61']);
    });
  });

  describe('deleting', () => {
    it('explains that a group with child groups and controls cannot be deleted yet', async () => {
      await render();

      await click('delete-group-AC');

      expect(dialog('delete-dialog').open).toBe(true);
      expect(page.querySelector('#library-delete-title')?.textContent?.trim()).toBe('Delete control group?');
      expect(text('library-delete-blocked')).toBe('It has 1 child group and 3 controls. Delete them first, then delete this group.');
      expect(page.querySelector('[data-testid="confirm-library-delete"]')).toBeNull();
    });

    it('explains a group with one control', async () => {
      await render();

      await click('delete-group-IA');

      expect(text('library-delete-blocked')).toBe('It has 1 control. Delete it first, then delete this group.');
    });

    it('deletes an empty group, confirms, reloads and leaves it when it was selected', async () => {
      await render('g-ac1');
      get.mockReturnValue(dashboardOf([{ ...ac, children: [] }, ia]));

      await click('delete-group-AC.1');
      expect(text('library-delete-text')).toBe('AC.1 Account policies will be removed from the control library. This cannot be undone.');
      await click('confirm-library-delete');

      expect(deleteGroup).toHaveBeenCalledWith('g-ac1');
      expect(dialog('delete-dialog').open).toBe(false);
      expect(show).toHaveBeenCalledWith('Control group deleted');
      expect(get).toHaveBeenCalledTimes(2);
      expect(navigate).toHaveBeenCalledWith(['/control-library']);
    });

    it('stays on the selected group when another group is deleted', async () => {
      await render();

      await click('delete-group-AC.1');
      await click('confirm-library-delete');

      expect(deleteGroup).toHaveBeenCalledWith('g-ac1');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('explains that a control with enhancements cannot be deleted yet', async () => {
      await render();

      await click('delete-control-AC-6');

      expect(page.querySelector('#library-delete-title')?.textContent?.trim()).toBe('Delete control?');
      expect(text('library-delete-blocked')).toBe('It has 1 enhancement. Delete it first, then delete this control.');
    });

    it('explains that a control with mapped requirements cannot be deleted yet', async () => {
      get.mockReturnValue(dashboardOf([{ ...ac, controls: [{ ...ac2, mappedRequirements: [mapped('m-1'), mapped('m-2')] }] }, ia]));
      await render();

      await click('delete-control-AC-2');

      expect(text('library-delete-blocked')).toBe('It has 2 mapped requirements. Remove them first, then delete this control.');
      expect(page.querySelector('[data-testid="confirm-library-delete"]')).toBeNull();
      expect(text('cancel-library-delete')).toBe('Close');
    });

    it('explains a control with an enhancement and a mapped requirement', async () => {
      get.mockReturnValue(dashboardOf([{ ...ac, controls: [{ ...ac6, mappedRequirements: [mapped('m-1')] }] }, ia]));
      await render();

      await click('delete-control-AC-6');

      expect(text('library-delete-blocked')).toBe('It has 1 enhancement and 1 mapped requirement. Remove them first, then delete this control.');
    });

    it('deletes a control, confirms and reloads', async () => {
      await render();

      await click('delete-control-AC-6(1)');
      await click('confirm-library-delete');

      expect(deleteControl).toHaveBeenCalledWith('c-ac61');
      expect(show).toHaveBeenCalledWith('Control deleted');
      expect(get).toHaveBeenCalledTimes(2);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('shows the server 409, reloads and switches to the explanation', async () => {
      const detail = 'Control c-ac2 still has enhancements';
      deleteControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
      await render();
      get.mockReturnValue(dashboardOf([{ ...ac, controls: [{ ...ac2, enhancements: [ac61] }] }, ia]));

      await click('delete-control-AC-2');
      await click('confirm-library-delete');

      expect(dialog('delete-dialog').open).toBe(true);
      expect(text('library-delete-error')).toBe(detail);
      expect(get).toHaveBeenCalledTimes(2);
      expect(text('library-delete-blocked')).toBe('It has 1 enhancement. Delete it first, then delete this control.');
    });

    it('falls back to default 409 messages', async () => {
      deleteControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
      deleteGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
      await render();

      await click('delete-control-AC-2');
      await click('confirm-library-delete');
      expect(text('library-delete-error')).toBe('This control has enhancements or mapped requirements. Remove them first.');
      await click('cancel-library-delete');

      await click('delete-group-AC.1');
      await click('confirm-library-delete');
      expect(text('library-delete-error')).toBe('This control group has child groups or controls. Delete them first.');
    });

    it('refreshes and explains when it no longer exists', async () => {
      deleteGroup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();

      await click('delete-group-AC.1');
      await click('confirm-library-delete');

      expect(text('library-delete-error')).toBe('This control group no longer exists. The library has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
      expect(show).not.toHaveBeenCalled();
    });

    it('explains other failures and keeps the dialog open', async () => {
      deleteControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();

      await click('delete-control-AC-2');
      await click('confirm-library-delete');

      expect(dialog('delete-dialog').open).toBe(true);
      expect(text('library-delete-error')).toBe('The control could not be deleted. Try again later.');
      expect(get).toHaveBeenCalledTimes(1);
    });

    it('closes on cancel without deleting and clears the error next time', async () => {
      deleteControl.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();
      await click('delete-control-AC-2');
      await click('confirm-library-delete');

      await click('cancel-library-delete');
      expect(dialog('delete-dialog').open).toBe(false);

      await click('delete-control-AC-2');
      expect(page.querySelector('[data-testid="library-delete-error"]')).toBeNull();
      expect(deleteControl).toHaveBeenCalledTimes(1);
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

    it('approves a pending control from the table, then confirms and reloads', async () => {
      get.mockReturnValue(dashboardOf([{ ...ac, controls: [{ ...ac2, status: 'PENDING' }, ac6] }, ia]));
      await render('g-ac');

      await press('[data-testid="control-AC-2"]', 'review-approve');
      expect(reviewDialog().open).toBe(true);
      expect(page.querySelector('#review-title')?.textContent?.trim()).toBe('Approve control');
      expect(text('review-subject')).toBe('AC-2 Account Management');
      await submitReview('Reviewed with the owner.');

      expect(review).toHaveBeenCalledWith('control', 'c-ac2', { status: 'APPROVED', comment: 'Reviewed with the owner.' });
      expect(show).toHaveBeenCalledWith('Control approved');
      expect(get).toHaveBeenCalledTimes(2);
      expect(reviewDialog().open).toBe(false);
    });

    it('shows a 409 in the dialog and reloads', async () => {
      review.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail: 'Control c-ac2 is already REJECTED.' } })));
      get.mockReturnValue(dashboardOf([{ ...ac, controls: [{ ...ac2, status: 'PENDING' }, ac6] }, ia]));
      await render('g-ac');

      await press('[data-testid="control-AC-2"]', 'review-reject');
      await submitReview();

      expect(reviewDialog().open).toBe(true);
      expect(text('review-error')).toBe('Control c-ac2 is already REJECTED.');
      expect(get).toHaveBeenCalledTimes(2);
      expect(show).not.toHaveBeenCalled();
    });

    it('explains a 404 and reloads, and other failures without reloading', async () => {
      get.mockReturnValue(dashboardOf([{ ...ac, controls: [{ ...ac2, status: 'PENDING' }, ac6] }, ia]));
      review.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render('g-ac');

      await press('[data-testid="control-AC-2"]', 'review-approve');
      await submitReview();
      expect(text('review-error')).toBe('This control no longer exists. The page has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);

      review.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await submitReview();
      expect(text('review-error')).toBe('The review could not be saved. Try again later.');
      expect(get).toHaveBeenCalledTimes(2);

      await press('[data-testid="review-dialog"]', 'review-cancel');
      expect(reviewDialog().open).toBe(false);
    });
  });
});
