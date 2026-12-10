import { Component, computed, input } from '@angular/core';
import { ReviewStatus } from '../../../core/dashboard/dashboard';
import { reviewLabel, reviewTone } from '../review-status';

@Component({
  selector: 'app-review-status-pill',
  templateUrl: './review-status-pill.html',
  styleUrl: './review-status-pill.scss',
})
export class ReviewStatusPill {
  readonly status = input.required<ReviewStatus>();

  protected readonly label = computed(() => reviewLabel(this.status()));
  protected readonly tone = computed(() => reviewTone(this.status()));
}
