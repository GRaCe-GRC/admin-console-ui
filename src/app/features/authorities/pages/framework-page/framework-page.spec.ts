import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { polyfillDialog } from '../../../../../testing/dialog';
import { chooseFile, fileOf } from '../../../../../testing/file-input';
import { Dashboard, DashboardAuthority, DashboardFile, DashboardFramework, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { DashboardApi } from '../../../../core/dashboard/dashboard-api';
import { Notifications } from '../../../../core/notifications/notifications';
import { FileApi } from '../../data-access/file-api';
import { CreateFileRequest, UpdateFileRequest } from '../../models/file';
import { FrameworkPage } from './framework-page';

describe('FrameworkPage', () => {
  const requirement: DashboardRequirement = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id: '1a2b3c4d-0000-4000-8000-000000000001',
    provisionRef: 'Art. 5',
    heading: 'Governance and organisation',
    text: null,
    createdAt: '2026-10-04T09:00:00Z',
    createdBy: 'admin-console',
    mappedControls: [],
    children: [],
  };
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
    coverage: { mapped: 1, total: 3 },
    requirements: [requirement],
  };
  const draft: DashboardFile = {
    ...lex,
    id: '6f5e4d3c-0000-4000-8000-000000000002',
    title: 'DORA draft',
    coverage: { mapped: 0, total: 0 },
    requirements: [],
  };
  const dora: DashboardFramework = {
    id: '7a6b5c4d-0000-4000-8000-000000000001',
    name: 'Digital Operational Resilience Act',
    shortName: 'DORA',
    citation: 'Regulation (EU) 2022/2554',
    enabled: true,
    createdAt: '2026-10-02T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 1, total: 4 },
    files: [lex, draft],
  };
  const eba: DashboardAuthority = {
    id: '3f2c1a9e-7d4b-4e8a-9c1f-2b6d5e8a7c40',
    name: 'European Banking Authority',
    jurisdiction: 'EU',
    enabled: true,
    createdAt: '2026-10-01T10:15:30Z',
    createdBy: 'admin-console',
    frameworks: [dora],
  };
  const esma: DashboardAuthority = { ...eba, id: '4a3b2c1d-0000-4000-8000-000000000009', name: 'ESMA', frameworks: [] };

  function dashboardOf(...frameworks: DashboardFramework[]): Observable<Dashboard> {
    return of({ authorities: [esma, { ...eba, frameworks }], controlGroups: [], ungroupedControls: [] });
  }

  let get: ReturnType<typeof vi.fn<() => Observable<Dashboard>>>;
  let create: ReturnType<typeof vi.fn<(request: CreateFileRequest) => Observable<void>>>;
  let update: ReturnType<typeof vi.fn<(id: string, request: UpdateFileRequest) => Observable<void>>>;
  let remove: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let upload: ReturnType<typeof vi.fn<(id: string, file: File) => Observable<number>>>;
  let show: ReturnType<typeof vi.fn<(text: string) => void>>;
  let fixture: ComponentFixture<FrameworkPage>;
  let page: HTMLElement;

  async function render(id = dora.id): Promise<void> {
    fixture = TestBed.createComponent(FrameworkPage);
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

  function type(field: string, value: string): void {
    const input = page.querySelector<HTMLInputElement>(`input[name="${field}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function openAndSubmit(title: string): Promise<void> {
    page.querySelector<HTMLButtonElement>('[data-testid="add"]')!.click();
    await settle();
    type('title', title);
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();
  }

  function dialog(testId: string): HTMLDialogElement {
    return page.querySelector<HTMLDialogElement>(`[data-testid="${testId}"]`)!;
  }

  async function askToDelete(file: DashboardFile): Promise<void> {
    page.querySelector<HTMLButtonElement>(`[data-testid="delete-${file.id.slice(0, 8)}"]`)!.click();
    await settle();
  }

  async function confirmDelete(): Promise<void> {
    page.querySelector<HTMLButtonElement>('[data-testid="confirm-file-delete"]')!.click();
    await settle();
  }

  beforeAll(() => polyfillDialog());

  beforeEach(() => {
    get = vi.fn<() => Observable<Dashboard>>(() => dashboardOf(dora));
    create = vi.fn<(request: CreateFileRequest) => Observable<void>>(() => of(undefined));
    update = vi.fn<(id: string, request: UpdateFileRequest) => Observable<void>>(() => of(undefined));
    remove = vi.fn<(id: string) => Observable<void>>(() => of(undefined));
    upload = vi.fn<(id: string, file: File) => Observable<number>>(() => of(100));
    show = vi.fn<(text: string) => void>();
    TestBed.configureTestingModule({
      imports: [FrameworkPage],
      providers: [
        provideRouter([]),
        { provide: DashboardApi, useValue: { get } },
        { provide: FileApi, useValue: { create, update, delete: remove, upload } },
        { provide: Notifications, useValue: { show } },
      ],
    });
  });

  it('shows the breadcrumb through the authority and the framework name', async () => {
    await render();

    const links = Array.from(page.querySelectorAll<HTMLAnchorElement>('.crumbs a'));
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Regulatory data', '/authorities'],
      ['European Banking Authority', `/authorities/${eba.id}`],
    ]);
    expect(text('crumb-current')).toBe('Digital Operational Resilience Act');
    expect(page.querySelector('h1')?.textContent?.trim()).toBe('Digital Operational Resilience Act');
  });

  it('shows the summary: short name, citation, status and the coverage across files as a big bar', async () => {
    await render();

    const items = Array.from(page.querySelectorAll('.summary > div')).map((item) => [
      item.querySelector('dt')?.textContent?.trim(),
      item.querySelector('dd')?.textContent?.replace(/\s+/g, ' ').trim(),
    ]);
    expect(items).toEqual([
      ['Short name', 'DORA'],
      ['Citation', 'Regulation (EU) 2022/2554'],
      ['Status', 'Enabled'],
      ['Coverage across files', '25% 1/4'],
    ]);
    expect(page.querySelector('.summary .pill')?.classList).toContain('on');
    expect(page.querySelector('.summary app-coverage-bar')?.classList).toContain('big');
  });

  it('shows a disabled framework without short name and citation', async () => {
    get.mockReturnValue(dashboardOf({ ...dora, enabled: false, shortName: null, citation: null }));
    await render();

    const values = Array.from(page.querySelectorAll('.summary dd')).map((item) => item.textContent?.trim());
    expect(values.slice(0, 3)).toEqual(['None', 'None', 'Disabled']);
    expect(page.querySelector('.summary .pill')?.classList).toContain('off');
  });

  it('lists the files of the framework', async () => {
    await render();

    expect(text('count')).toBe('2 files');
    expect(Array.from(page.querySelectorAll('tbody .name')).map((cell) => cell.textContent?.trim())).toEqual(['DORA (EUR-Lex)', 'DORA draft']);
  });

  it('uses the singular for one file', async () => {
    get.mockReturnValue(dashboardOf({ ...dora, files: [lex] }));
    await render();

    expect(text('count')).toBe('1 file');
  });

  it('shows the empty state when the framework has no files', async () => {
    get.mockReturnValue(dashboardOf({ ...dora, files: [] }));
    await render();

    expect(text('count')).toBe('0 files');
    expect(text('empty')).toBe('This framework has no files yet. Use the + button to add one.');
  });

  it('shows a friendly message for an unknown framework', async () => {
    await render('00000000-0000-4000-8000-000000000000');

    expect(text('not-found')).toContain('Framework not found');
    expect(page.querySelector('[data-testid="not-found"] a')?.getAttribute('href')).toBe('/authorities');
    expect(text('crumb-current')).toBe('Framework');
    expect(page.querySelector('[data-testid="crumb-authority"]')).toBeNull();
    expect(page.querySelector('[data-testid="summary"]')).toBeNull();
  });

  it('shows a loading message until the dashboard arrives', async () => {
    get.mockReturnValue(new Subject<Dashboard>());
    await render();

    expect(text('loading')).toBe('Loading the framework…');
    expect(page.querySelector('[data-testid="not-found"]')).toBeNull();
  });

  it('shows a message when the dashboard cannot be loaded', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();

    expect(text('load-error')).toBe('The framework could not be loaded. Try again later.');
    expect(page.querySelector('[data-testid="not-found"]')).toBeNull();
  });

  it('opens the create dialog from the + button and names the framework', async () => {
    await render();
    expect(dialog('create-dialog').open).toBe(false);

    page.querySelector<HTMLButtonElement>('[data-testid="add"]')!.click();
    await settle();

    expect(dialog('create-dialog').open).toBe(true);
    expect(dialog('create-dialog').textContent).toContain('A published version of Digital Operational Resilience Act.');
    expect(document.activeElement).toBe(page.querySelector('#file-title'));
  });

  it('creates the file for this framework, closes the dialog, confirms and reloads', async () => {
    await render();
    const added = { ...draft, id: '7a6b5c4d-0000-4000-8000-000000000003', title: 'DORA RTS' };
    get.mockReturnValue(dashboardOf({ ...dora, files: [lex, draft, added] }));

    await openAndSubmit('DORA RTS');

    expect(create).toHaveBeenCalledWith({ frameworkId: dora.id, title: 'DORA RTS', versionLabel: null, publicationDate: null, sourceUrl: null });
    expect(dialog('create-dialog').open).toBe(false);
    expect(show).toHaveBeenCalledWith('File created');
    expect(get).toHaveBeenCalledTimes(2);
    expect(text('count')).toBe('3 files');
  });

  it('shows the field errors the server returns', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { title: 'must not be blank' } } })));
    await render();

    await openAndSubmit('DORA');

    expect(dialog('create-dialog').open).toBe(true);
    expect(text('title-error')).toBe('must not be blank');
    expect(text('create-error')).toBe('Check the highlighted fields.');
    expect(show).not.toHaveBeenCalled();
  });

  it('explains when the framework no longer exists and reloads', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await render();

    await openAndSubmit('DORA');

    expect(text('create-error')).toBe('This framework no longer exists.');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('shows the server message for a conflict', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail: 'Framework is disabled' } })));
    await render();

    await openAndSubmit('DORA');

    expect(text('create-error')).toBe('Framework is disabled');
  });

  it('falls back to a default message for a conflict without detail', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
    await render();

    await openAndSubmit('DORA');

    expect(text('create-error')).toBe('The file could not be created.');
  });

  it('explains other create failures', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();

    await openAndSubmit('DORA');

    expect(text('create-error')).toBe('The file could not be created. Try again later.');
  });

  it('closes the create dialog on cancel and clears earlier errors when reopened', async () => {
    create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();
    await openAndSubmit('DORA');

    page.querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
    await settle();
    expect(dialog('create-dialog').open).toBe(false);

    page.querySelector<HTMLButtonElement>('[data-testid="add"]')!.click();
    await settle();
    expect(page.querySelector('[data-testid="create-error"]')).toBeNull();
    expect(page.querySelector<HTMLInputElement>('#file-title')!.value).toBe('');
  });

  it('asks for confirmation before deleting a file without requirements', async () => {
    await render();

    await askToDelete(draft);

    expect(dialog('delete-dialog').open).toBe(true);
    expect(text('file-delete-text')).toContain('DORA draft will be removed from the regulatory database');
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes the file, closes the dialog, confirms and reloads', async () => {
    await render();
    get.mockReturnValue(dashboardOf({ ...dora, files: [lex] }));
    await askToDelete(draft);

    await confirmDelete();

    expect(remove).toHaveBeenCalledWith(draft.id);
    expect(dialog('delete-dialog').open).toBe(false);
    expect(show).toHaveBeenCalledWith('File deleted');
    expect(get).toHaveBeenCalledTimes(2);
    expect(text('count')).toBe('1 file');
  });

  it('explains before deleting that a file with requirements cannot be deleted yet', async () => {
    await render();

    await askToDelete(lex);

    expect(dialog('delete-dialog').open).toBe(true);
    expect(text('file-delete-blocked')).toBe('It has 1 requirement. Delete it first, then delete this file.');
    expect(page.querySelector('[data-testid="confirm-file-delete"]')).toBeNull();
  });

  it('shows the server message and reloads when the server says the file still has requirements', async () => {
    const detail = `File ${draft.id} has requirements. Delete them first.`;
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
    await render();
    get.mockReturnValue(dashboardOf({ ...dora, files: [lex, { ...draft, requirements: [requirement] }] }));
    await askToDelete(draft);

    await confirmDelete();

    expect(dialog('delete-dialog').open).toBe(true);
    expect(text('file-delete-error')).toBe(detail);
    expect(get).toHaveBeenCalledTimes(2);
    expect(text('file-delete-blocked')).toBe('It has 1 requirement. Delete it first, then delete this file.');
    expect(page.querySelector('[data-testid="confirm-file-delete"]')).toBeNull();
  });

  it('falls back to a default message for a 409 without detail', async () => {
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: {} })));
    await render();
    await askToDelete(draft);

    await confirmDelete();

    expect(text('file-delete-error')).toBe('This file has requirements. Delete them first.');
  });

  it('refreshes and explains when the file no longer exists', async () => {
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await render();
    await askToDelete(draft);

    await confirmDelete();

    expect(text('file-delete-error')).toBe('This file no longer exists. The list has been refreshed.');
    expect(get).toHaveBeenCalledTimes(2);
    expect(show).not.toHaveBeenCalled();
  });

  it('explains other delete failures and keeps the dialog open', async () => {
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();
    await askToDelete(draft);

    await confirmDelete();

    expect(dialog('delete-dialog').open).toBe(true);
    expect(text('file-delete-error')).toBe('The file could not be deleted. Try again later.');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('closes the delete dialog on cancel without deleting and clears the error next time', async () => {
    remove.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();
    await askToDelete(draft);
    await confirmDelete();

    page.querySelector<HTMLButtonElement>('[data-testid="cancel-file-delete"]')!.click();
    await settle();
    expect(dialog('delete-dialog').open).toBe(false);

    await askToDelete(draft);
    expect(page.querySelector('[data-testid="file-delete-error"]')).toBeNull();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  describe('editing a file', () => {
    async function openEdit(file: DashboardFile): Promise<void> {
      page.querySelector<HTMLButtonElement>(`[data-testid="edit-${file.id.slice(0, 8)}"]`)!.click();
      await settle();
    }

    async function submitForm(): Promise<void> {
      page.querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle();
    }

    it('opens the file form prefilled with the file', async () => {
      await render();

      await openEdit(lex);

      expect(dialog('create-dialog').open).toBe(true);
      expect(page.querySelector('#file-create-title')?.textContent?.trim()).toBe('Edit file');
      expect(page.querySelector<HTMLInputElement>('#file-title')!.value).toBe('DORA (EUR-Lex)');
      expect(page.querySelector<HTMLInputElement>('#file-version')!.value).toBe('OJ L 333');
      expect(page.querySelector<HTMLInputElement>('#file-publication-date')!.value).toBe('2022-12-27');
      expect(page.querySelector<HTMLInputElement>('#file-source-url')!.value).toBe('https://eur-lex.europa.eu/eli/reg/2022/2554/oj');
      expect(document.activeElement).toBe(page.querySelector('#file-title'));
    });

    it('saves every field with cleared ones as null, closes the dialog, confirms and reloads', async () => {
      await render();
      get.mockReturnValue(dashboardOf({ ...dora, files: [{ ...lex, title: 'DORA', versionLabel: null }, draft] }));
      await openEdit(lex);
      type('title', 'DORA');
      type('versionLabel', '');

      await submitForm();

      expect(update).toHaveBeenCalledWith(lex.id, {
        title: 'DORA',
        versionLabel: null,
        publicationDate: '2022-12-27',
        sourceUrl: 'https://eur-lex.europa.eu/eli/reg/2022/2554/oj',
      });
      expect(create).not.toHaveBeenCalled();
      expect(dialog('create-dialog').open).toBe(false);
      expect(show).toHaveBeenCalledWith('File saved');
      expect(get).toHaveBeenCalledTimes(2);
      expect(page.querySelector('tbody .name')?.textContent?.trim()).toBe('DORA');
    });

    it('shows the field errors and a conflict in the form', async () => {
      update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 400, error: { errors: { publicationDate: 'must be a date' } } })));
      update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { detail: 'Conflict detail' } })));
      await render();
      await openEdit(lex);

      await submitForm();
      expect(text('publicationDate-error')).toBe('must be a date');
      expect(text('create-error')).toBe('Check the highlighted fields.');

      type('publicationDate', '2022-12-28');
      await submitForm();
      expect(text('create-error')).toBe('Conflict detail');
      expect(show).not.toHaveBeenCalled();
    });

    it('explains and reloads when the file no longer exists', async () => {
      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      await render();
      await openEdit(lex);

      await submitForm();

      expect(text('create-error')).toBe('This file no longer exists. The list has been refreshed.');
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('explains other save failures', async () => {
      update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
      await render();
      await openEdit(lex);

      await submitForm();

      expect(text('create-error')).toBe('The file could not be saved. Try again later.');
    });

    it('opens an empty New file form after an edit', async () => {
      await render();
      await openEdit(lex);
      page.querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
      await settle();

      page.querySelector<HTMLButtonElement>('[data-testid="add"]')!.click();
      await settle();

      expect(page.querySelector('#file-create-title')?.textContent?.trim()).toBe('New file');
      expect(page.querySelector<HTMLInputElement>('#file-title')!.value).toBe('');
    });
  });

  describe('upload', () => {
    async function openUpload(file: DashboardFile): Promise<void> {
      page.querySelector<HTMLButtonElement>(`[data-testid="upload-${file.id.slice(0, 8)}"]`)!.click();
      await settle();
    }

    async function uploadPdf(): Promise<File> {
      const pdf = fileOf('dora.pdf', 'application/pdf');
      chooseFile(dialog('upload-dialog').querySelector<HTMLInputElement>('[data-testid="upload-input"]')!, pdf);
      await settle();
      dialog('upload-dialog').querySelector<HTMLButtonElement>('[data-testid="upload-submit"]')!.click();
      await settle();
      return pdf;
    }

    it('uploads the PDF of a row awaiting its original, confirms and shows the new status', async () => {
      await render();
      await openUpload(draft);
      expect(dialog('upload-dialog').open).toBe(true);
      expect(text('upload-sub')).toContain('DORA draft');

      get.mockReturnValue(dashboardOf({ ...dora, files: [lex, { ...draft, ingestionStatus: 'STORED', sizeBytes: 2048 }] }));
      const pdf = await uploadPdf();

      expect(upload).toHaveBeenCalledWith(draft.id, pdf);
      expect(dialog('upload-dialog').open).toBe(false);
      expect(show).toHaveBeenCalledWith('Original uploaded');
      expect(get).toHaveBeenCalledTimes(2);
      expect(page.querySelector('[data-testid="upload-6f5e4d3c"]')).toBeNull();
      const original = page.querySelector('[data-testid="original-6f5e4d3c"]')!;
      expect(original.querySelector('.pill')?.textContent?.trim()).toBe('Stored');
      expect(original.querySelector('.size')?.textContent?.trim()).toBe('2.0 KB');
    });

    it('shows the server error in the dialog and reloads after a conflict', async () => {
      upload.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail: 'File already has content.' } })));
      await render();
      await openUpload(lex);

      await uploadPdf();

      expect(text('upload-error')).toBe('File already has content.');
      expect(dialog('upload-dialog').open).toBe(true);
      expect(show).not.toHaveBeenCalled();
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('keeps the dialog open on Escape while uploading', async () => {
      upload.mockReturnValue(new Subject<number>());
      await render();
      await openUpload(draft);
      await uploadPdf();

      const escape = new Event('cancel', { cancelable: true });
      dialog('upload-dialog').dispatchEvent(escape);

      expect(escape.defaultPrevented).toBe(true);
      expect(text('upload-progress')).toBe('0%');
    });

    it('shows other failures without reloading and closes on cancel', async () => {
      upload.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 415, error: { detail: 'Only PDF files are accepted.' } })));
      await render();
      await openUpload(lex);

      await uploadPdf();
      expect(text('upload-error')).toBe('Only PDF files are accepted.');
      expect(get).toHaveBeenCalledTimes(1);

      dialog('upload-dialog').querySelector<HTMLButtonElement>('[data-testid="upload-cancel"]')!.click();
      await settle();
      expect(dialog('upload-dialog').open).toBe(false);
    });
  });
});
