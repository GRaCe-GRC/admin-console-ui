import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, WritableSignal, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DashboardControl, DashboardControlGroup } from '../../../../core/dashboard/dashboard';
import { DashboardStore } from '../../../../core/dashboard/dashboard-store';
import { detailOf, fieldErrorsOf } from '../../../../core/http/problem-detail';
import { Notifications } from '../../../../core/notifications/notifications';
import { ControlForm } from '../../components/control-form/control-form';
import { ControlGroupForm } from '../../components/control-group-form/control-group-form';
import { ControlGroupTree } from '../../components/control-group-tree/control-group-tree';
import { ControlTable } from '../../components/control-table/control-table';
import { LibraryDeleteDialog } from '../../components/library-delete-dialog/library-delete-dialog';
import { ControlApi } from '../../data-access/control-api';
import { ControlGroupApi } from '../../data-access/control-group-api';
import { CreateControlRequest } from '../../models/control';
import { CreateControlGroupRequest } from '../../models/control-group';
import { UNGROUPED, controlRows, groupRows } from '../../models/control-tree';

type LibraryView = 'group' | 'ungrouped' | 'missing' | 'none';

type PendingDelete = { kind: 'group'; group: DashboardControlGroup } | { kind: 'control'; control: DashboardControl };

const TITLES: Record<Exclude<LibraryView, 'group'>, string> = {
  ungrouped: 'Ungrouped controls',
  missing: 'Group not found',
  none: 'Controls',
};

const EMPTY_TEXTS: Record<LibraryView, string> = {
  group: 'This group has no controls yet. Use the + button to add one.',
  ungrouped: 'There are no ungrouped controls.',
  missing: 'There is no control group with this id. It may have been deleted.',
  none: 'There are no controls yet. Use the + buttons to add a group or a control.',
};

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

@Component({
  selector: 'app-control-library-page',
  imports: [ControlForm, ControlGroupForm, ControlGroupTree, ControlTable, LibraryDeleteDialog, RouterLink],
  templateUrl: './control-library-page.html',
  styleUrl: './control-library-page.scss',
})
export class ControlLibraryPage implements OnInit {
  private readonly store = inject(DashboardStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(Notifications);
  private readonly groupApi = inject(ControlGroupApi);
  private readonly controlApi = inject(ControlApi);
  private readonly groupForm = viewChild(ControlGroupForm);
  private readonly controlForm = viewChild(ControlForm);
  private readonly groupDialog = viewChild<ElementRef<HTMLDialogElement>>('groupDialog');
  private readonly controlDialog = viewChild<ElementRef<HTMLDialogElement>>('controlDialog');
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');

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
  protected readonly groupLabel = computed(() => {
    const group = this.selectedGroup();
    return group ? `${group.groupRef} · ${group.title}` : null;
  });
  protected readonly canAddControl = computed(() => this.view() !== 'missing');
  protected readonly groupCount = computed(() => this.groups().length);
  protected readonly controlCount = computed(() => plural(this.rows().length, 'control', 'controls'));
  protected readonly emptyText = computed(() => EMPTY_TEXTS[this.view()]);

  protected readonly submitting = signal(false);
  protected readonly groupError = signal<string | null>(null);
  protected readonly groupFieldErrors = signal<Record<string, string> | null>(null);
  protected readonly controlError = signal<string | null>(null);
  protected readonly controlFieldErrors = signal<Record<string, string> | null>(null);

  protected readonly pendingDelete = signal<PendingDelete | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);
  protected readonly deleteTarget = computed<PendingDelete | null>(() => {
    const pending = this.pendingDelete();
    if (pending?.kind === 'group') {
      return { kind: 'group', group: this.groups().find((row) => row.group.id === pending.group.id)?.group ?? pending.group };
    }
    if (pending?.kind === 'control') {
      return { kind: 'control', control: this.allControls().find((control) => control.id === pending.control.id) ?? pending.control };
    }
    return null;
  });
  protected readonly deleteHeading = computed(() => (this.deleteTarget()?.kind === 'group' ? 'Delete control group?' : 'Delete control?'));
  protected readonly deleteName = computed(() => {
    const target = this.deleteTarget();
    if (!target) {
      return null;
    }
    return target.kind === 'group' ? `${target.group.groupRef} ${target.group.title}` : `${target.control.controlRef} ${target.control.title}`;
  });
  protected readonly deleteBlocked = computed(() => {
    const target = this.deleteTarget();
    if (!target) {
      return null;
    }
    const parts =
      target.kind === 'group'
        ? [
            [target.group.children.length, 'child group', 'child groups'] as const,
            [controlRows(target.group.controls).length, 'control', 'controls'] as const,
          ]
        : [[target.control.enhancements.length, 'enhancement', 'enhancements'] as const];
    const present = parts.filter(([count]) => count > 0);
    if (present.length === 0) {
      return null;
    }
    const total = present.reduce((sum, [count]) => sum + count, 0);
    const what = present.map(([count, one, many]) => plural(count, one, many)).join(' and ');
    return `It has ${what}. Delete ${total === 1 ? 'it' : 'them'} first, then delete this ${target.kind}.`;
  });

