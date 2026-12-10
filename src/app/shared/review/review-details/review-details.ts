import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { DashboardReview } from '../../../core/dashboard/dashboard';
import { reviewDecision } from '../review-status';

@Component({
  selector: 'app-review-details',
  imports: [DatePipe],
  templateUrl: './review-details.html',
  styleUrl: './review-details.scss',
})
export class ReviewDetails {
  readonly review = input.required<DashboardReview>();
  readonly compact = input(false);

  protected readonly decision = computed(() => reviewDecision(this.review()));
}
