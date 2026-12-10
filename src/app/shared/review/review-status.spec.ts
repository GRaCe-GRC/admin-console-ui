import { HttpErrorResponse } from '@angular/common/http';
import { DashboardReview } from '../../core/dashboard/dashboard';
import {
  ReviewTarget,
  reviewAction,
  reviewDecision,
  reviewErrorMessage,
  reviewLabel,
  reviewTitle,
  reviewToast,
  reviewTone,
} from './review-status';

describe('review status', () => {
  const reviewed: DashboardReview = {
    status: 'APPROVED',
    reviewedBy: 'admin-console',
    reviewedAt: '2026-12-10T09:30:00Z',
    reviewComment: null,
  };

  it('labels each status for the pills', () => {
    expect(reviewLabel('PENDING')).toBe('Pending review');
    expect(reviewLabel('APPROVED')).toBe('Approved');
    expect(reviewLabel('REJECTED')).toBe('Rejected');
    expect(reviewLabel('UNKNOWN')).toBe('Unknown');
  });

  it('gives pending an amber, approved a green and rejected a red tone', () => {
    expect(reviewTone('PENDING')).toBe('warn');
    expect(reviewTone('APPROVED')).toBe('ok');
    expect(reviewTone('REJECTED')).toBe('danger');
    expect(reviewTone('UNKNOWN')).toBe('off');
  });

  it('falls back to unknown for a status added later', () => {
    const later = 'ARCHIVED' as DashboardReview['status'];

    expect(reviewLabel(later)).toBe('Unknown');
    expect(reviewTone(later)).toBe('off');
  });

  it('describes the latest decision and who made it', () => {
    expect(reviewDecision(reviewed)).toBe('Approved by admin-console');
    expect(reviewDecision({ ...reviewed, status: 'REJECTED' })).toBe('Rejected by admin-console');
    expect(reviewDecision({ ...reviewed, status: 'PENDING' })).toBe('Sent back for review by admin-console');
    expect(reviewDecision({ ...reviewed, reviewedBy: null })).toBe('Approved');
  });

  it('has no decision until the first review', () => {
    expect(reviewDecision({ ...reviewed, reviewedBy: null, reviewedAt: null })).toBeNull();
  });
});

describe('review actions', () => {
  const target: ReviewTarget = { kind: 'mapping', id: 'm-1', label: 'Art. 5(1) ↔ AC-2', status: 'APPROVED' };

  function failure(status: number, body: unknown = null): HttpErrorResponse {
    return new HttpErrorResponse({ status, error: body });
  }

  it('names each action', () => {
    expect(reviewAction('APPROVED')).toBe('Approve');
    expect(reviewAction('REJECTED')).toBe('Reject');
    expect(reviewAction('PENDING')).toBe('Reopen');
  });

  it('titles the dialog with the action and the kind of item', () => {
    expect(reviewTitle(target)).toBe('Approve mapping');
    expect(reviewTitle({ ...target, kind: 'requirement', status: 'REJECTED' })).toBe('Reject requirement');
    expect(reviewTitle({ ...target, kind: 'control', status: 'PENDING' })).toBe('Reopen control');
  });

  it('confirms each decision in a toast', () => {
    expect(reviewToast({ ...target, kind: 'requirement' })).toBe('Requirement approved');
    expect(reviewToast({ ...target, kind: 'control', status: 'REJECTED' })).toBe('Control rejected');
    expect(reviewToast({ ...target, status: 'PENDING' })).toBe('Mapping reopened');
  });

  it('shows the server message of a 409, such as the mapping rule', () => {
    const detail = 'Mapping m-1 needs an approved requirement and control. Approve them first.';

    expect(reviewErrorMessage(failure(409, { detail }), 'mapping')).toBe(detail);
    expect(reviewErrorMessage(failure(409), 'control')).toBe('This control already has this status. The page has been refreshed.');
  });

  it('explains a 404 and a comment that is too long', () => {
    expect(reviewErrorMessage(failure(404), 'requirement')).toBe('This requirement no longer exists. The page has been refreshed.');
    expect(reviewErrorMessage(failure(400, { errors: { comment: 'size must be between 0 and 2000' } }), 'control')).toBe(
      'size must be between 0 and 2000',
    );
    expect(reviewErrorMessage(failure(400, { detail: 'Bad status' }), 'control')).toBe('Bad status');
    expect(reviewErrorMessage(failure(400), 'control')).toBe('The review could not be saved.');
  });

  it('asks to try again later for any other failure', () => {
    expect(reviewErrorMessage(failure(502), 'mapping')).toBe('The review could not be saved. Try again later.');
  });
});
