import type { MockInstance } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { polyfillDialog } from '../../../../../testing/dialog';
import { Dashboard, DashboardControl, DashboardControlGroup } from '../../../../core/dashboard/dashboard';
import { DashboardApi } from '../../../../core/dashboard/dashboard-api';
import { Notifications } from '../../../../core/notifications/notifications';
import { ControlApi } from '../../data-access/control-api';
import { ControlGroupApi } from '../../data-access/control-group-api';
import { CreateControlRequest } from '../../models/control';
import { CreateControlGroupRequest } from '../../models/control-group';
import { ControlLibraryPage } from './control-library-page';

describe('ControlLibraryPage', () => {
  const control = (id: string, controlRef: string, title: string, enhancements: DashboardControl[] = []): DashboardControl => ({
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

  function dashboardOf(controlGroups: DashboardControlGroup[], ungroupedControls: DashboardControl[] = []): Observable<Dashboard> {
    return of({ authorities: [], controlGroups, ungroupedControls });
  }

  let get: ReturnType<typeof vi.fn<() => Observable<Dashboard>>>;
  let createGroup: ReturnType<typeof vi.fn<(request: CreateControlGroupRequest) => Observable<string | null>>>;
  let deleteGroup: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let createControl: ReturnType<typeof vi.fn<(request: CreateControlRequest) => Observable<void>>>;
  let deleteControl: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let show: ReturnType<typeof vi.fn<(text: string) => void>>;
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

  function refs(): string[] {
    return Array.from(page.querySelectorAll('tbody .tag')).map((tag) => tag.textContent!.trim());
  }

  beforeAll(() => polyfillDialog());

  beforeEach(() => {
    get = vi.fn<() => Observable<Dashboard>>(() => dashboardOf([ac, ia]));
    createGroup = vi.fn<(request: CreateControlGroupRequest) => Observable<string | null>>(() => of('g-sc'));
    deleteGroup = vi.fn<(id: string) => Observable<void>>(() => of(undefined));
    createControl = vi.fn<(request: CreateControlRequest) => Observable<void>>(() => of(undefined));
    deleteControl = vi.fn<(id: string) => Observable<void>>(() => of(undefined));
    show = vi.fn<(text: string) => void>();
    TestBed.configureTestingModule({
      imports: [ControlLibraryPage],
      providers: [
        provideRouter([]),
        { provide: DashboardApi, useValue: { get } },
        { provide: ControlGroupApi, useValue: { create: createGroup, delete: deleteGroup } },
        { provide: ControlApi, useValue: { create: createControl, delete: deleteControl } },
        { provide: Notifications, useValue: { show } },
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
      expect(text('library-delete-error')).toBe('This control has enhancements. Delete them first.');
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
});
