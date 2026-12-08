import { Component, ElementRef, effect, input, output, untracked, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CreateControlGroupRequest, UpdateControlGroupRequest } from '../../models/control-group';
import { GroupRow } from '../../models/control-tree';

type GroupField = 'parentGroupId' | 'groupRef' | 'title';

const REQUIRED: Record<GroupField, string> = {
  parentGroupId: '',
  groupRef: "Enter the group's reference.",
  title: "Enter the group's title.",
};

@Component({
  selector: 'app-control-group-form',
  imports: [ReactiveFormsModule],
  templateUrl: './control-group-form.html',
  styleUrl: './control-group-form.scss',
})
export class ControlGroupForm {
  readonly groups = input<GroupRow[]>([]);
  readonly current = input<UpdateControlGroupRequest | null>(null);
  readonly submitting = input(false);
  readonly serverErrors = input<Record<string, string> | null>(null);
  readonly formError = input<string | null>(null);
  readonly create = output<CreateControlGroupRequest>();
  readonly save = output<UpdateControlGroupRequest>();
  readonly cancelled = output<void>();

  private readonly refInput = viewChild.required<ElementRef<HTMLInputElement>>('refInput');

  protected readonly form = new FormGroup({
    parentGroupId: new FormControl('', { nonNullable: true }),
    groupRef: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
  });

  constructor() {
    effect(() => {
      this.current();
      untracked(() => this.reset());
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
    const current = this.current();
    this.form.reset(
      current ? { parentGroupId: current.parentGroupId ?? '', groupRef: current.groupRef, title: current.title } : undefined,
    );
  }

  focus(): void {
    this.refInput().nativeElement.focus();
  }

  protected indent(row: GroupRow): string {
    return '   '.repeat(row.depth);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { parentGroupId, groupRef, title } = this.form.getRawValue();
    const request = { parentGroupId: parentGroupId || null, groupRef: groupRef.trim(), title: title.trim() };
    if (this.current()) {
      this.save.emit(request);
    } else {
      this.create.emit(request);
    }
  }

  protected fieldError(field: GroupField): string | null {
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
