import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { polyfillDialog } from '../../../../../testing/dialog';
import { Dashboard, DashboardControl, DashboardFile, DashboardRequirement, ReviewStatus } from '../../../../core/dashboard/dashboard';
import { DashboardApi } from '../../../../core/dashboard/dashboard-api';
import { Notifications } from '../../../../core/notifications/notifications';
import { ReviewKind, ReviewRequest } from '../../../../shared/review/review-status';
import { ReviewApi } from '../../data-access/review-api';
import { ReviewPage } from './review-page';

describe('ReviewPage', () => {
  const review = (status: ReviewStatus) => ({ status, reviewedBy: null, reviewedAt: null, reviewComment: null });
  const requirement = (id: string, status: ReviewStatus, extra: Partial<DashboardRequirement> = {}): DashboardRequirement => ({
    ...review(status),
    id,
    provisionRef: `Art. ${id}`,
    heading: `Heading ${id}`,
    text: null,
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedControls: [],
    children: [],
    ...extra,
  });
  const control = (id: string, status: ReviewStatus): DashboardControl => ({
    ...review(status),
    id,
    controlRef: id.toUpperCase(),
    title: `Control ${id}`,
    statement: null,
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedRequirements: [],
    enhancements: [],
  });
  const fileOf = (requirements: DashboardRequirement[]): DashboardFile => ({
    id: 'f-1',
    title: 'DORA (EUR-Lex)',
    sourceUrl: null,
    versionLabel: null,
    publicationDate: null,
    ingestionStatus: 'INGESTED',
    contentType: null,
    sizeBytes: null,
    originalFileName: null,
    storedAt: null,
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 0, total: 0 },
    requirements,
  });

  function dashboardOf(requirements: DashboardRequirement[], controls: DashboardControl[]): Dashboard {
    return {
      authorities: [
        {
          id: 'a-1',
          name: 'European Banking Authority',
          jurisdiction: 'EU',
          enabled: true,
          createdAt: '2026-12-01T09:00:00Z',
          createdBy: 'admin-console',
          frameworks: [
            {
              id: 'fw-1',
              name: 'Digital Operational Resilience Act',
              shortName: 'DORA',
              citation: null,
              enabled: true,
              createdAt: '2026-12-01T09:00:00Z',
              createdBy: 'admin-console',
              coverage: { mapped: 0, total: 0 },
              files: [fileOf(requirements)],
            },
          ],
        },
      ],
      controlGroups: [{ id: 'g-ac', groupRef: 'AC', title: 'Access Control', createdAt: '2026-12-01T09:00:00Z', createdBy: 'admin-console', controls, children: [] }],
      ungroupedControls: [],
    };
  }

  const mapping = { ...review('PENDING' as ReviewStatus), mappingId: 'm-1', controlId: 'ac-2', controlRef: 'AC-2', title: 'Control ac-2', rationale: null };
  const full = dashboardOf(
    [requirement('5', 'PENDING', { mappedControls: [mapping] }), requirement('6', 'APPROVED')],
    [control('ac-2', 'APPROVED'), control('ac-3', 'PENDING')],
  );
  const empty = dashboardOf([requirement('6', 'APPROVED')], [control('ac-2', 'REJECTED')]);

  let get: ReturnType<typeof vi.fn<() => Observable<Dashboard>>>;
  let send: ReturnType<typeof vi.fn<(kind: ReviewKind, id: string, request: ReviewRequest) => Observable<void>>>;
  let show: ReturnType<typeof vi.fn<(text: string) => void>>;
  let fixture: ComponentFixture<ReviewPage>;
  let page: HTMLElement;

  async function render(): Promise<void> {
    fixture = TestBed.createComponent(ReviewPage);
    page = fixture.nativeElement as HTMLElement;
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return page.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  async function press(selector: string, testId: string): Promise<void> {
    page.querySelector<HTMLButtonElement>(`${selector} [data-testid="${testId}"]`)!.click();
    await settle();
  }

  async function submitReview(comment = ''): Promise<void> {
    const textarea = page.querySelector<HTMLTextAreaElement>('#review-comment')!;
    textarea.value = comment;
    textarea.dispatchEvent(new Event('input'));
    page.querySelector('[data-testid="review-dialog"] form')!.dispatchEvent(new Event('submit'));
    await settle();
  }

  function dialog(): HTMLDialogElement {
    return page.querySelector<HTMLDialogElement>('[data-testid="review-dialog"]')!;
  }

  beforeAll(() => polyfillDialog());

  beforeEach(() => {
    get = vi.fn<() => Observable<Dashboard>>(() => of(full));
    send = vi.fn<(kind: ReviewKind, id: string, request: ReviewRequest) => Observable<void>>(() => of(undefined));
    show = vi.fn<(text: string) => void>();
    TestBed.configureTestingModule({
      imports: [ReviewPage],
      providers: [
        provideRouter([]),
        { provide: DashboardApi, useValue: { get } },
        { provide: ReviewApi, useValue: { review: send } },
        { provide: Notifications, useValue: { show } },
      ],
    });
  });

  it('shows the counts per kind and the pending items in their sections', async () => {
    await render();

    expect(page.querySelector('h1')?.textContent?.trim()).toBe('Waiting for review');
    expect([text('count-requirements'), text('count-controls'), text('count-mappings')]).toEqual(['1', '1', '1']);
    expect(text('requirements-label')).toBe('1 requirement by framework');
    expect(text('controls-label')).toBe('1 control by group');
    expect(text('mappings-label')).toBe('1 mapping');
    expect(page.querySelector('[data-testid="requirement-Art. 5"]')).not.toBeNull();
    expect(page.querySelector('[data-testid="requirement-Art. 6"]')).toBeNull();
    expect(page.querySelector('[data-testid="control-AC-3"]')).not.toBeNull();
    expect(page.querySelector('[data-testid="control-AC-2"]')).toBeNull();
    expect(page.querySelector('[data-testid="mapping-m-1"] [data-testid="mapping-blocked"]')).not.toBeNull();
    expect(page.querySelector('[data-testid="empty"]')).toBeNull();
  });

  it('says so in a section that has nothing pending', async () => {
    get.mockReturnValue(of(dashboardOf([requirement('5', 'PENDING')], [control('ac-2', 'APPROVED')])));
    await render();

    expect(text('controls-empty')).toBe('No controls are waiting for review.');
    expect(text('mappings-empty')).toBe('No mappings are waiting for review.');
    expect(text('mappings-label')).toBe('0 mappings');
  });

  it('shows an empty state when nothing is pending', async () => {
    get.mockReturnValue(of(empty));
    await render();

    expect(page.querySelector('[data-testid="empty"] h2')?.textContent?.trim()).toBe('Nothing is waiting for review');
    expect([text('count-requirements'), text('count-controls'), text('count-mappings')]).toEqual(['0', '0', '0']);
    expect(page.querySelector('app-pending-requirements')).toBeNull();
  });

  it('approves a pending requirement, confirms, reloads and the queue empties', async () => {
    await render();
    get.mockReturnValue(of(dashboardOf([requirement('5', 'APPROVED')], [control('ac-2', 'APPROVED'), control('ac-3', 'APPROVED')])));

    await press('[data-testid="requirement-Art. 5"]', 'review-approve');
    expect(dialog().open).toBe(true);
    expect(page.querySelector('#review-title')?.textContent?.trim()).toBe('Approve requirement');
    await submitReview(' Matches the source. ');

    expect(send).toHaveBeenCalledWith('requirement', '5', { status: 'APPROVED', comment: 'Matches the source.' });
    expect(show).toHaveBeenCalledWith('Requirement approved');
    expect(dialog().open).toBe(false);
    expect(text('empty')).toContain('Nothing is waiting for review');
  });

  it('rejects a pending control', async () => {
    await render();

    await press('[data-testid="control-AC-3"]', 'review-reject');
    await submitReview();

    expect(send).toHaveBeenCalledWith('control', 'ac-3', { status: 'REJECTED', comment: null });
    expect(show).toHaveBeenCalledWith('Control rejected');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('shows the mapping rule in the dialog when an approval is blocked, and reloads', async () => {
    const detail = 'Mapping m-1 needs an approved requirement and control. Approve them first.';
    send.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { detail } })));
    await render();

    await press('[data-testid="mapping-m-1"]', 'review-approve');
    await submitReview();

    expect(send).toHaveBeenCalledWith('mapping', 'm-1', { status: 'APPROVED', comment: null });
    expect(dialog().open).toBe(true);
    expect(text('review-error')).toBe(detail);
    expect(show).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('explains a 404 and reloads, and other failures without reloading', async () => {
    send.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await render();

    await press('[data-testid="control-AC-3"]', 'review-approve');
    await submitReview();
    expect(text('review-error')).toBe('This control no longer exists. The page has been refreshed.');
    expect(get).toHaveBeenCalledTimes(2);

    send.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await submitReview();
    expect(text('review-error')).toBe('The review could not be saved. Try again later.');
    expect(get).toHaveBeenCalledTimes(2);

    await press('[data-testid="review-dialog"]', 'review-cancel');
    expect(dialog().open).toBe(false);
  });

  it('shows a loading message until the dashboard arrives', async () => {
    const pending = new Subject<Dashboard>();
    get.mockReturnValue(pending);
    await render();

    expect(text('loading')).toBe('Loading the review queue…');

    pending.next(full);
    await settle();
    expect(page.querySelector('[data-testid="loading"]')).toBeNull();
  });

  it('shows a message when the dashboard cannot be loaded', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));
    await render();

    expect(text('load-error')).toBe('The review queue could not be loaded. Try again later.');
    expect(page.querySelector('[data-testid="summary"]')).toBeNull();
  });
});
