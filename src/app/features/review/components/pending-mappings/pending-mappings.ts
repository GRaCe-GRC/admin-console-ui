import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReviewActions } from '../../../../shared/review/review-actions/review-actions';
import { ReviewStatusPill } from '../../../../shared/review/review-status-pill/review-status-pill';
import { ReviewDecision, ReviewTarget } from '../../../../shared/review/review-status';
import { PendingMapping, blocksApproval, mappingLabel } from '../../models/review-queue';

@Component({
  selector: 'app-pending-mappings',
  imports: [ReviewActions, ReviewStatusPill, RouterLink],
  templateUrl: './pending-mappings.html',
  styleUrl: './pending-mappings.scss',
})
export class PendingMappings {
  readonly mappings = input.required<PendingMapping[]>();
  readonly review = output<ReviewTarget<'mapping'>>();

  protected readonly label = mappingLabel;
  protected readonly blocked = blocksApproval;

  protected emit(pending: PendingMapping, status: ReviewDecision): void {
    this.review.emit({ kind: 'mapping', id: pending.mapping.mappingId, label: mappingLabel(pending), status });
  }
}
