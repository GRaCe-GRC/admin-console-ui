import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardMappedRequirement } from '../../../../core/dashboard/dashboard';
import { DashboardStore } from '../../../../core/dashboard/dashboard-store';
import { detailOf, fieldErrorsOf } from '../../../../core/http/problem-detail';
import { Notifications } from '../../../../core/notifications/notifications';
import { ReviewActions } from '../../../../shared/review/review-actions/review-actions';
import { ReviewDialog } from '../../../../shared/review/review-dialog/review-dialog';
import { ReviewDecision, ReviewRequest, ReviewTarget, reviewErrorMessage, reviewToast } from '../../../../shared/review/review-status';
import { ReviewDetails } from '../../../../shared/review/review-details/review-details';
import { ReviewStatusPill } from '../../../../shared/review/review-status-pill/review-status-pill';
import { ControlForm } from '../../components/control-form/control-form';
import { MappingRationaleForm } from '../../components/mapping-rationale-form/mapping-rationale-form';
import { MappingReview, MappedRequirementTable } from '../../components/mapped-requirement-table/mapped-requirement-table';
import { RequirementPick, RequirementPicker } from '../../components/requirement-picker/requirement-picker';
import { ControlApi } from '../../data-access/control-api';
import { MappingApi } from '../../data-access/mapping-api';
import { ReviewApi } from '../../data-access/review-api';
import { UpdateControlRequest } from '../../models/control';
import { UpdateMappingRequest } from '../../models/mapping';
import { UNGROUPED, controlEntries, controlRows, groupRows, subtreeIds } from '../../models/control-tree';
import { requirementOptions } from '../../models/requirement-option';

@Component({
  selector: 'app-control-page',
  imports: [ControlForm, MappedRequirementTable, MappingRationaleForm, RequirementPicker, ReviewActions, ReviewDetails, ReviewDialog, ReviewStatusPill, RouterLink],
  templateUrl: './control-page.html',
  styleUrl: './control-page.scss',
})
export class ControlPage implements OnInit {
  private readonly store = inject(DashboardStore);
  private readonly api = inject(MappingApi);
  private readonly controlApi = inject(ControlApi);
  private readonly reviewApi = inject(ReviewApi);
  private readonly notifications = inject(Notifications);
  private readonly picker = viewChild(RequirementPicker);
  private readonly mapDialog = viewChild<ElementRef<HTMLDialogElement>>('mapDialog');
  private readonly editForm = viewChild(ControlForm);
  private readonly editDialog = viewChild<ElementRef<HTMLDialogElement>>('editDialog');
  private readonly rationaleForm = viewChild(MappingRationaleForm);
  private readonly rationaleDialog = viewChild<ElementRef<HTMLDialogElement>>('rationaleDialog');
  private readonly reviewForm = viewChild(ReviewDialog);
  private readonly reviewDialog = viewChild<ElementRef<HTMLDialogElement>>('reviewDialog');

  readonly id = input.required<string>();

  protected readonly loading = computed(() => this.store.loading() && this.store.dashboard() === null);
  protected readonly loadError = computed(() => (this.store.loadFailed() ? 'The control could not be loaded. Try again later.' : null));
  protected readonly entry = computed(() => {
    const dashboard = this.store.dashboard();
    return dashboard ? (controlEntries(dashboard.controlGroups, dashboard.ungroupedControls).find((entry) => entry.control.id === this.id()) ?? null) : null;
  });
  protected readonly notFound = computed(() => this.store.dashboard() !== null && this.entry() === null);
  protected readonly groupLink = computed(() => ['/control-library', this.entry()?.group?.id ?? UNGROUPED]);
  protected readonly groupLabel = computed(() => {
    const group = this.entry()?.group;
    return group ? `${group.groupRef} · ${group.title}` : 'Ungrouped controls';
  });
  protected readonly mappings = computed(() => this.entry()?.control.mappedRequirements ?? []);
  protected readonly frameworkCount = computed(() => new Set(this.mappings().map((mapping) => mapping.frameworkId)).size);
  protected readonly frameworksLabel = computed(() => {
    const count = this.frameworkCount();
    return `across ${count} ${count === 1 ? 'framework' : 'frameworks'}`;
  });
  protected readonly options = computed(() => requirementOptions(this.store.authorities()));
  protected readonly mappedIds = computed(() => this.mappings().map((mapping) => mapping.requirementId));
  protected readonly controlLabel = computed(() => {
    const control = this.entry()?.control;
    return control ? `${control.controlRef} ${control.title}` : '';
  });

