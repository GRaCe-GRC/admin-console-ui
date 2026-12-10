import { ComponentFixture, TestBed } from '@angular/core/testing';
import { chooseFile, fileOf } from '../../../../../testing/file-input';
import { DashboardFile } from '../../../../core/dashboard/dashboard';
import { MAX_UPLOAD_BYTES } from '../../models/file';
import { FileUploadDialog } from './file-upload-dialog';

describe('FileUploadDialog', () => {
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

  let fixture: ComponentFixture<FileUploadDialog>;
  let element: HTMLElement;
  let uploaded: File[];
  let cancelled: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(FileUploadDialog);
    fixture.componentRef.setInput('file', file);
    element = fixture.nativeElement as HTMLElement;
    uploaded = [];
    cancelled = 0;
    fixture.componentInstance.upload.subscribe((value) => uploaded.push(value));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.detectChanges();
  });

  function byTestId<T extends HTMLElement>(testId: string): T | null {
    return element.querySelector<T>(`[data-testid="${testId}"]`);
  }

  function text(testId: string): string | undefined {
    return byTestId(testId)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function input(): HTMLInputElement {
    return byTestId<HTMLInputElement>('upload-input')!;
  }

  function choose(picked: File): void {
    chooseFile(input(), picked);
    fixture.detectChanges();
  }

  function submit(): HTMLButtonElement {
    return byTestId<HTMLButtonElement>('upload-submit')!;
  }

  it('names the file and accepts only PDFs', () => {
    expect(element.querySelector('#file-upload-title')?.textContent?.trim()).toBe('Upload the original');
    expect(text('upload-sub')).toBe('The PDF of DORA (EUR-Lex). A file keeps one original: a new version needs a new file.');
    expect(input().type).toBe('file');
    expect(input().accept).toBe('.pdf,application/pdf');
    expect(element.querySelector('.drop b')?.textContent?.trim()).toBe('Choose a PDF');
    expect(element.querySelector('.drop small')?.textContent?.trim()).toBe('At most 50 MB');
    expect(submit().disabled).toBe(true);
  });

  it('emits the chosen PDF and shows its name and size', () => {
    const pdf = fileOf('dora.pdf', 'application/pdf', 1536);
    choose(pdf);

    expect(byTestId('upload-chosen')?.querySelector('b')?.textContent?.trim()).toBe('dora.pdf');
    expect(byTestId('upload-chosen')?.querySelector('small')?.textContent?.trim()).toBe('1.5 KB');
    expect(byTestId('upload-problem')).toBeNull();
    expect(submit().disabled).toBe(false);
    submit().click();

    expect(uploaded).toEqual([pdf]);
  });

  it('says why a file cannot be uploaded and does not send it', () => {
    choose(fileOf('notes.txt', 'text/plain'));

    expect(text('upload-problem')).toBe('Choose a PDF file (.pdf).');
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(input().getAttribute('aria-describedby')).toBe('file-upload-problem');
    expect(element.querySelector('.drop')?.classList).toContain('invalid');
    expect(submit().disabled).toBe(true);

    choose(fileOf('big.pdf', 'application/pdf', MAX_UPLOAD_BYTES + 1));
    expect(text('upload-problem')).toBe('The file is larger than 50 MB. Choose a smaller PDF.');
    expect(submit().disabled).toBe(true);
    submit().click();

    expect(uploaded).toEqual([]);
  });

  it('forgets an invalid choice when a valid PDF is chosen after it', () => {
    choose(fileOf('notes.txt', 'text/plain'));
    choose(fileOf('dora.pdf', 'application/pdf'));

    expect(byTestId('upload-problem')).toBeNull();
    expect(input().getAttribute('aria-invalid')).toBeNull();
    expect(submit().disabled).toBe(false);
  });

  it('shows the progress and disables every action while uploading', () => {
    choose(fileOf('dora.pdf', 'application/pdf'));
    fixture.componentRef.setInput('uploading', true);
    fixture.componentRef.setInput('progress', 40);
    fixture.detectChanges();

    const bar = element.querySelector<HTMLElement>('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe('40');
    expect(bar.querySelector<HTMLElement>('i')!.style.width).toBe('40%');
    expect(text('upload-progress')).toBe('40%');
    expect(submit().disabled).toBe(true);
    expect(submit().textContent?.trim()).toBe('Uploading…');
    expect(byTestId<HTMLButtonElement>('upload-cancel')!.disabled).toBe(true);
    expect(byTestId<HTMLButtonElement>('upload-close')!.disabled).toBe(true);
    expect(input().disabled).toBe(true);
  });

  it('starts the progress at zero', () => {
    fixture.componentRef.setInput('uploading', true);
    fixture.detectChanges();

    expect(element.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('0');
    expect(text('upload-progress')).toBe('0%');
  });

  it('shows the server error', () => {
    fixture.componentRef.setInput('error', 'Only PDF files are accepted.');
    fixture.detectChanges();

    expect(text('upload-error')).toBe('Only PDF files are accepted.');
    expect(byTestId('upload-error')?.getAttribute('role')).toBe('alert');
    expect(byTestId('upload-progress')).toBeNull();
  });

  it('clears the choice on reset and focuses the picker', () => {
    choose(fileOf('notes.txt', 'text/plain'));
    fixture.componentInstance.reset();
    fixture.detectChanges();

    expect(byTestId('upload-problem')).toBeNull();
    expect(byTestId('upload-chosen')).toBeNull();
    expect(submit().disabled).toBe(true);

    fixture.componentInstance.focus();
    expect(document.activeElement).toBe(input());
  });

  it('emits cancelled from Cancel and the close button', () => {
    byTestId<HTMLButtonElement>('upload-cancel')!.click();
    byTestId<HTMLButtonElement>('upload-close')!.click();

    expect(cancelled).toBe(2);
  });
});
