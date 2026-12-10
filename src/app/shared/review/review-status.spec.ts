import { DashboardReview } from '../../core/dashboard/dashboard';
import { reviewDecision, reviewLabel, reviewTone } from './review-status';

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
