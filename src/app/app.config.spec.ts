import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { appConfig } from './app.config';
import { DashboardApi } from './core/dashboard/dashboard-api';
import { AuthoritiesDashboard } from './features/authorities/pages/authorities-dashboard/authorities-dashboard';
import { AuthorityPage } from './features/authorities/pages/authority-page/authority-page';
import { ControlLibraryPage } from './features/control-library/pages/control-library-page/control-library-page';
import { ControlPage } from './features/control-library/pages/control-page/control-page';
import { FilePage } from './features/authorities/pages/file-page/file-page';
import { FrameworkPage } from './features/authorities/pages/framework-page/framework-page';
import { ReviewPage } from './features/review/pages/review-page/review-page';

describe('appConfig routes', () => {
  const file = {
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
  const framework = {
    id: '7a6b5c4d-0000-4000-8000-000000000001',
    name: 'Digital Operational Resilience Act',
    shortName: 'DORA',
    citation: null,
    enabled: true,
    createdAt: '2026-10-02T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 0, total: 0 },
    files: [file],
  };
  const authority = {
    id: '3f2c1a9e-7d4b-4e8a-9c1f-2b6d5e8a7c40',
    name: 'European Banking Authority',
    jurisdiction: 'EU',
    enabled: true,
    createdAt: '2026-10-01T10:15:30Z',
    createdBy: 'admin-console',
    frameworks: [framework],
  };

  const group = {
    id: '6c5b4a39-0000-4000-8000-000000000001',
    groupRef: 'AC',
    title: 'Access Control',
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    controls: [
      {
        id: '9d8c7b6a-0000-4000-8000-000000000001',
        controlRef: 'AC-2',
        title: 'Account Management',
        statement: null,
        createdAt: '2026-11-01T09:00:00Z',
        createdBy: 'admin-console',
        mappedRequirements: [],
        enhancements: [],
      },
    ],
    children: [],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        { provide: DashboardApi, useValue: { get: () => of({ authorities: [authority], controlGroups: [group], ungroupedControls: [] }) } },
      ],
    });
  });

  it('opens the authorities dashboard from the home page', async () => {
    const harness = await RouterTestingHarness.create();

    expect(await harness.navigateByUrl('/', AuthoritiesDashboard)).toBeInstanceOf(AuthoritiesDashboard);
  });

  it('opens the authority page with the id from the URL', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(`/authorities/${authority.id}`, AuthorityPage);

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('European Banking Authority');
  });

  it('opens the control library', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/control-library', ControlLibraryPage);

    expect(harness.routeNativeElement?.querySelector('[data-testid="controls-title"]')?.textContent?.trim()).toBe('AC · Access Control');
  });

  it('opens the control library on the group from the URL', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(`/control-library/${group.id}`, ControlLibraryPage);

    expect(harness.routeNativeElement?.querySelector('[data-testid="group-AC"] a')?.getAttribute('aria-current')).toBe('page');
  });

  it('opens the control page with the id from the URL', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(`/controls/${group.controls[0].id}`, ControlPage);

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('AC-2 Account Management');
  });

  it('opens the framework page with the id from the URL', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(`/frameworks/${framework.id}`, FrameworkPage);

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Digital Operational Resilience Act');
  });

  it('opens the file page with the id from the URL', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(`/files/${file.id}`, FilePage);

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('DORA (EUR-Lex)');
  });

  it('opens the review queue', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/review', ReviewPage);

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Waiting for review');
  });
});
