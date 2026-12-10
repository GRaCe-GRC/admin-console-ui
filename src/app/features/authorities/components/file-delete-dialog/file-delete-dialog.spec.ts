import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardFile, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { FileDeleteDialog } from './file-delete-dialog';

describe('FileDeleteDialog', () => {
  const file: DashboardFile = {
    id: '5e4d3c2b-0000-4000-8000-000000000001',
    title: 'DORA (EUR-Lex)',
    sourceUrl: null,
    versionLabel: null,
    publicationDate: null,
    ingestionStatus: 'AWAITING_CONTENT',
    contentType: null,
    sizeBytes: null,
    originalFileName: null,
    storedAt: null,
    createdAt: '2026-10-03T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 0, total: 0 },
    requirements: [],
  };
  const requirement: DashboardRequirement = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id: '1a2b3c4d-0000-4000-8000-000000000001',
    provisionRef: 'Art. 5',
    heading: null,
    text: null,
    createdAt: '2026-10-04T09:00:00Z',
    createdBy: 'admin-console',
    mappedControls: [],
    children: [],
  };

  let fixture: ComponentFixture<FileDeleteDialog>;
  let element: HTMLElement;
  let confirmed: DashboardFile[];
  let cancelled: number;

  function render(value: DashboardFile | null, inputs: { deleting?: boolean; error?: string | null } = {}): void {
    fixture = TestBed.createComponent(FileDeleteDialog);
    element = fixture.nativeElement as HTMLElement;
    confirmed = [];
    cancelled = 0;
    fixture.componentInstance.confirmed.subscribe((emitted) => confirmed.push(emitted));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('file', value);
    fixture.componentRef.setInput('deleting', inputs.deleting ?? false);
    fixture.componentRef.setInput('error', inputs.error ?? null);
    fixture.detectChanges();
  }

  function button(testId: string): HTMLButtonElement {
    return element.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)!;
  }

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  it('asks to confirm and names the file', () => {
    render(file);

    expect(element.querySelector('#file-delete-title')?.textContent?.trim()).toBe('Delete file?');
    expect(text('file-delete-text')).toBe('DORA (EUR-Lex) will be removed from the regulatory database. This cannot be undone.');
    expect(element.querySelector('[data-testid="file-delete-blocked"]')).toBeNull();
    expect(button('cancel-file-delete').textContent?.trim()).toBe('Cancel');
  });

  it('emits the file when Delete is pressed', () => {
    render(file);

    button('confirm-file-delete').click();

    expect(confirmed).toEqual([file]);
  });

  it('emits cancelled from Cancel and from the close button', () => {
    render(file);

    button('cancel-file-delete').click();
    button('file-delete-close').click();

    expect(cancelled).toBe(2);
    expect(confirmed).toEqual([]);
  });

  it('disables Delete while deleting and when there is no file', () => {
    render(file, { deleting: true });
    expect(button('confirm-file-delete').disabled).toBe(true);

    render(null);
    expect(button('confirm-file-delete').disabled).toBe(true);
    expect(element.querySelector('[data-testid="file-delete-text"]')).toBeNull();
  });

  it('does not emit when confirmed without a file', () => {
    render(null);

    (fixture.componentInstance as unknown as { confirm(): void }).confirm();

    expect(confirmed).toEqual([]);
  });

  it('counts nested requirements, explains they must be deleted first and offers no Delete button', () => {
    render({ ...file, requirements: [{ ...requirement, children: [{ ...requirement, id: 'child' }] }] });

    expect(text('file-delete-text')).toBe('DORA (EUR-Lex)');
    expect(text('file-delete-blocked')).toBe('It has 2 requirements. Delete them first, then delete this file.');
    expect(element.querySelector('[data-testid="confirm-file-delete"]')).toBeNull();
    expect(button('cancel-file-delete').textContent?.trim()).toBe('Close');

    render({ ...file, requirements: [requirement] });
    expect(text('file-delete-blocked')).toBe('It has 1 requirement. Delete it first, then delete this file.');
  });

  it('shows the error message', () => {
    render(file, { error: 'The file could not be deleted. Try again later.' });

    expect(text('file-delete-error')).toBe('The file could not be deleted. Try again later.');
  });
});
