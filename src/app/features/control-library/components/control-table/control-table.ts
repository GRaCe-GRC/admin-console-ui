import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardControl } from '../../../../core/dashboard/dashboard';
import { ReviewActions } from '../../../../shared/review/review-actions/review-actions';
import { ReviewStatusPill } from '../../../../shared/review/review-status-pill/review-status-pill';
import { ReviewDecision } from '../../../../shared/review/review-status';
import { ControlRow } from '../../models/control-tree';

export interface ControlReview {
  control: DashboardControl;
  status: ReviewDecision;
}

@Component({
  selector: 'app-control-table',
  imports: [ReviewActions, ReviewStatusPill, RouterLink],
  templateUrl: './control-table.html',
  styleUrl: './control-table.scss',
})
export class ControlTable {
  readonly rows = input.required<ControlRow[]>();
  readonly emptyText = input('');
  readonly edit = output<DashboardControl>();
  readonly remove = output<DashboardControl>();
  readonly review = output<ControlReview>();

  protected mappedLabel(row: ControlRow): string {
    const count = row.control.mappedRequirements.length;
    return `${count} ${count === 1 ? 'requirement' : 'requirements'}`;
  }
}
