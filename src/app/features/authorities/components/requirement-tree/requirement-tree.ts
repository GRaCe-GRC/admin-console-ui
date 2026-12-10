import { Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';
import { DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { ReviewActions } from '../../../../shared/review/review-actions/review-actions';
import { ReviewStatusPill } from '../../../../shared/review/review-status-pill/review-status-pill';
import { ReviewDecision } from '../../../../shared/review/review-status';

export interface RequirementReview {
  requirement: DashboardRequirement;
  status: ReviewDecision;
}

interface TreeRow {
  requirement: DashboardRequirement;
  level: number;
  parentId: string | null;
  position: number;
  siblings: number;
  hasChildren: boolean;
  expanded: boolean;
}

@Component({
  selector: 'app-requirement-tree',
  imports: [ReviewActions, ReviewStatusPill],
  templateUrl: './requirement-tree.html',
  styleUrl: './requirement-tree.scss',
})
export class RequirementTree {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly requirements = input.required<DashboardRequirement[]>();
  readonly selectedId = input<string | null>(null);
  readonly unmappedOnly = input(false);
  readonly selected = output<DashboardRequirement>();
  readonly edit = output<DashboardRequirement>();
  readonly remove = output<DashboardRequirement>();
  readonly review = output<RequirementReview>();

  private readonly overrides = signal<ReadonlyMap<string, boolean>>(new Map());
  private readonly activeId = signal<string | null>(null);

  protected readonly rows = computed(() => {
    const rows: TreeRow[] = [];
    this.addRows(this.requirements(), 1, null, rows);
    return rows;
  });
  protected readonly focusId = computed(() => {
    const ids = this.rows().map((row) => row.requirement.id);
    for (const candidate of [this.activeId(), this.selectedId()]) {
      if (candidate && ids.includes(candidate)) {
        return candidate;
      }
    }
    return ids[0] ?? null;
  });

  expand(id: string): void {
    this.overrides.update((current) => new Map(current).set(id, true));
  }

  protected mappedLabel(requirement: DashboardRequirement): string {
    const count = requirement.mappedControls.length;
    return `${count} mapped ${count === 1 ? 'control' : 'controls'}`;
  }

  protected onClick(row: TreeRow, event: MouseEvent): void {
    this.activeId.set(row.requirement.id);
    const target = event.target as HTMLElement;
    if (target.closest('app-review-actions')) {
      return;
    } else if (target.closest('.icon-btn.edit')) {
      this.edit.emit(row.requirement);
    } else if (target.closest('.icon-btn')) {
      this.remove.emit(row.requirement);
    } else if (target.closest('.twisty')) {
      this.toggle(row);
    } else {
      this.selected.emit(row.requirement);
    }
  }

  protected onKeydown(row: TreeRow, event: KeyboardEvent): void {
    const rows = this.rows();
    const index = rows.indexOf(row);
    switch (event.key) {
      case 'ArrowDown':
        this.focus(rows[index + 1]);
        break;
      case 'ArrowUp':
        this.focus(rows[index - 1]);
        break;
      case 'Home':
        this.focus(rows[0]);
        break;
      case 'End':
        this.focus(rows[rows.length - 1]);
        break;
      case 'ArrowRight':
        if (row.hasChildren && !row.expanded) {
          this.toggle(row);
        } else if (row.hasChildren) {
          this.focus(rows[index + 1]);
        }
        break;
      case 'ArrowLeft':
        if (row.hasChildren && row.expanded && !this.unmappedOnly()) {
          this.toggle(row);
        } else {
          this.focus(rows.find((candidate) => candidate.requirement.id === row.parentId));
        }
        break;
      case 'Enter':
      case ' ':
        this.selected.emit(row.requirement);
        break;
      case 'Delete':
        this.remove.emit(row.requirement);
        break;
      case 'e':
        if (event.ctrlKey || event.metaKey || event.altKey) {
          return;
        }
        this.edit.emit(row.requirement);
        break;
      case 'a':
      case 'r':
        if (event.ctrlKey || event.metaKey || event.altKey || row.requirement.status !== 'PENDING') {
          return;
        }
        this.review.emit({ requirement: row.requirement, status: event.key === 'a' ? 'APPROVED' : 'REJECTED' });
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  private toggle(row: TreeRow): void {
    if (this.unmappedOnly()) {
      return;
    }
    this.overrides.update((current) => new Map(current).set(row.requirement.id, !row.expanded));
  }

  private focus(row: TreeRow | undefined): void {
    if (!row) {
      return;
    }
    this.activeId.set(row.requirement.id);
    this.host.nativeElement.querySelector<HTMLElement>(`[data-id="${row.requirement.id}"]`)?.focus();
  }

  private addRows(requirements: DashboardRequirement[], level: number, parentId: string | null, rows: TreeRow[]): void {
    const shown = requirements.filter((requirement) => this.isShown(requirement));
    shown.forEach((requirement, index) => {
      const hasChildren = requirement.children.some((child) => this.isShown(child));
      const expanded = hasChildren && (this.unmappedOnly() || (this.overrides().get(requirement.id) ?? level === 1));
      rows.push({ requirement, level, parentId, position: index + 1, siblings: shown.length, hasChildren, expanded });
      if (expanded) {
        this.addRows(requirement.children, level + 1, requirement.id, rows);
      }
    });
  }

  private isShown(requirement: DashboardRequirement): boolean {
    if (!this.unmappedOnly()) {
      return true;
    }
    return requirement.children.length > 0
      ? requirement.children.some((child) => this.isShown(child))
      : requirement.mappedControls.length === 0;
  }
}
