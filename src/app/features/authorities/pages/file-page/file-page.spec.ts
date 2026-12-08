import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  Dashboard,
  DashboardAuthority,
  DashboardFile,
  DashboardFramework,
  DashboardMappedControl,
  DashboardRequirement,
} from '../../../../core/dashboard/dashboard';
import { DashboardApi } from '../../../../core/dashboard/dashboard-api';
import { FilePage } from './file-page';

describe('FilePage', () => {
  const mapping: DashboardMappedControl = {
    mappingId: '9d8c7b6a-0000-4000-8000-000000000001',
    controlId: '2b3c4d5e-0000-4000-8000-000000000001',
    controlRef: 'AC-2',
    title: 'Account Management',
    rationale: null,
  };

  function requirement(provisionRef: string, extra: Partial<DashboardRequirement> = {}): DashboardRequirement {
    return {
      id: `id-${provisionRef}`,
      provisionRef,
      heading: `Heading ${provisionRef}`,
      text: null,
      createdAt: '2026-10-04T09:00:00Z',
      createdBy: 'admin-console',
      mappedControls: [],
      children: [],
      ...extra,
    };
  }

  const art51 = requirement('Art. 5(1)', { mappedControls: [mapping] });
  const art52 = requirement('Art. 5(2)');
  const art5 = requirement('Art. 5', { children: [art51, art52] });
  const art6 = requirement('Art. 6', { mappedControls: [mapping] });
  const lex: DashboardFile = {
    id: '5e4d3c2b-0000-4000-8000-000000000001',
    title: 'DORA (EUR-Lex)',
    sourceUrl: 'https://eur-lex.europa.eu/eli/reg/2022/2554/oj',
    versionLabel: 'OJ L 333',
    publicationDate: '2022-12-27',
    createdAt: '2026-10-03T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 2, total: 3 },
    requirements: [art5, art6],
  };
  const dora: DashboardFramework = {
    id: '7a6b5c4d-0000-4000-8000-000000000001',
    name: 'Digital Operational Resilience Act',
    shortName: 'DORA',
    citation: null,
    enabled: true,
    createdAt: '2026-10-02T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 2, total: 3 },
    files: [lex],
  };
  const eba: DashboardAuthority = {
    id: '3f2c1a9e-7d4b-4e8a-9c1f-2b6d5e8a7c40',
    name: 'European Banking Authority',
    jurisdiction: 'EU',
    enabled: true,
    createdAt: '2026-10-01T10:15:30Z',
    createdBy: 'admin-console',
    frameworks: [{ ...dora, id: '1b2c3d4e-0000-4000-8000-000000000009', name: 'MiCA', files: [] }, dora],
  };

  function dashboardOf(file: DashboardFile): Observable<Dashboard> {
    return of({ authorities: [{ ...eba, frameworks: [eba.frameworks[0], { ...dora, files: [file] }] }], controlGroups: [], ungroupedControls: [] });
  }

  let get: ReturnType<typeof vi.fn<() => Observable<Dashboard>>>;
  let fixture: ComponentFixture<FilePage>;
  let page: HTMLElement;

  async function render(id = lex.id): Promise<void> {
    fixture = TestBed.createComponent(FilePage);
    fixture.componentRef.setInput('id', id);
    page = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return page.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function refs(): string[] {
    return Array.from(page.querySelectorAll('[role="treeitem"] .tag')).map((tag) => tag.textContent?.trim() ?? '');
  }

  function toggleUnmapped(): void {
    page.querySelector<HTMLButtonElement>('[data-testid="unmapped"]')!.click();
    fixture.detectChanges();
  }

  beforeEach(() => {
    get = vi.fn<() => Observable<Dashboard>>(() => dashboardOf(lex));
    TestBed.configureTestingModule({
      imports: [FilePage],
      providers: [provideRouter([]), { provide: DashboardApi, useValue: { get } }],
    });
  });

  it('shows the breadcrumb through the authority and the framework, and the file title', async () => {
    await render();

    const links = Array.from(page.querySelectorAll<HTMLAnchorElement>('.crumbs a'));
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Regulatory data', '/authorities'],
      ['European Banking Authority', `/authorities/${eba.id}`],
      ['Digital Operational Resilience Act', `/frameworks/${dora.id}`],
    ]);
    expect(text('crumb-current')).toBe('DORA (EUR-Lex)');
    expect(page.querySelector('h1')?.textContent?.trim()).toBe('DORA (EUR-Lex)');
  });

  it('shows the summary: version, publication date, source and coverage as a big bar', async () => {
    await render();

    const items = Array.from(page.querySelectorAll('.summary > div')).map((item) => [
      item.querySelector('dt')?.textContent?.trim(),
      item.querySelector('dd')?.textContent?.replace(/\s+/g, ' ').trim(),
    ]);
    expect(items).toEqual([
      ['Version', 'OJ L 333'],
      ['Published', '27 Dec 2022'],
      ['Source', 'Open the source'],
      ['Coverage', '67% 2/3'],
    ]);
    const source = page.querySelector<HTMLAnchorElement>('.summary a.source')!;
    expect(source.getAttribute('href')).toBe(lex.sourceUrl);
    expect(source.getAttribute('target')).toBe('_blank');
    expect(source.getAttribute('rel')).toBe('noopener');
    expect(page.querySelector('.summary app-coverage-bar')?.classList).toContain('big');
  });

  it('says what is missing in the summary', async () => {
    get.mockReturnValue(dashboardOf({ ...lex, versionLabel: null, publicationDate: null, sourceUrl: null }));
    await render();

    expect(Array.from(page.querySelectorAll('.summary dd')).map((item) => item.textContent?.trim()).slice(0, 3)).toEqual([
      'None',
      'Unknown',
      'None',
    ]);
  });

  it('shows the requirements as a tree and counts every level', async () => {
    await render();

    expect(text('count')).toBe('4 requirements');
    expect(refs()).toEqual(['Art. 5', 'Art. 5(1)', 'Art. 5(2)', 'Art. 6']);
  });

  it('uses the singular for one requirement', async () => {
    get.mockReturnValue(dashboardOf({ ...lex, requirements: [art6] }));
    await render();

    expect(text('count')).toBe('1 requirement');
  });

  it('highlights the requirement that is selected', async () => {
    await render();

    page.querySelector<HTMLElement>('[data-testid="node-Art. 5(2)"]')!.click();
    fixture.detectChanges();

    expect(page.querySelector('[aria-selected="true"]')?.getAttribute('data-testid')).toBe('node-Art. 5(2)');
  });

  it('shows only the unmapped provisions and their ancestors with Unmapped only', async () => {
    await render();
    const toggle = page.querySelector<HTMLButtonElement>('[data-testid="unmapped"]')!;
    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    toggleUnmapped();

    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(refs()).toEqual(['Art. 5', 'Art. 5(2)']);

    toggleUnmapped();
    expect(refs()).toEqual(['Art. 5', 'Art. 5(1)', 'Art. 5(2)', 'Art. 6']);
  });

  it('says so when every provision has a mapped control', async () => {
    get.mockReturnValue(dashboardOf({ ...lex, requirements: [{ ...art5, children: [art51] }, art6] }));
    await render();

    toggleUnmapped();

    expect(text('all-mapped')).toBe('Every provision in this file has a mapped control.');
    expect(page.querySelector('[role="tree"]')).toBeNull();
  });

  it('shows the empty state when the file has no requirements', async () => {
    get.mockReturnValue(dashboardOf({ ...lex, requirements: [] }));
    await render();

    expect(text('count')).toBe('0 requirements');
    expect(text('empty')).toBe('This file has no requirements yet.');

    toggleUnmapped();
    expect(text('empty')).toBe('This file has no requirements yet.');
  });

  it('shows a friendly message for an unknown file', async () => {
    await render('00000000-0000-4000-8000-000000000000');

    expect(text('not-found')).toContain('File not found');
    expect(page.querySelector('[data-testid="not-found"] a')?.getAttribute('href')).toBe('/authorities');
    expect(text('crumb-current')).toBe('File');
    expect(page.querySelector('[data-testid="crumb-framework"]')).toBeNull();
    expect(page.querySelector('[data-testid="summary"]')).toBeNull();
  });

  it('shows a loading message until the dashboard arrives', async () => {
    get.mockReturnValue(new Subject<Dashboard>());
    await render();

    expect(text('loading')).toBe('Loading the file…');
  });

  it('shows a message when the dashboard cannot be loaded', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();

    expect(text('load-error')).toBe('The file could not be loaded. Try again later.');
    expect(page.querySelector('[data-testid="not-found"]')).toBeNull();
  });
});
