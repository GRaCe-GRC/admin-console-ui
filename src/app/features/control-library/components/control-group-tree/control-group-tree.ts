import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardControlGroup } from '../../../../core/dashboard/dashboard';
import { GroupRow, UNGROUPED, controlRows } from '../../models/control-tree';

@Component({
  selector: 'app-control-group-tree',
  imports: [RouterLink],
  templateUrl: './control-group-tree.html',
  styleUrl: './control-group-tree.scss',
})
export class ControlGroupTree {
  readonly groups = input.required<GroupRow[]>();
  readonly selectedId = input<string | null>(null);
  readonly ungroupedCount = input(0);
  readonly edit = output<DashboardControlGroup>();
  readonly remove = output<DashboardControlGroup>();

  protected readonly ungrouped = UNGROUPED;
  protected readonly nodes = computed(() =>
    this.groups().map((row) => ({ ...row, count: controlRows(row.group.controls).length })),
  );
}