  protected readonly groups = computed(() => groupRows(this.store.dashboard()?.controlGroups ?? []));
  protected readonly ungroupedRows = computed(() => controlRows(this.store.dashboard()?.ungroupedControls ?? []));
  protected readonly editing = signal<UpdateControlRequest | null>(null);
  protected readonly excludedIds = computed(() => {
    const control = this.entry()?.control;
    return control ? [...subtreeIds(control, (node) => node.enhancements)] : [this.id()];
  });
  protected readonly saving = signal(false);
  protected readonly editError = signal<string | null>(null);
  protected readonly editFieldErrors = signal<Record<string, string> | null>(null);

  protected readonly editingMapping = signal<DashboardMappedRequirement | null>(null);
  protected readonly mappingLabel = computed(() => {
    const mapping = this.editingMapping();
    return mapping ? [mapping.provisionRef, mapping.heading, `(${mapping.frameworkName})`].filter(Boolean).join(' ') : '';
  });
  protected readonly savingRationale = signal(false);
  protected readonly rationaleError = signal<string | null>(null);
  protected readonly rationaleFieldErrors = signal<Record<string, string> | null>(null);

  protected readonly submitting = signal(false);
  protected readonly mapError = signal<string | null>(null);
  protected readonly removing = signal<string | null>(null);
  protected readonly removeError = signal<string | null>(null);
  protected readonly reviewTarget = signal<ReviewTarget<'control' | 'mapping'> | null>(null);
  protected readonly reviewing = signal(false);
  protected readonly reviewError = signal<string | null>(null);

  ngOnInit(): void {
    this.store.load();
  }

  protected reviewControl(status: ReviewDecision): void {
    const control = this.entry()?.control;
    if (control) {
      this.openReview({ kind: 'control', id: control.id, label: this.controlLabel(), status });
    }
  }

  protected reviewMapping({ mapping, status }: MappingReview): void {
    const label = `${this.entry()?.control.controlRef ?? ''} ↔ ${[mapping.provisionRef, mapping.heading, `(${mapping.frameworkName})`].filter(Boolean).join(' ')}`;
    this.openReview({ kind: 'mapping', id: mapping.mappingId, label, status });
  }

  protected openReview(target: ReviewTarget<'control' | 'mapping'>): void {
    this.reviewTarget.set(target);
    this.reviewError.set(null);
    this.reviewForm()?.reset();
    this.reviewDialog()?.nativeElement.showModal();
    this.reviewForm()?.focus();
  }

  protected closeReview(): void {
    this.reviewDialog()?.nativeElement.close();
  }

  protected submitReview(request: ReviewRequest): void {
    const target = this.reviewTarget();
    if (!target) {
      return;
    }
    this.reviewing.set(true);
    this.reviewError.set(null);
    this.reviewApi.review(target.kind, target.id, request).subscribe({
      next: () => {
        this.reviewing.set(false);
        this.closeReview();
        this.notifications.show(reviewToast(target));
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.reviewing.set(false);
        this.reviewError.set(reviewErrorMessage(error, target.kind));
        if (error.status === 404 || error.status === 409) {
          this.store.reload();
        }
      },
    });
  }

  protected openEdit(): void {
    const entry = this.entry();
    if (!entry) {
      return;
    }
    const { control, group, parent } = entry;
    this.editing.set({
      groupId: group?.id ?? null,
      parentControlId: parent?.id ?? null,
      controlRef: control.controlRef,
      title: control.title,
      statement: control.statement,
    });
    this.editError.set(null);
    this.editFieldErrors.set(null);
    this.editForm()?.reset();
    this.editDialog()?.nativeElement.showModal();
    this.editForm()?.focus();
  }

