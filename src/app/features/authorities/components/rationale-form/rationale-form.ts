import { Component, ElementRef, effect, input, output, untracked, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { DashboardMappedControl } from '../../../../core/dashboard/dashboard';
import { UpdateMappingRequest } from '../../models/mapping';

@Component({
  selector: 'app-rationale-form',
  imports: [ReactiveFormsModule],
  templateUrl: './rationale-form.html',
  styleUrl: './rationale-form.scss',
})
export class RationaleForm {
  readonly current = input<DashboardMappedControl | null>(null);
  readonly requirementLabel = input('');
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
      const current = this.current();
      untracked(() => this.fill(current));
    });
    effect(() => {
      for (const [field, message] of Object.entries(this.serverErrors() ?? {})) {
        const control = this.form.get(field);
        control?.setErrors({ server: message });
        control?.markAsTouched();
      }
    });
  }

  reset(): void {
    this.fill(this.current());
  }

  focus(): void {
    this.rationaleInput().nativeElement.focus();
  }

  protected submit(): void {
    this.save.emit({ rationale: this.form.getRawValue().rationale.trim() || null });
  }

  protected fieldError(): string | null {
    const control = this.form.controls.rationale;
    return control.touched && control.errors?.['server'] ? control.errors['server'] : null;
  }

  private fill(current: DashboardMappedControl | null): void {
    this.form.reset({ rationale: current?.rationale ?? '' });
  }
}
