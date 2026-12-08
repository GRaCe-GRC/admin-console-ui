import { Component, computed, input, output } from '@angular/core';
import { DashboardRequirement } from '../../../../core/dashboard/dashboard';

@Component({
  selector: 'app-requirement-delete-dialog',
  templateUrl: './requirement-delete-dialog.html',
  styleUrl: './requirement-delete-dialog.scss',
})
export class RequirementDeleteDialog {
  readonly requirement = input<DashboardRequirement | null>(null);
  readonly deleting = input(false);
  readonly error = input<string | null>(null);
  readonly confirmed = output<DashboardRequirement>();
  readonly cancelled = output<void>();

  protected readonly label = computed(() => {
    const requirement = this.requirement();
    if (!requirement) {
      return '';
    }
    return requirement.heading ? `${requirement.provisionRef} ${requirement.heading}` : requirement.provisionRef;
  });
  protected readonly childCount = computed(() => this.requirement()?.children.length ?? 0);
  protected readonly mappedCount = computed(() => this.requirement()?.mappedControls.length ?? 0);
  protected readonly blocked = computed(() => this.childCount() > 0 || this.mappedCount() > 0);
  protected readonly blockedMessage = computed(() => {
    const count = this.childCount();
    if (count === 0) {
      return null;
    }
    const children = `${count} ${count === 1 ? 'child requirement' : 'child requirements'}`;
    return `It has ${children}. Delete ${count === 1 ? 'it' : 'them'} first, then delete this requirement.`;
  });
  protected readonly mappedMessage = computed(() => {
    const count = this.mappedCount();
    if (count === 0) {
      return null;
    }
    const controls = `${count} ${count === 1 ? 'mapped control' : 'mapped controls'}`;
    return `It has ${controls}. Remove ${count === 1 ? 'it' : 'them'} first, then delete this requirement.`;
  });

  protected confirm(): void {
    const requirement = this.requirement();
    if (requirement) {
      this.confirmed.emit(requirement);
    }
  }
}
