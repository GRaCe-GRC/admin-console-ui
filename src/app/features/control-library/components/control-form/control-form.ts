import { Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CreateControlRequest } from '../../models/control';
import { ControlRow } from '../../models/control-tree';

type ControlField = 'parentControlId' | 'controlRef' | 'title' | 'statement';

const REQUIRED: Record<ControlField, string> = {
  parentControlId: '',
  controlRef: "Enter the control's reference.",
  title: "Enter the control's title.",
  statement: '',
};

@Component({
  selector: 'app-control-form',
  imports: [ReactiveFormsModule],
  templateUrl: './control-form.html',
  styleUrl: './control-form.scss',
})
export class ControlForm {
  readonly groupLabel = input<string | null>(null);
  readonly parents = input<ControlRow[]>([]);
  readonly submitting = input(false);
  readonly serverErrors = input<Record<string, string> | null>(null);
  readonly formError = input<string | null>(null);
  readonly create = output<Omit<CreateControlRequest, 'groupId'>>();
  readonly cancelled = output<void>();

  private readonly refInput = viewChild.required<ElementRef<HTMLInputElement>>('refInput');

  protected readonly form = new FormGroup({
    parentControlId: new FormControl('', { nonNullable: true }),
    controlRef: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    statement: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      for (const [field, message] of Object.entries(this.serverErrors() ?? {})) {
        const control = this.form.get(field);
        control?.setErrors({ server: message });
        control?.markAsTouched();
      }
    });
  }

  reset(): void {
    this.form.reset();
  }

  focus(): void {
    this.refInput().nativeElement.focus();
  }

  protected indent(row: ControlRow): string {
    return '   '.repeat(row.depth);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { parentControlId, controlRef, title, statement } = this.form.getRawValue();
    this.create.emit({
      parentControlId: parentControlId || null,
      controlRef: controlRef.trim(),
      title: title.trim(),
      statement: statement.trim() || null,
    });
  }

  protected fieldError(field: ControlField): string | null {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) {
      return null;
    }
    if (control.errors['server']) {
      return control.errors['server'];
    }
    if (control.errors['required']) {
      return REQUIRED[field];
    }
    if (control.errors['maxlength']) {
      return 'Use at most 255 characters.';
    }
    return null;
  }
}
