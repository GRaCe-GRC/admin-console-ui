import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { Dashboard, DashboardControl, DashboardControlGroup } from '../../../../core/dashboard/dashboard';
import { DashboardApi } from '../../../../core/dashboard/dashboard-api';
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

  function refs(): string[] {
    return Array.from(page.querySelectorAll('tbody .tag')).map((tag) => tag.textContent!.trim());
  }

  beforeEach(() => {
    get = vi.fn<() => Observable<Dashboard>>(() => dashboardOf([ac, ia]));
    TestBed.configureTestingModule({
      imports: [ControlLibraryPage],
      providers: [provideRouter([]), { provide: DashboardApi, useValue: { get } }],
    });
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
    expect(text('controls-empty')).toBe('This group has no controls yet.');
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

    expect(text('groups-empty')).toBe('No control groups yet.');
    expect(text('controls-title')).toBe('Controls');
    expect(text('controls-empty')).toBe('There are no controls yet.');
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
});
