import { Component, ElementRef, computed, effect, input, output, untracked, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CreateRequirementRequest, RequirementOption, UpdateRequirementRequest } from '../../models/requirement';

type RequirementField = 'provisionRef' | 'heading' | 'text' | 'parentRequirementId';

@Component({
  selector: 'app-requirement-form',
  imports: [ReactiveFormsModule],
  templateUrl: './requirement-form.html',
  styleUrl: './requirement-form.scss',
})
export class RequirementForm {
  readonly options = input<RequirementOption[]>([]);
  readonly current = input<UpdateRequirementRequest | null>(null);
  readonly submitting = input(false);
  readonly serverErrors = input<Record<string, string> | null>(null);
  readonly formError = input<string | null>(null);
  readonly create = output<Omit<CreateRequirementRequest, 'fileId'>>();
  readonly save = output<UpdateRequirementRequest>();
  readonly cancelled = output<void>();

  protected readonly editing = computed(() => this.current() !== null);
  private parentId: string | null = null;
  private readonly provisionInput = viewChild.required<ElementRef<HTMLInputElement>>('provisionInput');

  protected readonly form = new FormGroup({
    provisionRef: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    heading: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
    text: new FormControl('', { nonNullable: true }),
    parentRequirementId: new FormControl('', { nonNullable: true }),
  });

  protected readonly indented = computed(() =>
    this.options().map((option) => ({
      id: option.requirement.id,
      label: '  '.repeat(option.level) + this.labelOf(option),
    })),
  );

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

  reset(parentId: string | null = null): void {
    this.parentId = parentId;
    this.fill(this.current());
  }

  focus(): void {
    this.provisionInput().nativeElement.focus();
  }

  protected placement(): string {
    const parentId = this.form.controls.parentRequirementId.value;
    const parent = this.options().find((option) => option.requirement.id === parentId);
    return parent
      ? `Added under ${this.labelOf(parent)}. Clear Parent to add it at the top level.`
      : 'Added at the top level of the file.';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { provisionRef, heading, text, parentRequirementId } = this.form.getRawValue();
    const values = { provisionRef: provisionRef.trim(), heading: heading.trim() || null, text: text.trim() || null };
    if (this.editing()) {
      this.save.emit(values);
    } else {
      this.create.emit({ parentRequirementId: parentRequirementId || null, ...values });
    }
  }

  protected fieldError(field: RequirementField): string | null {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) {
      return null;
    }
    if (control.errors['server']) {
      return control.errors['server'];
    }
    if (control.errors['required']) {
      return 'Enter the provision, for example Art. 5(2).';
    }
    if (control.errors['maxlength']) {
      return 'Use at most 255 characters.';
    }
    return null;
  }

  private fill(current: UpdateRequirementRequest | null): void {
    if (current) {
      this.form.reset({ provisionRef: current.provisionRef, heading: current.heading ?? '', text: current.text ?? '', parentRequirementId: '' });
      return;
    }
    const parentId = this.parentId;
    const known = this.options().some((option) => option.requirement.id === parentId);
    this.form.reset({ parentRequirementId: known && parentId ? parentId : '' });
  }

  private labelOf(option: RequirementOption): string {
    const { provisionRef, heading } = option.requirement;
    return heading ? `${provisionRef} ${heading}` : provisionRef;
  }
}
