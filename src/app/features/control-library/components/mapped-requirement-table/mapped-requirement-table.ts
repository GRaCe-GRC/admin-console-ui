import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardMappedRequirement } from '../../../../core/dashboard/dashboard';
import { ReviewActions } from '../../../../shared/review/review-actions/review-actions';
import { ReviewDetails } from '../../../../shared/review/review-details/review-details';
import { ReviewStatusPill } from '../../../../shared/review/review-status-pill/review-status-pill';
import { ReviewDecision } from '../../../../shared/review/review-status';

export interface MappingReview {
  mapping: DashboardMappedRequirement;
  status: ReviewDecision;
}

@Component({
  selector: 'app-mapped-requirement-table',
  imports: [ReviewActions, ReviewDetails, ReviewStatusPill, RouterLink],
  templateUrl: './mapped-requirement-table.html',
  styleUrl: './mapped-requirement-table.scss',
})
export class MappedRequirementTable {
  readonly mappings = input.required<DashboardMappedRequirement[]>();
  readonly removing = input<string | null>(null);
  readonly edit = output<DashboardMappedRequirement>();
  readonly remove = output<DashboardMappedRequirement>();
  readonly review = output<MappingReview>();
}
