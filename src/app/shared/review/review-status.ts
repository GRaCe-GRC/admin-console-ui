import { DashboardReview, ReviewStatus } from '../../core/dashboard/dashboard';

export type ReviewTone = 'warn' | 'ok' | 'danger' | 'off';

const LABELS: Record<ReviewStatus, string> = {
  PENDING: 'Pending review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  UNKNOWN: 'Unknown',
};

const TONES: Record<ReviewStatus, ReviewTone> = {
  PENDING: 'warn',
  APPROVED: 'ok',
  REJECTED: 'danger',
  UNKNOWN: 'off',
};

const DECISIONS: Record<ReviewStatus, string> = {
  PENDING: 'Sent back for review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  UNKNOWN: 'Reviewed',
};

export function reviewLabel(status: ReviewStatus): string {
  return LABELS[status] ?? LABELS.UNKNOWN;
}

export function reviewTone(status: ReviewStatus): ReviewTone {
  return TONES[status] ?? TONES.UNKNOWN;
}

export function reviewDecision(review: DashboardReview): string | null {
  if (!review.reviewedAt) {
    return null;
  }
  const decision = DECISIONS[review.status] ?? DECISIONS.UNKNOWN;
  return review.reviewedBy ? `${decision} by ${review.reviewedBy}` : decision;
}
