import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardFile, DashboardMappedControl, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { DashboardStore } from '../../../../core/dashboard/dashboard-store';
import { detailOf, fieldErrorsOf } from '../../../../core/http/problem-detail';
import { Notifications } from '../../../../core/notifications/notifications';
import { ReviewDialog } from '../../../../shared/review/review-dialog/review-dialog';
import { ReviewRequest, ReviewTarget, reviewErrorMessage, reviewToast } from '../../../../shared/review/review-status';
import { ControlPick, ControlPicker } from '../../components/control-picker/control-picker';
import { CoverageBar } from '../../components/coverage-bar/coverage-bar';
import { FileForm } from '../../components/file-form/file-form';
import { FileUploadDialog } from '../../components/file-upload-dialog/file-upload-dialog';
import { MappedControlsPanel } from '../../components/mapped-controls-panel/mapped-controls-panel';
import { RationaleForm } from '../../components/rationale-form/rationale-form';
import { RequirementDeleteDialog } from '../../components/requirement-delete-dialog/requirement-delete-dialog';
import { RequirementForm } from '../../components/requirement-form/requirement-form';
import { RequirementReview, RequirementTree } from '../../components/requirement-tree/requirement-tree';
import { FileApi } from '../../data-access/file-api';
import { MappingApi } from '../../data-access/mapping-api';
import { RequirementApi } from '../../data-access/requirement-api';
import { ReviewApi } from '../../data-access/review-api';
import { UpdateFileRequest, awaitsContent, contentUrl, formatBytes, requirementCount, statusLabel, statusTone, uploadErrorMessage } from '../../models/file';
import { UpdateMappingRequest, allControls } from '../../models/mapping';
import { CreateRequirementRequest, UpdateRequirementRequest, requirementOptions } from '../../models/requirement';

@Component({
  selector: 'app-file-page',
  imports: [
    ControlPicker,
    CoverageBar,
    DatePipe,
    FileForm,
    FileUploadDialog,
    MappedControlsPanel,
    RationaleForm,
    RequirementDeleteDialog,
    RequirementForm,
    RequirementTree,
    ReviewDialog,
    RouterLink,
  ],
  templateUrl: './file-page.html',
  styleUrl: './file-page.scss',
})
export class FilePage implements OnInit {
  private readonly api = inject(RequirementApi);
  private readonly mappingApi = inject(MappingApi);
  private readonly fileApi = inject(FileApi);
  private readonly reviewApi = inject(ReviewApi);
  private readonly store = inject(DashboardStore);
  private readonly notifications = inject(Notifications);
  private readonly tree = viewChild(RequirementTree);
  private readonly requirementForm = viewChild(RequirementForm);
  private readonly createDialog = viewChild<ElementRef<HTMLDialogElement>>('createDialog');
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');
  private readonly mapDialog = viewChild<ElementRef<HTMLDialogElement>>('mapDialog');
  private readonly picker = viewChild(ControlPicker);
  private readonly rationaleForm = viewChild(RationaleForm);
  private readonly rationaleDialog = viewChild<ElementRef<HTMLDialogElement>>('rationaleDialog');
  private readonly fileForm = viewChild(FileForm);
  private readonly fileDialog = viewChild<ElementRef<HTMLDialogElement>>('fileDialog');
  private readonly uploadForm = viewChild(FileUploadDialog);
  private readonly uploadDialog = viewChild<ElementRef<HTMLDialogElement>>('uploadDialog');
  private readonly reviewForm = viewChild(ReviewDialog);
  private readonly reviewDialog = viewChild<ElementRef<HTMLDialogElement>>('reviewDialog');

  readonly id = input.required<string>();

  private readonly found = computed(() => {
    for (const authority of this.store.authorities()) {
      for (const framework of authority.frameworks) {
        const file = framework.files.find((candidate) => candidate.id === this.id());
        if (file) {
          return { authority, framework, file };
        }
      }
    }
    return null;
  });

