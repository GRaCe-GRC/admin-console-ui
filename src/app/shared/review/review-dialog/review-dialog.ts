import { Component, ElementRef, computed, input, output, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAX_REVIEW_COMMENT, ReviewRequest, ReviewTarget, reviewAction, reviewTitle } from '../review-status';

const HINTS = {
  APPROVED: 'Approving counts it in coverage once everything it depends on is approved.',
  REJECTED: 'A rejected item stays visible, so the decision can be seen later.',
  PENDING: 'Reopening sends it back to the review queue.',
} as const;

@Component({
  selector: 'app-review-dialog',
  imports: [ReactiveFormsModule],
  templateUrl: './review-dialog.html',
  styleUrl: './review-dialog.scss',
})
export class ReviewDialog {
  readonly target = input<ReviewTarget | null>(null);
  readonly submitting = input(false);
  readonly error = input<string | null>(null);
  readonly submitted = output<ReviewRequest>();
  readonly cancelled = output<void>();

  private readonly commentInput = viewChild.required<ElementRef<HTMLTextAreaElement>>('commentInput');

  protected readonly max = MAX_REVIEW_COMMENT;
  protected readonly form = new FormGroup({
    comment: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(MAX_REVIEW_COMMENT)] }),
  });
  private readonly value = toSignal(this.form.controls.comment.valueChanges, { initialValue: '' });

  protected readonly title = computed(() => {
    const target = this.target();
    return target ? reviewTitle(target) : 'Review';
  });
  protected readonly action = computed(() => {
    const target = this.target();
    return target ? reviewAction(target.status) : 'Save';
  });
  protected readonly hint = computed(() => {
    const target = this.target();
    return target ? HINTS[target.status] : '';
  });
  protected readonly length = computed(() => this.value().length);
  protected readonly tooLong = computed(() => this.length() > MAX_REVIEW_COMMENT);

  reset(): void {
    this.form.reset({ comment: '' });
  }

  focus(): void {
    this.commentInput().nativeElement.focus();
  }

  protected submit(): void {
    const target = this.target();
    if (!target || this.form.invalid) {
      return;
    }
    this.submitted.emit({ status: target.status, comment: this.form.getRawValue().comment.trim() || null });
  }
}
