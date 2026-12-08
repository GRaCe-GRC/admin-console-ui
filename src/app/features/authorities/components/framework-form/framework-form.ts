import { Component, ElementRef, computed, effect, input, output, untracked, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CreateFrameworkRequest, UpdateFrameworkRequest } from '../../models/framework';

type FrameworkField = 'name' | 'shortName' | 'citation';

@Component({
  selector: 'app-framework-form',
  imports: [ReactiveFormsModule],
  templateUrl: './framework-form.html',
  styleUrl: './framework-form.scss',
})
export class FrameworkForm {
  readonly authorityName = input('');
  readonly current = input<UpdateFrameworkRequest | null>(null);
  readonly submitting = input(false);
  readonly serverErrors = input<Record<string, string> | null>(null);
  readonly formError = input<string | null>(null);
  readonly create = output<Omit<CreateFrameworkRequest, 'authorityId'>>();
  readonly save = output<UpdateFrameworkRequest>();
  readonly cancelled = output<void>();

  protected readonly editing = computed(() => this.current() !== null);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    shortName: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
    citation: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
    enabled: new FormControl(true, { nonNullable: true }),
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
    this.nameInput().nativeElement.focus();
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, shortName, citation, enabled } = this.form.getRawValue();
    const values = { name: name.trim(), shortName: shortName.trim() || null, citation: citation.trim() || null };
    if (this.editing()) {
      this.save.emit({ ...values, enabled });
    } else {
      this.create.emit(values);
    }
  }

  protected fieldError(field: FrameworkField): string | null {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) {
      return null;
    }
    if (control.errors['server']) {
      return control.errors['server'];
    }
    if (control.errors['required']) {
      return "Enter the framework's name.";
    }
    if (control.errors['maxlength']) {
      return 'Use at most 255 characters.';
    }
    return null;
  }

  private fill(current: UpdateFrameworkRequest | null): void {
    this.form.reset({
      name: current?.name ?? '',
      shortName: current?.shortName ?? '',
      citation: current?.citation ?? '',
      enabled: current?.enabled ?? true,
    });
  }
}