  protected readonly authority = computed(() => this.found()?.authority ?? null);
  protected readonly framework = computed(() => this.found()?.framework ?? null);
  protected readonly file = computed(() => this.found()?.file ?? null);
  protected readonly loading = computed(() => this.store.loading() && this.store.dashboard() === null);
  protected readonly loadError = computed(() => (this.store.loadFailed() ? 'The file could not be loaded. Try again later.' : null));
  protected readonly notFound = computed(() => this.store.dashboard() !== null && this.file() === null);
  protected readonly requirements = computed(() => this.file()?.requirements ?? []);
  protected readonly options = computed(() => requirementOptions(this.requirements()));
  protected readonly countLabel = computed(() => {
    const file = this.file();
    const count = file ? requirementCount(file) : 0;
    return `${count} ${count === 1 ? 'requirement' : 'requirements'}`;
  });
  protected readonly unmappedOnly = signal(false);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly selected = computed(
    () => this.options().find((option) => option.requirement.id === this.selectedId())?.requirement ?? null,
  );
  protected readonly selectedLabel = computed(() => {
    const requirement = this.selected();
    return requirement ? [requirement.provisionRef, requirement.heading].filter(Boolean).join(' ') : '';
  });
  protected readonly controls = computed(() => allControls(this.store.dashboard()));
  protected readonly mappedIds = computed(() => this.selected()?.mappedControls.map((mapping) => mapping.controlId) ?? []);
  protected readonly allMapped = computed(() => this.requirements().every((requirement) => this.isCovered(requirement)));

  protected readonly canUpload = computed(() => {
    const file = this.file();
    return file ? awaitsContent(file) : false;
  });
  protected readonly status = computed(() => {
    const file = this.file();
    return file ? { label: statusLabel(file.ingestionStatus), tone: statusTone(file.ingestionStatus) } : null;
  });
  protected readonly sizeLabel = computed(() => {
    const size = this.file()?.sizeBytes;
    return size === null || size === undefined ? null : formatBytes(size);
  });
  protected readonly downloadUrl = computed(() => {
    const file = this.file();
    return file && this.sizeLabel() !== null ? contentUrl(file) : null;
  });
  protected readonly uploadTarget = signal<DashboardFile | null>(null);
  protected readonly uploading = signal(false);
  protected readonly uploadProgress = signal<number | null>(null);
  protected readonly uploadError = signal<string | null>(null);

  protected readonly editingFile = signal<UpdateFileRequest | null>(null);
  protected readonly fileSubmitting = signal(false);
  protected readonly fileError = signal<string | null>(null);
  protected readonly fileServerErrors = signal<Record<string, string> | null>(null);

