import { HttpErrorResponse } from '@angular/common/http';
import { DashboardReview, ReviewStatus } from '../../core/dashboard/dashboard';
import { detailOf, fieldErrorsOf } from '../../core/http/problem-detail';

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

export type ReviewKind = 'requirement' | 'control' | 'mapping';

export type ReviewDecision = 'APPROVED' | 'REJECTED' | 'PENDING';

export interface ReviewTarget<K extends ReviewKind = ReviewKind> {
  kind: K;
  id: string;
  label: string;
  status: ReviewDecision;
}

export interface ReviewRequest {
  status: ReviewDecision;
  comment: string | null;
}

export const MAX_REVIEW_COMMENT = 2000;

const KIND_NAMES: Record<ReviewKind, string> = {
  requirement: 'Requirement',
  control: 'Control',
  mapping: 'Mapping',
};

const ACTIONS: Record<ReviewDecision, string> = {
  APPROVED: 'Approve',
  REJECTED: 'Reject',
  PENDING: 'Reopen',
};

const DONE: Record<ReviewDecision, string> = {
  APPROVED: 'approved',
  REJECTED: 'rejected',
  PENDING: 'reopened',
};

export function reviewAction(status: ReviewDecision): string {
  return ACTIONS[status];
}

export function reviewTitle(target: ReviewTarget): string {
  return `${ACTIONS[target.status]} ${target.kind}`;
}

export function reviewToast(target: ReviewTarget): string {
  return `${KIND_NAMES[target.kind]} ${DONE[target.status]}`;
}

export function reviewErrorMessage(error: HttpErrorResponse, kind: ReviewKind): string {
  switch (error.status) {
    case 400:
      return fieldErrorsOf(error)?.['comment'] ?? detailOf(error) ?? 'The review could not be saved.';
    case 404:
      return `This ${kind} no longer exists. The page has been refreshed.`;
    case 409:
      return detailOf(error) ?? `This ${kind} already has this status. The page has been refreshed.`;
    default:
      return 'The review could not be saved. Try again later.';
  }
}
