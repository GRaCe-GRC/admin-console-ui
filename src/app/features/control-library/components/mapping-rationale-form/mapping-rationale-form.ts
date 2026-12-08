import { Component, ElementRef, effect, input, output, untracked, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { UpdateMappingRequest } from '../../models/mapping';

@Component({
  selector: 'app-mapping-rationale-form',
  imports: [ReactiveFormsModule],
  templateUrl: './mapping-rationale-form.html',
  styleUrl: './mapping-rationale-form.scss',
})
export class MappingRationaleForm {
  readonly requirementLabel = input('');
  readonly current = input<string | null>(null);
  readonly submitting = input(false);
  readonly serverErrors = input<Record<string, string> | null>(null);
  readonly formError = input<string | null>(null);
  readonly save = output<UpdateMappingRequest>();
  readonly cancelled = output<void>();

  private readonly rationaleInput = viewChild.required<ElementRef<HTMLTextAreaElement>>('rationaleInput');

  protected readonly form = new FormGroup({
    rationale: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      this.current();
      untracked(() => this.reset());
    });
    effect(() => {
      const message = this.serverErrors()?.['rationale'];
      if (message) {
        this.form.controls.rationale.setErrors({ server: message });
        this.form.controls.rationale.markAsTouched();
      }
    });
  }

  reset(): void {
    this.form.reset({ rationale: this.current() ?? '' });
  }

  focus(): void {
    this.rationaleInput().nativeElement.focus();
  }

  protected fieldError(): string | null {
    const control = this.form.controls.rationale;
    return control.touched ? (control.errors?.['server'] ?? null) : null;
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.save.emit({ rationale: this.form.getRawValue().rationale.trim() || null });
  }
}
