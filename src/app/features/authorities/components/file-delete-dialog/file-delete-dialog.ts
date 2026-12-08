import { Component, computed, input, output } from '@angular/core';
import { DashboardFile } from '../../../../core/dashboard/dashboard';
import { requirementCount } from '../../models/file';

@Component({
  selector: 'app-file-delete-dialog',
  templateUrl: './file-delete-dialog.html',
  styleUrl: './file-delete-dialog.scss',
})
export class FileDeleteDialog {
  readonly file = input<DashboardFile | null>(null);
  readonly deleting = input(false);
  readonly error = input<string | null>(null);
  readonly confirmed = output<DashboardFile>();
  readonly cancelled = output<void>();

  protected readonly requirementTotal = computed(() => {
    const file = this.file();
    return file ? requirementCount(file) : 0;
  });
  protected readonly blockedMessage = computed(() => {
    const count = this.requirementTotal();
    if (count === 0) {
      return null;
    }
    const requirements = `${count} ${count === 1 ? 'requirement' : 'requirements'}`;
    return `It has ${requirements}. Delete ${count === 1 ? 'it' : 'them'} first, then delete this file.`;
  });

  protected confirm(): void {
    const file = this.file();
    if (file) {
      this.confirmed.emit(file);
    }
  }
}
