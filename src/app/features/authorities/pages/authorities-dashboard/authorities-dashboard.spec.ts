import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { polyfillDialog } from '../../../../../testing/dialog';
import { Dashboard, DashboardAuthority, DashboardFramework } from '../../../../core/dashboard/dashboard';
import { DashboardApi } from '../../../../core/dashboard/dashboard-api';
import { Notifications } from '../../../../core/notifications/notifications';
import { AuthorityApi } from '../../data-access/authority-api';
import { CreateAuthorityRequest, UpdateAuthorityRequest } from '../../models/authority';
import { AuthoritiesDashboard } from './authorities-dashboard';

describe('AuthoritiesDashboard', () => {
  const eba: DashboardAuthority = {
    id: '3f2c1a9e-7d4b-4e8a-9c1f-2b6d5e8a7c40',
    name: 'European Banking Authority',
    jurisdiction: 'EU',
    createdAt: '2026-10-01T10:15:30Z',
    enabled: true,
    createdBy: 'admin-console',
    frameworks: [],
  };
  const fca: DashboardAuthority = {
    ...eba,
    id: '9b1d2c3e-0000-4000-8000-000000000001',
    name: 'FCA',
    jurisdiction: 'UK',
    enabled: false,
  };

  const framework: DashboardFramework = {
    id: '7a6b5c4d-0000-4000-8000-000000000001',
    name: 'DORA',
    shortName: 'DORA',
    citation: null,
    enabled: true,
    createdAt: '2026-10-02T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 0, total: 0 },
    files: [],
  };

  function dashboardOf(...authorities: DashboardAuthority[]): Observable<Dashboard> {
    return of({ authorities, controlGroups: [], ungroupedControls: [] });
  }

  let get: ReturnType<typeof vi.fn<() => Observable<Dashboard>>>;
  let create: ReturnType<typeof vi.fn<(request: CreateAuthorityRequest) => Observable<void>>>;
  let update: ReturnType<typeof vi.fn<(id: string, request: UpdateAuthorityRequest) => Observable<void>>>;
  let remove: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let show: ReturnType<typeof vi.fn<(text: string) => void>>;
  let fixture: ComponentFixture<AuthoritiesDashboard>;
  let page: HTMLElement;

  async function render(): Promise<void> {
    fixture = TestBed.createComponent(AuthoritiesDashboard);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function type(field: string, value: string): void {
    const input = page.querySelector<HTMLInputElement>(`input[name="${field}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function openAndSubmit(name: string, jurisdiction: string): Promise<void> {
    page.querySelector<HTMLButtonElement>('[data-testid="add"]')!.click();
    await settle();
    type('name', name);
    type('jurisdiction', jurisdiction);
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();
  }

  function text(testId: string): string | undefined {
    return page.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim();
  }

  function dialog(): HTMLDialogElement {
    return page.querySelector<HTMLDialogElement>('[data-testid="create-dialog"]')!;
  }

  beforeAll(() => polyfillDialog());

  beforeEach(() => {
    get = vi.fn<() => Observable<Dashboard>>(() => dashboardOf(eba, fca));
    create = vi.fn<(request: CreateAuthorityRequest) => Observable<void>>(() => of(undefined));
    update = vi.fn<(id: string, request: UpdateAuthorityRequest) => Observable<void>>(() => of(undefined));
    remove = vi.fn<(id: string) => Observable<void>>(() => of(undefined));
    show = vi.fn<(text: string) => void>();
    TestBed.configureTestingModule({
      imports: [AuthoritiesDashboard],
      providers: [
        provideRouter([]),
        { provide: DashboardApi, useValue: { get } },
        { provide: AuthorityApi, useValue: { create, update, delete: remove } },
        { provide: Notifications, useValue: { show } },
      ],
    });
  });

  it('shows the page title, breadcrumb and the authorities in the table', async () => {
    await render();

    expect(page.querySelector('h1')?.textContent?.trim()).toBe('Regulatory authorities');
    expect(page.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('Authorities');
    expect(Array.from(page.querySelectorAll('tbody .name')).map((cell) => cell.textContent?.trim())).toEqual([
      'European Banking Authority',
      'FCA',
    ]);
  });

  it('shows how many authorities there are and how many are enabled', async () => {
    await render();

    expect(text('count')).toBe('2 authorities');
    expect(text('enabled-count')).toBe('1 enabled');
  });

  it('uses the singular for one authority', async () => {
    get.mockReturnValue(dashboardOf(eba));
    await render();

    expect(text('count')).toBe('1 authority');
  });

  it('keeps the create dialog closed until the + button is pressed', async () => {
    await render();
    expect(dialog().open).toBe(false);

    page.querySelector<HTMLButtonElement>('[data-testid="add"]')!.click();
    await settle();

    expect(dialog().open).toBe(true);
    expect(document.activeElement).toBe(page.querySelector('#authority-name'));
  });

  it('creates the authority, closes the dialog, confirms and reloads the list', async () => {
    await render();
    get.mockReturnValue(dashboardOf(eba, fca, { ...eba, id: 'new', name: 'ESMA' }));

    await openAndSubmit('ESMA', 'EU');

    expect(create).toHaveBeenCalledWith({ name: 'ESMA', jurisdiction: 'EU' });
    expect(dialog().open).toBe(false);
    expect(show).toHaveBeenCalledWith('Authority created');
    expect(get).toHaveBeenCalledTimes(2);
    expect(text('count')).toBe('3 authorities');
  });

  it('keeps the dialog open and shows the server message for a duplicate name', async () => {
    create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { detail: "An authority named 'EBA' already exists" },
          }),
      ),
    );
    await render();

    await openAndSubmit('EBA', 'EU');

    expect(dialog().open).toBe(true);
    expect(text('create-error')).toBe("An authority named 'EBA' already exists");
    expect(show).not.toHaveBeenCalled();
  });

  it('falls back to a default message for a duplicate without detail', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
    await render();

    await openAndSubmit('EBA', 'EU');

    expect(text('create-error')).toBe('An authority with this name already exists.');
  });

  it('shows the field errors the server returns', async () => {
    create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { errors: { jurisdiction: 'must not be blank' } },
          }),
      ),
    );
    await render();

    await openAndSubmit('EBA', 'EU');

    expect(text('jurisdiction-error')).toBe('must not be blank');
    expect(text('create-error')).toBe('Check the highlighted fields.');
  });

  it('explains other create failures', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();

    await openAndSubmit('EBA', 'EU');

    expect(text('create-error')).toBe('The authority could not be created. Try again later.');
  });

  it('closes the dialog on cancel and clears earlier errors when reopened', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();
    await openAndSubmit('EBA', 'EU');

    page.querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
    await settle();
    expect(dialog().open).toBe(false);

    page.querySelector<HTMLButtonElement>('[data-testid="add"]')!.click();
    await settle();
    expect(page.querySelector('[data-testid="create-error"]')).toBeNull();
    expect(page.querySelector<HTMLInputElement>('#authority-name')!.value).toBe('');
  });

  function deleteDialog(): HTMLDialogElement {
    return page.querySelector<HTMLDialogElement>('[data-testid="delete-dialog"]')!;
  }

  async function askToDeleteFca(): Promise<void> {
    page.querySelector<HTMLButtonElement>('[data-testid="delete-9b1d2c3e"]')!.click();
    await settle();
  }

  async function confirmDelete(): Promise<void> {
    page.querySelector<HTMLButtonElement>('[data-testid="confirm-delete"]')!.click();
    await settle();
  }

  it('asks for confirmation before deleting', async () => {
    await render();
    expect(deleteDialog().open).toBe(false);

    await askToDeleteFca();

    expect(deleteDialog().open).toBe(true);
    expect(text('delete-text')).toContain('FCA will be removed from the regulatory database');
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes the authority, closes the dialog, confirms and reloads the list', async () => {
    await render();
    get.mockReturnValue(dashboardOf(eba));
    await askToDeleteFca();

    await confirmDelete();

    expect(remove).toHaveBeenCalledWith(fca.id);
    expect(deleteDialog().open).toBe(false);
    expect(show).toHaveBeenCalledWith('Authority deleted');
    expect(get).toHaveBeenCalledTimes(2);
    expect(text('count')).toBe('1 authority');
  });

  it('refreshes the list and explains when the authority no longer exists', async () => {
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await render();
    await askToDeleteFca();

    await confirmDelete();

    expect(deleteDialog().open).toBe(true);
    expect(text('delete-error')).toBe('This authority no longer exists. The list has been refreshed.');
    expect(get).toHaveBeenCalledTimes(2);
    expect(show).not.toHaveBeenCalled();
  });

  it('shows the server message and refreshes the list when the authority still has frameworks', async () => {
    remove.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { detail: `Authority ${fca.id} has frameworks. Delete them first.` },
          }),
      ),
    );
    await render();
    get.mockReturnValue(dashboardOf(eba, { ...fca, frameworks: [framework] }));
    await askToDeleteFca();

    await confirmDelete();

    expect(deleteDialog().open).toBe(true);
    expect(text('delete-error')).toBe(`Authority ${fca.id} has frameworks. Delete them first.`);
    expect(get).toHaveBeenCalledTimes(2);
    expect(text('delete-blocked')).toBe('It has 1 framework. Delete it first, then delete this authority.');
    expect(page.querySelector('[data-testid="confirm-delete"]')).toBeNull();
  });

  it('falls back to a default message for a 409 without detail', async () => {
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
    await render();
    await askToDeleteFca();

    await confirmDelete();

    expect(text('delete-error')).toBe('This authority has frameworks. Delete them first.');
  });

  it('explains before deleting that an authority with frameworks cannot be deleted yet', async () => {
    get.mockReturnValue(dashboardOf(eba, { ...fca, frameworks: [framework] }));
    await render();

    await askToDeleteFca();

    expect(text('delete-blocked')).toBe('It has 1 framework. Delete it first, then delete this authority.');
    expect(page.querySelector('[data-testid="confirm-delete"]')).toBeNull();
  });

  it('loads the dashboard once and keeps the table while it reloads', async () => {
    await render();
    get.mockReturnValue(new Subject<Dashboard>());

    await openAndSubmit('ESMA', 'EU');

    expect(get).toHaveBeenCalledTimes(2);
    expect(page.querySelector('[data-testid="loading"]')).toBeNull();
    expect(text('count')).toBe('2 authorities');
  });

  it('explains other delete failures and keeps the dialog open', async () => {
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();
    await askToDeleteFca();

    await confirmDelete();

    expect(deleteDialog().open).toBe(true);
    expect(text('delete-error')).toBe('The authority could not be deleted. Try again later.');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('closes the delete dialog on cancel without deleting', async () => {
    await render();
    await askToDeleteFca();

    page.querySelector<HTMLButtonElement>('[data-testid="cancel-delete"]')!.click();
    await settle();

    expect(deleteDialog().open).toBe(false);
    expect(remove).not.toHaveBeenCalled();
  });

  it('clears an earlier delete error when asked to delete again', async () => {
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();
    await askToDeleteFca();
    await confirmDelete();
    page.querySelector<HTMLButtonElement>('[data-testid="cancel-delete"]')!.click();
    await settle();

    await askToDeleteFca();

    expect(page.querySelector('[data-testid="delete-error"]')).toBeNull();
  });

  it('shows a message when the list cannot be loaded', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();

    expect(text('load-error')).toBe('The authorities could not be loaded. Try again later.');
  });

  describe('editing an authority', () => {
    async function openEditFca(): Promise<void> {
      page.querySelector<HTMLButtonElement>('[data-testid="edit-9b1d2c3e"]')!.click();
      await settle();
    }

    async function submitForm(): Promise<void> {
      page.querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
    }

    it('opens the form prefilled with the authority and its status', async () => {
      await render();

      await openEditFca();

      expect(dialog().open).toBe(true);
      expect(page.querySelector('#create-title')?.textContent?.trim()).toBe('Edit authority');
      expect(page.querySelector<HTMLInputElement>('#authority-name')!.value).toBe('FCA');
      expect(page.querySelector<HTMLInputElement>('#authority-jurisdiction')!.value).toBe('UK');
      expect(page.querySelector<HTMLInputElement>('[data-testid="enabled"]')!.checked).toBe(false);
      expect(document.activeElement).toBe(page.querySelector('#authority-name'));
    });

    it('saves every field, closes the dialog, confirms and reloads the status', async () => {
      await render();
      get.mockReturnValue(dashboardOf(eba, { ...fca, name: 'Financial Conduct Authority', enabled: true }));
      await openEditFca();
      type('name', 'Financial Conduct Authority');
      page.querySelector<HTMLInputElement>('[data-testid="enabled"]')!.click();

      await submitForm();

      expect(update).toHaveBeenCalledWith(fca.id, { name: 'Financial Conduct Authority', jurisdiction: 'UK', enabled: true });
      expect(create).not.toHaveBeenCalled();
      expect(dialog().open).toBe(false);
      expect(show).toHaveBeenCalledWith('Authority saved');
      expect(get).toHaveBeenCalledTimes(2);
      expect(text('enabled-count')).toBe('2 enabled');
    });

    it('shows the server message for a duplicate name in the form', async () => {
      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail: "An authority named 'EBA' already exists" } })));
      await render();
      await openEditFca();

      await submitForm();

      expect(dialog().open).toBe(true);
      expect(text('create-error')).toBe("An authority named 'EBA' already exists");
      expect(show).not.toHaveBeenCalled();
    });

    it('shows the field errors the server returns', async () => {
      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { name: 'must not be blank' } } })));
      await render();
      await openEditFca();

      await submitForm();

      expect(text('name-error')).toBe('must not be blank');
      expect(text('create-error')).toBe('Check the highlighted fields.');
    });

    it('explains and reloads when the authority no longer exists', async () => {
      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();
      await openEditFca();

      await submitForm();

      expect(text('create-error')).toBe('This authority no longer exists. The list has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('explains other save failures', async () => {
      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();
      await openEditFca();

      await submitForm();

      expect(text('create-error')).toBe('The authority could not be saved. Try again later.');
      expect(get).toHaveBeenCalledTimes(1);
    });

    it('opens an empty New authority form after an edit', async () => {
      await render();
      await openEditFca();
      page.querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
      await settle();

      page.querySelector<HTMLButtonElement>('[data-testid="add"]')!.click();
      await settle();

      expect(page.querySelector('#create-title')?.textContent?.trim()).toBe('New authority');
      expect(page.querySelector<HTMLInputElement>('#authority-name')!.value).toBe('');
      expect(page.querySelector('[data-testid="enabled"]')).toBeNull();
    });
  });
});
