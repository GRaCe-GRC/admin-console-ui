import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { DashboardStore } from '../../../../core/dashboard/dashboard-store';
import { Notifications } from '../../../../core/notifications/notifications';
import { ReviewDialog } from '../../../../shared/review/review-dialog/review-dialog';
import { ReviewRequest, ReviewTarget, reviewErrorMessage, reviewToast } from '../../../../shared/review/review-status';
import { PendingControls } from '../../components/pending-controls/pending-controls';
import { PendingMappings } from '../../components/pending-mappings/pending-mappings';
import { PendingRequirements } from '../../components/pending-requirements/pending-requirements';
import { ReviewApi } from '../../data-access/review-api';
import { reviewQueue } from '../../models/review-queue';

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

@Component({
  selector: 'app-review-page',
  imports: [PendingControls, PendingMappings, PendingRequirements, ReviewDialog],
  templateUrl: './review-page.html',
  styleUrl: './review-page.scss',
})
export class ReviewPage implements OnInit {
  private readonly store = inject(DashboardStore);
  private readonly api = inject(ReviewApi);
  private readonly notifications = inject(Notifications);
  private readonly reviewForm = viewChild(ReviewDialog);
  private readonly reviewDialog = viewChild<ElementRef<HTMLDialogElement>>('reviewDialog');

  protected readonly loading = computed(() => this.store.loading() && this.store.dashboard() === null);
  protected readonly loadError = computed(() => (this.store.loadFailed() ? 'The review queue could not be loaded. Try again later.' : null));
  protected readonly loaded = computed(() => this.store.dashboard() !== null);
  protected readonly queue = computed(() => reviewQueue(this.store.dashboard()));
  protected readonly total = computed(() => {
    const queue = this.queue();
    return queue.requirementCount + queue.controlCount + queue.mappings.length;
  });
  protected readonly requirementsLabel = computed(() => plural(this.queue().requirementCount, 'requirement', 'requirements'));
  protected readonly controlsLabel = computed(() => plural(this.queue().controlCount, 'control', 'controls'));
  protected readonly mappingsLabel = computed(() => plural(this.queue().mappings.length, 'mapping', 'mappings'));

  protected readonly reviewTarget = signal<ReviewTarget | null>(null);
  protected readonly reviewing = signal(false);
  protected readonly reviewError = signal<string | null>(null);

  ngOnInit(): void {
    this.store.load();
  }

  protected openReview(target: ReviewTarget): void {
    this.reviewTarget.set(target);
    this.reviewError.set(null);
    this.reviewForm()?.reset();
    this.reviewDialog()?.nativeElement.showModal();
    this.reviewForm()?.focus();
  }

  protected closeReview(): void {
    this.reviewDialog()?.nativeElement.close();
  }

  protected submitReview(request: ReviewRequest): void {
    const target = this.reviewTarget();
    if (!target) {
      return;
    }
    this.reviewing.set(true);
    this.reviewError.set(null);
    this.api.review(target.kind, target.id, request).subscribe({
      next: () => {
        this.reviewing.set(false);
        this.closeReview();
        this.notifications.show(reviewToast(target));
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.reviewing.set(false);
        this.reviewError.set(reviewErrorMessage(error, target.kind));
        if (error.status === 404 || error.status === 409) {
          this.store.reload();
        }
      },
    });
  }
}
