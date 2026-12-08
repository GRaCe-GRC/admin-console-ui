import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateFileRequest } from '../../models/file';
import { FileForm } from './file-form';

describe('FileForm', () => {
  let fixture: ComponentFixture<FileForm>;
  let element: HTMLElement;
  let created: Omit<CreateFileRequest, 'frameworkId'>[];
  let cancelled: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(FileForm);
    element = fixture.nativeElement as HTMLElement;
    created = [];
    cancelled = 0;
    fixture.componentInstance.create.subscribe((request) => created.push(request));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('frameworkName', 'Digital Operational Resilience Act');
    fixture.detectChanges();
  });

  function type(field: string, value: string): void {
    const input = element.querySelector<HTMLInputElement>(`input[name="${field}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim();
  }

  it('says which framework the file belongs to', () => {
    expect(element.querySelector('#file-create-title')?.textContent?.trim()).toBe('New file');
    expect(element.textContent).toContain('A published version of Digital Operational Resilience Act.');
    expect(element.querySelector('#file-publication-date')?.getAttribute('type')).toBe('date');
    expect(element.querySelector('#file-source-url')?.getAttribute('type')).toBe('url');
  });

  it('emits the trimmed request when every field is filled in', () => {
    type('title', ' DORA (EUR-Lex) ');
    type('versionLabel', ' OJ L 333 ');
    type('publicationDate', '2022-12-27');
    type('sourceUrl', ' https://eur-lex.europa.eu/eli/reg/2022/2554/oj ');
    submit();

    expect(created).toEqual([
      {
        title: 'DORA (EUR-Lex)',
        versionLabel: 'OJ L 333',
        publicationDate: '2022-12-27',
        sourceUrl: 'https://eur-lex.europa.eu/eli/reg/2022/2554/oj',
      },
    ]);
  });

  it('sends null for the empty optional fields', () => {
    type('title', 'DORA (EUR-Lex)');
    type('versionLabel', '  ');
    submit();

    expect(created).toEqual([{ title: 'DORA (EUR-Lex)', versionLabel: null, publicationDate: null, sourceUrl: null }]);
  });

  it('asks for the title and does not emit without it', () => {
    submit();

    expect(text('title-error')).toBe("Enter the file's title.");
    expect(element.querySelector('#file-title')?.getAttribute('aria-invalid')).toBe('true');
    expect(element.querySelector('#file-title')?.getAttribute('aria-describedby')).toBe('file-title-error');
    expect(element.querySelector('[data-testid="versionLabel-error"]')).toBeNull();
    expect(created).toEqual([]);
  });

  it('rejects a version longer than 255 characters', () => {
    type('title', 'DORA');
    type('versionLabel', 'x'.repeat(256));
    submit();

    expect(text('versionLabel-error')).toBe('Use at most 255 characters.');
    expect(created).toEqual([]);
  });

  it('rejects a source that is not a web address', () => {
    type('title', 'DORA');
    type('sourceUrl', 'eur-lex.europa.eu');
    submit();

    expect(text('sourceUrl-error')).toBe('Enter a web address that starts with http:// or https://.');
    expect(created).toEqual([]);
  });

  it('rejects a publication date that is not a date', () => {
    type('title', 'DORA');
    fixture.componentInstance['form'].controls.publicationDate.setValue('27/12/2022');
    submit();

    expect(text('publicationDate-error')).toBe('Enter a date.');
    expect(created).toEqual([]);
  });

  it('shows the server field errors and the form error', () => {
    fixture.componentRef.setInput('serverErrors', { title: 'must not be blank' });
    fixture.componentRef.setInput('formError', 'Check the highlighted fields.');
    fixture.detectChanges();

    expect(text('title-error')).toBe('must not be blank');
    expect(text('create-error')).toBe('Check the highlighted fields.');
  });

  it('disables the submit button while submitting', () => {
    fixture.componentRef.setInput('submitting', true);
    fixture.detectChanges();

    expect(element.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  });

  it('emits cancelled from Cancel and from the close button', () => {
    element.querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
    element.querySelector<HTMLButtonElement>('[data-testid="close"]')!.click();

    expect(cancelled).toBe(2);
  });

  it('clears the fields on reset and focuses the title on focus', () => {
    type('title', 'DORA');
    fixture.componentInstance.reset();
    fixture.componentInstance.focus();
    fixture.detectChanges();

    const title = element.querySelector<HTMLInputElement>('#file-title')!;
    expect(title.value).toBe('');
    expect(document.activeElement).toBe(title);
  });
});