  protected closeEdit(): void {
    this.editDialog()?.nativeElement.close();
  }

  protected save(request: UpdateControlRequest): void {
    this.saving.set(true);
    this.editError.set(null);
    this.editFieldErrors.set(null);
    this.controlApi.update(this.id(), request).subscribe({
      next: () => {
        this.saving.set(false);
        this.closeEdit();
        this.notifications.show('Control saved');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        const errors = fieldErrorsOf(error);
        if (errors) {
          this.editFieldErrors.set(errors);
          this.editError.set('Check the highlighted fields.');
        } else if (error.status === 400) {
          this.editError.set(detailOf(error) ?? 'The control could not be saved. Try again later.');
        } else if (error.status === 404) {
          this.editError.set('The control, its group or the control it enhances no longer exists. The page has been refreshed.');
          this.store.reload();
        } else if (error.status === 409) {
          this.editError.set(detailOf(error) ?? 'A control with this reference already exists.');
        } else {
          this.editError.set('The control could not be saved. Try again later.');
        }
      },
    });
  }

  protected openMap(): void {
    this.mapError.set(null);
    this.picker()?.reset();
    this.mapDialog()?.nativeElement.showModal();
    this.picker()?.focus();
  }

  protected closeMap(): void {
    this.mapDialog()?.nativeElement.close();
  }

  protected map(pick: RequirementPick): void {
    this.submitting.set(true);
    this.mapError.set(null);
    this.api.create({ requirementId: pick.requirementId, controlId: this.id(), rationale: pick.rationale }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.closeMap();
        this.picker()?.reset();
        this.notifications.show('Requirement mapped');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.submitting.set(false);
        if (error.status === 409) {
          this.mapError.set(detailOf(error) ?? 'This control is already mapped to that requirement.');
          this.store.reload();
        } else if (error.status === 404) {
          this.mapError.set('The requirement or the control no longer exists. The list has been refreshed.');
          this.store.reload();
        } else if (error.status === 400) {
          this.mapError.set(detailOf(error) ?? 'The mapping is not valid.');
        } else {
          this.mapError.set('The mapping could not be created. Try again later.');
        }
      },
    });
  }

  protected openRationale(mapping: DashboardMappedRequirement): void {
    this.editingMapping.set(mapping);
    this.rationaleError.set(null);
    this.rationaleFieldErrors.set(null);
    this.rationaleForm()?.reset();
    this.rationaleDialog()?.nativeElement.showModal();
    this.rationaleForm()?.focus();
  }

  protected closeRationale(): void {
    this.rationaleDialog()?.nativeElement.close();
  }

  protected saveRationale(request: UpdateMappingRequest): void {
    const mapping = this.editingMapping();
    if (!mapping) {
      return;
    }
    this.savingRationale.set(true);
    this.rationaleError.set(null);
    this.rationaleFieldErrors.set(null);
    this.api.update(mapping.mappingId, request).subscribe({
      next: () => {
        this.savingRationale.set(false);
        this.closeRationale();
        this.notifications.show('Mapping saved');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.savingRationale.set(false);
        const errors = fieldErrorsOf(error);
        if (errors) {
          this.rationaleFieldErrors.set(errors);
          this.rationaleError.set('Check the highlighted fields.');
        } else if (error.status === 404) {
          this.rationaleError.set('This mapping no longer exists. The page has been refreshed.');
          this.store.reload();
        } else {
          this.rationaleError.set('The rationale could not be saved. Try again later.');
        }
      },
    });
  }

  protected unmap(mapping: DashboardMappedRequirement): void {
    this.removing.set(mapping.mappingId);
    this.removeError.set(null);
    this.api.delete(mapping.mappingId).subscribe({
      next: () => {
        this.removing.set(null);
        this.notifications.show('Mapping removed');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.removing.set(null);
        if (error.status === 404) {
          this.removeError.set('This mapping no longer exists. The page has been refreshed.');
          this.store.reload();
        } else {
          this.removeError.set('The mapping could not be removed. Try again later.');
        }
      },
    });
  }
}