  private readonly allControls = computed(() =>
    [...this.groups().flatMap((row) => controlRows(row.group.controls)), ...this.ungroupedRows()].map((row) => row.control),
  );

  ngOnInit(): void {
    this.store.load();
  }

  protected openGroupCreate(): void {
    this.groupError.set(null);
    this.groupFieldErrors.set(null);
    this.groupForm()?.reset();
    this.groupDialog()?.nativeElement.showModal();
    this.groupForm()?.focus();
  }

  protected closeGroupCreate(): void {
    this.groupDialog()?.nativeElement.close();
  }

  protected createGroup(request: CreateControlGroupRequest): void {
    this.submitting.set(true);
    this.groupError.set(null);
    this.groupFieldErrors.set(null);
    this.groupApi.create(request).subscribe({
      next: (id) => {
        this.submitting.set(false);
        this.closeGroupCreate();
        this.groupForm()?.reset();
        this.notifications.show('Control group created');
        this.store.reload();
        if (id) {
          void this.router.navigate(['/control-library', id]);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.submitting.set(false);
        this.showCreateError(error, this.groupFieldErrors, this.groupError, {
          notFound: 'The parent group no longer exists.',
          conflict: 'A control group with this reference already exists.',
          other: 'The control group could not be created. Try again later.',
        });
      },
    });
  }

  protected openControlCreate(): void {
    this.controlError.set(null);
    this.controlFieldErrors.set(null);
    this.controlForm()?.reset();
    this.controlDialog()?.nativeElement.showModal();
    this.controlForm()?.focus();
  }

  protected closeControlCreate(): void {
    this.controlDialog()?.nativeElement.close();
  }

  protected createControl(request: Omit<CreateControlRequest, 'groupId'>): void {
    this.submitting.set(true);
    this.controlError.set(null);
    this.controlFieldErrors.set(null);
    this.controlApi.create({ groupId: this.selectedGroup()?.id ?? null, ...request }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.closeControlCreate();
        this.controlForm()?.reset();
        this.notifications.show('Control created');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.submitting.set(false);
        this.showCreateError(error, this.controlFieldErrors, this.controlError, {
          notFound: 'The group or the control it enhances no longer exists.',
          conflict: 'A control with this reference already exists.',
          other: 'The control could not be created. Try again later.',
        });
      },
    });
  }

  protected askToDeleteGroup(group: DashboardControlGroup): void {
    this.openDelete({ kind: 'group', group });
  }

  protected askToDeleteControl(control: DashboardControl): void {
    this.openDelete({ kind: 'control', control });
  }

  protected closeDelete(): void {
    this.deleteDialog()?.nativeElement.close();
  }

  protected delete(): void {
    const target = this.deleteTarget();
    if (!target) {
      return;
    }
    const isGroup = target.kind === 'group';
    const label = isGroup ? 'control group' : 'control';
    this.deleting.set(true);
    this.deleteError.set(null);
    const request = isGroup ? this.groupApi.delete(target.group.id) : this.controlApi.delete(target.control.id);
    request.subscribe({
      next: () => {
        this.deleting.set(false);
        this.closeDelete();
        this.pendingDelete.set(null);
        this.notifications.show(isGroup ? 'Control group deleted' : 'Control deleted');
        this.store.reload();
        if (isGroup && target.group.id === this.selectedId()) {
          void this.router.navigate(['/control-library']);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.deleting.set(false);
        if (error.status === 404) {
          this.deleteError.set(`This ${label} no longer exists. The library has been refreshed.`);
          this.store.reload();
        } else if (error.status === 409) {
          const fallback = isGroup ? 'This control group has child groups or controls. Delete them first.' : 'This control has enhancements. Delete them first.';
          this.deleteError.set(detailOf(error) ?? fallback);
          this.store.reload();
        } else {
          this.deleteError.set(`The ${label} could not be deleted. Try again later.`);
        }
      },
    });
  }

  private openDelete(pending: PendingDelete): void {
    this.pendingDelete.set(pending);
    this.deleteError.set(null);
    this.deleteDialog()?.nativeElement.showModal();
  }

  private showCreateError(
    error: HttpErrorResponse,
    fieldErrors: WritableSignal<Record<string, string> | null>,
    formError: WritableSignal<string | null>,
    messages: { notFound: string; conflict: string; other: string },
  ): void {
    const errors = fieldErrorsOf(error);
    if (errors) {
      fieldErrors.set(errors);
      formError.set('Check the highlighted fields.');
    } else if (error.status === 404) {
      formError.set(messages.notFound);
      this.store.reload();
    } else if (error.status === 409) {
      formError.set(detailOf(error) ?? messages.conflict);
    } else {
      formError.set(messages.other);
    }
  }
}
