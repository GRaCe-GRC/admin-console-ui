import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardFile } from '../../../../core/dashboard/dashboard';
import { DashboardStore } from '../../../../core/dashboard/dashboard-store';
import { detailOf, fieldErrorsOf } from '../../../../core/http/problem-detail';
import { Notifications } from '../../../../core/notifications/notifications';
import { CoverageBar } from '../../components/coverage-bar/coverage-bar';
import { FileDeleteDialog } from '../../components/file-delete-dialog/file-delete-dialog';
import { FileForm } from '../../components/file-form/file-form';
import { FileUploadDialog } from '../../components/file-upload-dialog/file-upload-dialog';
import { FileTable } from '../../components/file-table/file-table';
import { FileApi } from '../../data-access/file-api';
import { CreateFileRequest, UpdateFileRequest, uploadErrorMessage } from '../../models/file';

@Component({
  selector: 'app-framework-page',
  imports: [CoverageBar, FileDeleteDialog, FileForm, FileTable, FileUploadDialog, RouterLink],
  templateUrl: './framework-page.html',
  styleUrl: './framework-page.scss',
})
export class FrameworkPage implements OnInit {
  private readonly api = inject(FileApi);
  private readonly store = inject(DashboardStore);
  private readonly notifications = inject(Notifications);
  private readonly fileForm = viewChild(FileForm);
  private readonly createDialog = viewChild<ElementRef<HTMLDialogElement>>('createDialog');
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');
  private readonly uploadForm = viewChild(FileUploadDialog);
  private readonly uploadDialog = viewChild<ElementRef<HTMLDialogElement>>('uploadDialog');

  readonly id = input.required<string>();

  private readonly found = computed(() => {
    for (const authority of this.store.authorities()) {
      const framework = authority.frameworks.find((candidate) => candidate.id === this.id());
      if (framework) {
        return { authority, framework };
      }
    }
    return null;
  });

  protected readonly authority = computed(() => this.found()?.authority ?? null);
  protected readonly framework = computed(() => this.found()?.framework ?? null);
  protected readonly loading = computed(() => this.store.loading() && this.store.dashboard() === null);
  protected readonly loadError = computed(() => (this.store.loadFailed() ? 'The framework could not be loaded. Try again later.' : null));
  protected readonly notFound = computed(() => this.store.dashboard() !== null && this.framework() === null);
  protected readonly files = computed(() => this.framework()?.files ?? []);
  protected readonly countLabel = computed(() => {
    const count = this.files().length;
    return `${count} ${count === 1 ? 'file' : 'files'}`;
  });

  protected readonly editing = signal<DashboardFile | null>(null);
  protected readonly submitting = signal(false);
  protected readonly createError = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string> | null>(null);
  protected readonly pendingDelete = signal<DashboardFile | null>(null);
  protected readonly deleteTarget = computed(() => {
    const pending = this.pendingDelete();
    return pending ? (this.files().find((file) => file.id === pending.id) ?? pending) : null;
  });
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);
  protected readonly uploadTarget = signal<DashboardFile | null>(null);
  protected readonly uploading = signal(false);
  protected readonly uploadProgress = signal<number | null>(null);
  protected readonly uploadError = signal<string | null>(null);

  ngOnInit(): void {
    this.store.load();
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.clearCreateErrors();
    this.fileForm()?.reset();
    this.createDialog()?.nativeElement.showModal();
    this.fileForm()?.focus();
  }

  protected closeCreate(): void {
    this.createDialog()?.nativeElement.close();
  }

  protected create(request: Omit<CreateFileRequest, 'frameworkId'>): void {
    this.submitting.set(true);
    this.clearCreateErrors();
    this.api.create({ frameworkId: this.id(), ...request }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.closeCreate();
        this.fileForm()?.reset();
        this.notifications.show('File created');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.submitting.set(false);
        this.showServerError(error);
      },
    });
  }

  protected openEdit(file: DashboardFile): void {
    this.editing.set(file);
    this.clearCreateErrors();
    this.fileForm()?.reset();
    this.createDialog()?.nativeElement.showModal();
    this.fileForm()?.focus();
  }

  protected save(request: UpdateFileRequest): void {
    const file = this.editing();
    if (!file) {
      return;
    }
    this.submitting.set(true);
    this.clearCreateErrors();
    this.api.update(file.id, request).subscribe({
      next: () => {
        this.submitting.set(false);
        this.closeCreate();
        this.notifications.show('File saved');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.submitting.set(false);
        this.showServerError(error);
      },
    });
  }

  protected askToDelete(file: DashboardFile): void {
    this.pendingDelete.set(file);
    this.deleteError.set(null);
    this.deleteDialog()?.nativeElement.showModal();
  }

  protected closeDelete(): void {
    this.deleteDialog()?.nativeElement.close();
  }

  protected delete(file: DashboardFile): void {
    this.deleting.set(true);
    this.deleteError.set(null);
    this.api.delete(file.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.closeDelete();
        this.pendingDelete.set(null);
        this.notifications.show('File deleted');
        this.store.reload();
      },
      error: (error: HttpErrorResponse) => {
        this.deleting.set(false);
        if (error.status === 404) {
          this.deleteError.set('This file no longer exists. The list has been refreshed.');
          this.store.reload();
        } else if (error.status === 409) {
          this.deleteError.set(detailOf(error) ?? 'This file has requirements. Delete them first.');
          this.store.reload();
        } else {
          this.deleteError.set('The file could not be deleted. Try again later.');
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
    this.api.upload(file.id, content).subscribe({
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

  private clearCreateErrors(): void {
    this.createError.set(null);
    this.serverErrors.set(null);
  }

  private showServerError(error: HttpErrorResponse): void {
    const fieldErrors = fieldErrorsOf(error);
    if (fieldErrors) {
      this.serverErrors.set(fieldErrors);
      this.createError.set('Check the highlighted fields.');
    } else if (error.status === 404) {
      this.createError.set(this.editing() ? 'This file no longer exists. The list has been refreshed.' : 'This framework no longer exists.');
      this.store.reload();
    } else if (error.status === 409) {
      this.createError.set(detailOf(error) ?? `The file could not be ${this.editing() ? 'saved' : 'created'}.`);
    } else {
      this.createError.set(`The file could not be ${this.editing() ? 'saved' : 'created'}. Try again later.`);
    }
  }
}