  protected readonly editingRequirement = signal<DashboardRequirement | null>(null);
  protected readonly submitting = signal(false);
  protected readonly createError = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string> | null>(null);
  protected readonly pendingDelete = signal<DashboardRequirement | null>(null);
  protected readonly deleteTarget = computed(() => {
    const pending = this.pendingDelete();
    return pending ? (this.options().find((option) => option.requirement.id === pending.id)?.requirement ?? pending) : null;
  });
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);
  protected readonly mapping = signal(false);
  protected readonly mapError = signal<string | null>(null);
  protected readonly removingId = signal<string | null>(null);
  protected readonly removeError = signal<string | null>(null);
  protected readonly editingMapping = signal<DashboardMappedControl | null>(null);
  protected readonly rationaleSubmitting = signal(false);
  protected readonly rationaleError = signal<string | null>(null);
  protected readonly rationaleServerErrors = signal<Record<string, string> | null>(null);
  protected readonly reviewTarget = signal<ReviewTarget<'requirement' | 'mapping'> | null>(null);
  protected readonly reviewing = signal(false);
  protected readonly reviewError = signal<string | null>(null);

  ngOnInit(): void {
    this.store.load();
  }

  protected openFileEdit(): void {
    const file = this.file();
    if (!file) {
      return;
    }
    this.editingFile.set({
      title: file.title,
      sourceUrl: file.sourceUrl,
      versionLabel: file.versionLabel,
      publicationDate: file.publicationDate,
    });
    this.fileError.set(null);
    this.fileServerErrors.set(null);
    this.fileForm()?.reset();
    this.fileDialog()?.nativeElement.showModal();
    this.fileForm()?.focus();
  }

  protected closeFileEdit(): void {
    this.fileDialog()?.nativeElement.close();
  }

  protected saveFile(request: UpdateFileRequest): void {
    this.fileSubmitting.set(true);
    this.fileError.set(null);
    this.fileServerErrors.set(null);
    this.fileApi.update(this.id(), request).subscribe({
      next: () => {
        this.fileSubmitting.set(false);
        this.closeFileEdit();
        this.notifications.show('File saved');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.fileSubmitting.set(false);
        const fieldErrors = fieldErrorsOf(error);
        if (fieldErrors) {
          this.fileServerErrors.set(fieldErrors);
          this.fileError.set('Check the highlighted fields.');
        } else if (error.status === 404) {
          this.fileError.set('This file no longer exists. The page has been refreshed.');
          this.store.reload();
        } else if (error.status === 409) {
          this.fileError.set(detailOf(error) ?? 'The file could not be saved.');
        } else {
          this.fileError.set('The file could not be saved. Try again later.');
        }
      },
    });
  }

  protected openUpload(file: DashboardFile): void {
    this.uploadTarget.set(file);
    this.uploadError.set(null);
    this.uploadProgress.set(null);
    this.uploadForm()?.reset();
    this.uploadDialog()?.nativeElement.showModal();
    this.uploadForm()?.focus();
  }

  protected closeUpload(): void {
    this.uploadDialog()?.nativeElement.close();
  }

  protected keepUploadOpen(event: Event): void {
    if (this.uploading()) {
      event.preventDefault();
    }
  }

  protected upload(content: File): void {
    const file = this.uploadTarget();
    if (!file) {
      return;
    }
    this.uploading.set(true);
    this.uploadProgress.set(0);
    this.uploadError.set(null);
    this.fileApi.upload(file.id, content).subscribe({
      next: (progress) => this.uploadProgress.set(progress),
      complete: () => {
        this.uploading.set(false);
        this.closeUpload();
        this.notifications.show('Original uploaded');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.uploading.set(false);
        this.uploadError.set(uploadErrorMessage(error));
        if (error.status === 404 || error.status === 409) {
          this.store.reload();
        }
      },
    });
  }

  protected toggleUnmapped(): void {
    this.unmappedOnly.update((value) => !value);
  }

  protected select(requirement: DashboardRequirement): void {
    if (this.selectedId() !== requirement.id) {
      this.removeError.set(null);
    }
    this.selectedId.set(requirement.id);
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

  protected map(pick: ControlPick): void {
    const requirement = this.selected();
    if (!requirement) {
      return;
    }
    this.mapping.set(true);
    this.mapError.set(null);
    this.mappingApi.create({ requirementId: requirement.id, ...pick }).subscribe({
      next: () => {
        this.mapping.set(false);
        this.closeMap();
        this.notifications.show('Control mapped');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.mapping.set(false);
        if (error.status === 409) {
          this.mapError.set(detailOf(error) ?? 'This control is already mapped to the requirement.');
          this.store.reload();
        } else if (error.status === 404) {
          this.mapError.set(detailOf(error) ?? 'The requirement or the control no longer exists.');
          this.store.reload();
        } else if (error.status === 400) {
          this.mapError.set(detailOf(error) ?? 'The control could not be mapped.');
        } else {
          this.mapError.set('The control could not be mapped. Try again later.');
        }
      },
    });
  }

  protected unmap(mapping: DashboardMappedControl): void {
    this.removingId.set(mapping.mappingId);
    this.removeError.set(null);
    this.mappingApi.delete(mapping.mappingId).subscribe({
      next: () => {
        this.removingId.set(null);
        this.notifications.show('Mapping removed');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.removingId.set(null);
        if (error.status === 404) {
          this.removeError.set('This mapping no longer exists. The list has been refreshed.');
          this.store.reload();
        } else {
          this.removeError.set('The mapping could not be removed. Try again later.');
        }
      },
    });
  }

  protected openRationale(mapping: DashboardMappedControl): void {
    this.editingMapping.set(mapping);
    this.rationaleError.set(null);
    this.rationaleServerErrors.set(null);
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
    this.rationaleSubmitting.set(true);
    this.rationaleError.set(null);
    this.rationaleServerErrors.set(null);
    this.mappingApi.update(mapping.mappingId, request).subscribe({
      next: () => {
        this.rationaleSubmitting.set(false);
        this.closeRationale();
        this.notifications.show('Rationale saved');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.rationaleSubmitting.set(false);
        const fieldErrors = fieldErrorsOf(error);
        if (fieldErrors) {
          this.rationaleServerErrors.set(fieldErrors);
          this.rationaleError.set('Check the highlighted fields.');
        } else if (error.status === 404) {
          this.rationaleError.set('This mapping no longer exists. The list has been refreshed.');
          this.store.reload();
        } else if (error.status === 400 || error.status === 409) {
          this.rationaleError.set(detailOf(error) ?? 'The rationale could not be saved.');
        } else {
          this.rationaleError.set('The rationale could not be saved. Try again later.');
        }
      },
    });
  }

  protected reviewFromTree({ requirement, status }: RequirementReview): void {
    this.select(requirement);
    const label = [requirement.provisionRef, requirement.heading].filter(Boolean).join(' ');
    this.openReview({ kind: 'requirement', id: requirement.id, label, status });
  }

  protected openReview(target: ReviewTarget<'requirement' | 'mapping'>): void {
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

  protected openCreate(): void {
    this.editingRequirement.set(null);
    this.clearCreateErrors();
    this.requirementForm()?.reset(this.selectedId());
    this.createDialog()?.nativeElement.showModal();
    this.requirementForm()?.focus();
  }

  protected closeCreate(): void {
    this.createDialog()?.nativeElement.close();
  }

  protected create(request: Omit<CreateRequirementRequest, 'fileId'>): void {
    this.submitting.set(true);
    this.clearCreateErrors();
    this.api.create({ fileId: this.id(), ...request }).subscribe({
      next: (id) => {
        this.submitting.set(false);
        this.closeCreate();
        this.requirementForm()?.reset();
        if (request.parentRequirementId) {
          this.tree()?.expand(request.parentRequirementId);
        }
        if (id) {
          this.selectedId.set(id);
        }
        this.notifications.show('Requirement created');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.submitting.set(false);
        this.showServerError(error);
      },
    });
  }

  protected openEdit(requirement: DashboardRequirement): void {
    this.editingRequirement.set(requirement);
    this.clearCreateErrors();
    this.requirementForm()?.reset();
    this.createDialog()?.nativeElement.showModal();
    this.requirementForm()?.focus();
  }

  protected save(request: UpdateRequirementRequest): void {
    const requirement = this.editingRequirement();
    if (!requirement) {
      return;
    }
    this.submitting.set(true);
    this.clearCreateErrors();
    this.api.update(requirement.id, request).subscribe({
      next: () => {
        this.submitting.set(false);
        this.closeCreate();
        this.notifications.show('Requirement saved');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.submitting.set(false);
        if (error.status === 404) {
          this.createError.set(detailOf(error) ?? 'This requirement no longer exists. The list has been refreshed.');
          this.store.reload();
        } else {
          this.showServerError(error);
        }
      },
    });
  }

  protected askToDelete(requirement: DashboardRequirement): void {
    this.pendingDelete.set(requirement);
    this.deleteError.set(null);
    this.deleteDialog()?.nativeElement.showModal();
  }

  protected closeDelete(): void {
    this.deleteDialog()?.nativeElement.close();
  }

  protected delete(requirement: DashboardRequirement): void {
    this.deleting.set(true);
    this.deleteError.set(null);
    this.api.delete(requirement.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.closeDelete();
        this.pendingDelete.set(null);
        if (this.selectedId() === requirement.id) {
          this.selectedId.set(null);
        }
        this.notifications.show('Requirement deleted');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.deleting.set(false);
        if (error.status === 404) {
          this.deleteError.set('This requirement no longer exists. The list has been refreshed.');
          this.store.reload();
        } else if (error.status === 409) {
          this.deleteError.set(detailOf(error) ?? 'This requirement has child requirements or mapped controls. Remove them first.');
          this.store.reload();
        } else if (error.status === 400) {
          this.deleteError.set(detailOf(error) ?? 'The requirement could not be deleted.');
        } else {
          this.deleteError.set('The requirement could not be deleted. Try again later.');
        }
      },
    });
  }

  private isCovered(requirement: DashboardRequirement): boolean {
    return requirement.children.length > 0
      ? requirement.children.every((child) => this.isCovered(child))
      : requirement.mappedControls.length > 0;
  }

  private clearCreateErrors(): void {
    this.createError.set(null);
    this.serverErrors.set(null);
  }

  private showServerError(error: HttpErrorResponse): void {
    const fieldErrors = fieldErrorsOf(error);
    if (fieldErrors) {
      this.serverErrors.set(fieldErrors);
      this.createError.set('Check the highlighted fields.');
    } else if (error.status === 400) {
      this.createError.set(detailOf(error) ?? 'The parent must be a requirement of this file.');
    } else if (error.status === 404) {
      this.createError.set(detailOf(error) ?? 'This file or the parent requirement no longer exists.');
      this.store.reload();
    } else if (error.status === 409) {
      this.createError.set(detailOf(error) ?? 'This file already has this provision.');
    } else {
      this.createError.set(`The requirement could not be ${this.editingRequirement() ? 'saved' : 'created'}. Try again later.`);
    }
  }
}
