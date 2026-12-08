import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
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

  protected readonly ungrouped = UNGROUPED;
  protected readonly nodes = computed(() =>
    this.groups().map((row) => ({ ...row, count: controlRows(row.group.controls).length })),
  );
}
