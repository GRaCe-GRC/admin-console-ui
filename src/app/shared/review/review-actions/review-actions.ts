import { Component, input, output } from '@angular/core';
import { ReviewStatus } from '../../../core/dashboard/dashboard';
import { ReviewDecision } from '../review-status';

@Component({
  selector: 'app-review-actions',
  templateUrl: './review-actions.html',
  styleUrl: './review-actions.scss',
})
export class ReviewActions {
  readonly status = input.required<ReviewStatus>();
  readonly label = input.required<string>();
  readonly reopen = input(true);
  readonly buttonTabindex = input(0);
  readonly review = output<ReviewDecision>();
}
