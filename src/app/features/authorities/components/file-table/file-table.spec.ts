import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardFile, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { FileTable } from './file-table';

describe('FileTable', () => {
  const article: DashboardRequirement = {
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
  const file: DashboardFile = {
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
    requirements: [{ ...article, children: [{ ...article, id: 'child-1' }, { ...article, id: 'child-2' }] }],
  };

  let fixture: ComponentFixture<FileTable>;
  let element: HTMLElement;

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  function render(files: DashboardFile[]): void {
    fixture = TestBed.createComponent(FileTable);
    fixture.componentRef.setInput('files', files);
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  }

  function cells(row: number): HTMLTableCellElement[] {
    return Array.from(element.querySelectorAll('tbody tr')[row].querySelectorAll('td'));
  }

  it('shows the title with its short id, version, publication date, requirements, coverage and source', () => {
    render([file]);

    const [title, version, published, , requirements, coverage, source] = cells(0);
    expect(title.querySelector('.name')?.textContent?.trim()).toBe('DORA (EUR-Lex)');
    expect(title.querySelector('.name-id')?.textContent?.trim()).toBe('5e4d3c2b');
    expect(version.querySelector('.tag')?.textContent?.trim()).toBe('OJ L 333');
    expect(published.textContent?.trim()).toBe('27 Dec 2022');
    expect(requirements.querySelector('.count-chip')?.textContent?.trim()).toBe('3 requirements');
    expect(coverage.querySelector('b')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('33% 1/3');
    const link = source.querySelector<HTMLAnchorElement>('a')!;
    expect(link.textContent?.trim()).toBe('Source');
    expect(link.getAttribute('href')).toBe('https://eur-lex.europa.eu/eli/reg/2022/2554/oj');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener');
  });

  it('links the title to the file page', () => {
    render([file]);

    const link = element.querySelector<HTMLAnchorElement>('[data-testid="open-5e4d3c2b"]')!;
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('/files/5e4d3c2b-0000-4000-8000-000000000001');
  });

  it('counts one requirement in the singular', () => {
    render([{ ...file, requirements: [article] }]);

    expect(cells(0)[4].textContent?.trim()).toBe('1 requirement');
  });

  it('leaves out a missing version, publication date and source', () => {
    render([{ ...file, versionLabel: null, publicationDate: null, sourceUrl: null, requirements: [], coverage: { mapped: 0, total: 0 } }]);

    const [, version, published, , requirements, coverage, source] = cells(0);
    expect(version.querySelector('.tag')).toBeNull();
    expect(published.textContent?.trim()).toBe('');
    expect(requirements.textContent?.trim()).toBe('0 requirements');
    expect(coverage.textContent?.trim()).toBe('No provisions yet');
    expect(source.querySelector('a')).toBeNull();
  });

  it('emits the file to edit from its edit button', () => {
    render([file]);
    const edited: DashboardFile[] = [];
    fixture.componentInstance.edit.subscribe((value) => edited.push(value));

    const button = element.querySelector<HTMLButtonElement>('[data-testid="edit-5e4d3c2b"]')!;
    expect(button.getAttribute('aria-label')).toBe('Edit DORA (EUR-Lex)');
    button.click();

    expect(edited).toEqual([file]);
  });

  it('emits the file to remove from its delete button', () => {
    render([file]);
    const removed: DashboardFile[] = [];
    fixture.componentInstance.remove.subscribe((value) => removed.push(value));

    const button = element.querySelector<HTMLButtonElement>('[data-testid="delete-5e4d3c2b"]')!;
    expect(button.getAttribute('aria-label')).toBe('Delete DORA (EUR-Lex)');
    button.click();

    expect(removed).toEqual([file]);
  });

  it('shows a message when the framework has no files', () => {
    render([]);

    expect(element.querySelector('[data-testid="empty"]')?.textContent?.trim()).toBe(
      'This framework has no files yet. Use the + button to add one.',
    );
    expect(element.querySelector('table')).toBeNull();
  });

  it('shows the status of the original and its size once stored', () => {
    render([
      file,
      { ...file, id: '6f5e4d3c-0000-4000-8000-000000000002', ingestionStatus: 'STORED', sizeBytes: 1258291, originalFileName: 'dora.pdf' },
      { ...file, id: '7a6b5c4d-0000-4000-8000-000000000003', ingestionStatus: 'INGESTED', sizeBytes: 2048 },
      { ...file, id: '8b7c6d5e-0000-4000-8000-000000000004', ingestionStatus: 'UNKNOWN' },
    ]);

    const originals = Array.from(element.querySelectorAll('tbody tr')).map((row) => row.querySelectorAll('td')[3]);
    expect(originals.map((cell) => cell.querySelector('.pill')?.textContent?.trim())).toEqual(['Awaiting content', 'Stored', 'Ingested', 'Unknown']);
    expect(originals.map((cell) => Array.from(cell.querySelector('.pill')!.classList))).toEqual([
      ['pill', 'warn'],
      ['pill', 'info'],
      ['pill', 'ok'],
      ['pill', 'off'],
    ]);
    expect(originals.map((cell) => cell.querySelector('.size')?.textContent?.trim() ?? null)).toEqual([null, '1.2 MB', '2.0 KB', null]);
  });

  it('offers an upload only for a file awaiting its original and emits it', () => {
    const stored: DashboardFile = { ...file, id: '6f5e4d3c-0000-4000-8000-000000000002', ingestionStatus: 'STORED', sizeBytes: 10 };
    render([file, stored]);
    const uploads: DashboardFile[] = [];
    fixture.componentInstance.upload.subscribe((value) => uploads.push(value));

    expect(element.querySelector('[data-testid="upload-6f5e4d3c"]')).toBeNull();
    const button = element.querySelector<HTMLButtonElement>('[data-testid="upload-5e4d3c2b"]')!;
    expect(button.getAttribute('aria-label')).toBe('Upload the PDF of DORA (EUR-Lex)');
    expect(button.title).toBe('Upload PDF');
    button.click();

    expect(uploads).toEqual([file]);
  });
});
