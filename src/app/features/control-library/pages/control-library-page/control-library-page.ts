import { Component, OnInit, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardStore } from '../../../../core/dashboard/dashboard-store';
import { ControlGroupTree } from '../../components/control-group-tree/control-group-tree';
import { ControlTable } from '../../components/control-table/control-table';
import { UNGROUPED, controlRows, groupRows } from '../../models/control-tree';

type LibraryView = 'group' | 'ungrouped' | 'missing' | 'none';

const TITLES: Record<Exclude<LibraryView, 'group'>, string> = {
  ungrouped: 'Ungrouped controls',
  missing: 'Group not found',
  none: 'Controls',
};

const EMPTY_TEXTS: Record<LibraryView, string> = {
  group: 'This group has no controls yet.',
  ungrouped: 'There are no ungrouped controls.',
  missing: 'There is no control group with this id. It may have been deleted.',
  none: 'There are no controls yet.',
};

@Component({
  selector: 'app-control-library-page',
  imports: [ControlGroupTree, ControlTable, RouterLink],
  templateUrl: './control-library-page.html',
  styleUrl: './control-library-page.scss',
})
export class ControlLibraryPage implements OnInit {
  private readonly store = inject(DashboardStore);

  readonly groupId = input<string | undefined>();

  protected readonly loading = computed(() => this.store.loading() && this.store.dashboard() === null);
  protected readonly loadError = computed(() => (this.store.loadFailed() ? 'The control library could not be loaded. Try again later.' : null));
  protected readonly loaded = computed(() => this.store.dashboard() !== null);
  protected readonly groups = computed(() => groupRows(this.store.dashboard()?.controlGroups ?? []));
  protected readonly ungroupedRows = computed(() => controlRows(this.store.dashboard()?.ungroupedControls ?? []));
  protected readonly selectedId = computed(() => {
    const requested = this.groupId();
    if (requested) {
      return requested;
    }
    return this.groups()[0]?.group.id ?? (this.ungroupedRows().length > 0 ? UNGROUPED : null);
  });
  protected readonly selectedGroup = computed(() => this.groups().find((row) => row.group.id === this.selectedId())?.group ?? null);
  protected readonly view = computed<LibraryView>(() => {
    const id = this.selectedId();
    if (this.selectedGroup()) {
      return 'group';
    }
    if (id === UNGROUPED) {
      return 'ungrouped';
    }
    return id === null ? 'none' : 'missing';
  });
  protected readonly rows = computed(() => {
    const group = this.selectedGroup();
    if (group) {
      return controlRows(group.controls);
    }
    return this.view() === 'ungrouped' ? this.ungroupedRows() : [];
  });
  protected readonly crumb = computed(() => {
    const view = this.view();
    return this.selectedGroup()?.title ?? TITLES[view === 'group' ? 'none' : view];
  });
  protected readonly tableTitle = computed(() => {
    const group = this.selectedGroup();
    const view = this.view();
    return group ? `${group.groupRef} · ${group.title}` : TITLES[view === 'group' ? 'none' : view];
  });
  protected readonly groupCount = computed(() => this.groups().length);
  protected readonly controlCount = computed(() => {
    const count = this.rows().length;
    return `${count} ${count === 1 ? 'control' : 'controls'}`;
  });
  protected readonly emptyText = computed(() => EMPTY_TEXTS[this.view()]);

  ngOnInit(): void {
    this.store.load();
  }
}
