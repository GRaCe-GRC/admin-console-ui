import { Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { RequirementOption } from '../../models/requirement-option';

export interface RequirementPick {
  requirementId: string;
  rationale: string | null;
}

@Component({
  selector: 'app-requirement-picker',
  templateUrl: './requirement-picker.html',
  styleUrl: './requirement-picker.scss',
})
export class RequirementPicker {
  readonly options = input<RequirementOption[]>([]);
  readonly mappedIds = input<string[]>([]);
  readonly controlLabel = input('');
  readonly submitting = input(false);
  readonly error = input<string | null>(null);
  readonly picked = output<RequirementPick>();
  readonly cancelled = output<void>();

  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly query = signal('');
  protected readonly rationale = signal('');
  protected readonly items = computed(() => {
    const mapped = new Set(this.mappedIds());
    const query = this.query().trim().toLowerCase();
    return this.options()
      .filter(({ requirement, framework }) =>
        [requirement.provisionRef, requirement.heading, framework.name, framework.shortName].some((value) => value?.toLowerCase().includes(query)),
      )
      .map((option) => ({ ...option, mapped: mapped.has(option.requirement.id) }));
  });

  reset(): void {
    this.query.set('');
    this.rationale.set('');
  }

  focus(): void {
    this.searchInput().nativeElement.focus();
  }

  protected pick(option: RequirementOption & { mapped: boolean }): void {
    if (option.mapped || this.submitting()) {
      return;
    }
    this.picked.emit({ requirementId: option.requirement.id, rationale: this.rationale().trim() || null });
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }
}
