import { Component, ElementRef, computed, effect, input, output, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CreateControlRequest, UpdateControlRequest } from '../../models/control';
import { ControlRow, GroupRow, controlRows } from '../../models/control-tree';

type ControlField = 'groupId' | 'parentControlId' | 'controlRef' | 'title' | 'statement';

const REQUIRED: Record<ControlField, string> = {
  groupId: '',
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
  readonly current = input<UpdateControlRequest | null>(null);
  readonly groups = input<GroupRow[]>([]);
  readonly ungrouped = input<ControlRow[]>([]);
  readonly excludedIds = input<string[]>([]);
  readonly submitting = input(false);
  readonly serverErrors = input<Record<string, string> | null>(null);
  readonly formError = input<string | null>(null);
  readonly create = output<Omit<CreateControlRequest, 'groupId'>>();
  readonly save = output<UpdateControlRequest>();
  readonly cancelled = output<void>();

  private readonly refInput = viewChild.required<ElementRef<HTMLInputElement>>('refInput');

  protected readonly form = new FormGroup({
    groupId: new FormControl('', { nonNullable: true }),
    parentControlId: new FormControl('', { nonNullable: true }),
    controlRef: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    statement: new FormControl('', { nonNullable: true }),
  });

  private readonly selectedGroupId = signal('');

  protected readonly parentOptions = computed(() => {
    if (!this.current()) {
      return this.parents();
    }
    const groupId = this.selectedGroupId();
    const group = this.groups().find((row) => row.group.id === groupId)?.group;
    const rows = group ? controlRows(group.controls) : groupId ? [] : this.ungrouped();
    const excluded = new Set(this.excludedIds());
    return rows.filter((row) => !excluded.has(row.control.id));
  });

  constructor() {
    this.form.controls.groupId.valueChanges.pipe(takeUntilDestroyed()).subscribe((groupId) => {
      this.selectedGroupId.set(groupId);
      const parent = this.form.controls.parentControlId;
      if (parent.value && !this.parentOptions().some((row) => row.control.id === parent.value)) {
        parent.setValue('');
      }
    });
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
      current
        ? {
            groupId: current.groupId ?? '',
            parentControlId: current.parentControlId ?? '',
            controlRef: current.controlRef,
            title: current.title,
            statement: current.statement ?? '',
          }
        : undefined,
      { emitEvent: false },
    );
    this.selectedGroupId.set(this.form.controls.groupId.value);
  }

  focus(): void {
    this.refInput().nativeElement.focus();
  }

  protected indent(row: { depth: number }): string {
    return '   '.repeat(row.depth);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { groupId, parentControlId, controlRef, title, statement } = this.form.getRawValue();
    const request = {
      parentControlId: parentControlId || null,
      controlRef: controlRef.trim(),
      title: title.trim(),
      statement: statement.trim() || null,
    };
    if (this.current()) {
      this.save.emit({ groupId: groupId || null, ...request });
    } else {
      this.create.emit(request);
    }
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
