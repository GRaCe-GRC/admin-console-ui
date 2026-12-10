import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { ReviewActions } from '../../../../shared/review/review-actions/review-actions';
import { ReviewStatusPill } from '../../../../shared/review/review-status-pill/review-status-pill';
import { ReviewDecision, ReviewTarget } from '../../../../shared/review/review-status';
import { PendingFramework, requirementLabel } from '../../models/review-queue';

@Component({
  selector: 'app-pending-requirements',
  imports: [ReviewActions, ReviewStatusPill, RouterLink],
  templateUrl: './pending-requirements.html',
  styleUrl: './pending-requirements.scss',
})
export class PendingRequirements {
  readonly frameworks = input.required<PendingFramework[]>();
  readonly review = output<ReviewTarget<'requirement'>>();

  protected readonly label = requirementLabel;

  protected emit(requirement: DashboardRequirement, status: ReviewDecision): void {
    this.review.emit({ kind: 'requirement', id: requirement.id, label: requirementLabel(requirement), status });
  }
}
