import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardControl } from '../../../../core/dashboard/dashboard';
import { ReviewActions } from '../../../../shared/review/review-actions/review-actions';
import { ReviewStatusPill } from '../../../../shared/review/review-status-pill/review-status-pill';
import { ReviewDecision, ReviewTarget } from '../../../../shared/review/review-status';
import { PendingGroup, controlLabel } from '../../models/review-queue';

@Component({
  selector: 'app-pending-controls',
  imports: [ReviewActions, ReviewStatusPill, RouterLink],
  templateUrl: './pending-controls.html',
  styleUrl: './pending-controls.scss',
})
export class PendingControls {
  readonly groups = input.required<PendingGroup[]>();
  readonly review = output<ReviewTarget<'control'>>();

  protected emit(control: DashboardControl, status: ReviewDecision): void {
    this.review.emit({ kind: 'control', id: control.id, label: controlLabel(control), status });
  }
}
