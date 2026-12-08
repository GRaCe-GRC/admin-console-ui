import { Component, ElementRef, computed, effect, input, output, untracked, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CURRENT_USER } from '../../../../core/auth/current-user';
import { CreateAuthorityRequest, UpdateAuthorityRequest } from '../../models/authority';

type AuthorityField = 'name' | 'jurisdiction';

const REQUIRED_MESSAGES: Record<AuthorityField, string> = {
  name: "Enter the authority's name.",
  jurisdiction: 'Enter the jurisdiction, for example EU or UK.',
};

@Component({
  selector: 'app-authority-form',
  imports: [ReactiveFormsModule],
  templateUrl: './authority-form.html',
  styleUrl: './authority-form.scss',
})
export class AuthorityForm {
  readonly current = input<UpdateAuthorityRequest | null>(null);
  readonly submitting = input(false);
  readonly serverErrors = input<Record<string, string> | null>(null);
  readonly formError = input<string | null>(null);
  readonly create = output<CreateAuthorityRequest>();
  readonly save = output<UpdateAuthorityRequest>();
  readonly cancelled = output<void>();

  protected readonly userName = CURRENT_USER.name;
  protected readonly editing = computed(() => this.current() !== null);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    jurisdiction: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(255)],
    }),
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
    const { name, jurisdiction, enabled } = this.form.getRawValue();
    if (this.editing()) {
      this.save.emit({ name, jurisdiction, enabled });
    } else {
      this.create.emit({ name, jurisdiction });
    }
  }

  protected fieldError(field: AuthorityField): string | null {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) {
      return null;
    }
    if (control.errors['server']) {
      return control.errors['server'];
    }
    if (control.errors['required']) {
      return REQUIRED_MESSAGES[field];
    }
    if (control.errors['maxlength']) {
      return 'Use at most 255 characters.';
    }
    return null;
  }

  private fill(current: UpdateAuthorityRequest | null): void {
    this.form.reset(
      current
        ? { name: current.name, jurisdiction: current.jurisdiction, enabled: current.enabled }
        : { name: '', jurisdiction: '', enabled: true },
    );
  }
}
