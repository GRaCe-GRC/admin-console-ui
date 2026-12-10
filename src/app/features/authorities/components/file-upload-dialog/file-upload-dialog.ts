import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { DashboardFile } from '../../../../core/dashboard/dashboard';
import { formatBytes, uploadProblem } from '../../models/file';

@Component({
  selector: 'app-file-upload-dialog',
  templateUrl: './file-upload-dialog.html',
  styleUrl: './file-upload-dialog.scss',
})
export class FileUploadDialog {
  readonly file = input<DashboardFile | null>(null);
  readonly uploading = input(false);
  readonly progress = input<number | null>(null);
  readonly error = input<string | null>(null);
  readonly upload = output<File>();
  readonly cancelled = output<void>();

  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');

  protected readonly chosen = signal<File | null>(null);
  protected readonly problem = signal<string | null>(null);

  reset(): void {
    this.chosen.set(null);
    this.problem.set(null);
    this.picker().nativeElement.value = '';
  }

  focus(): void {
    this.picker().nativeElement.focus();
  }

  protected size(bytes: number): string {
    return formatBytes(bytes);
  }

  protected choose(event: Event): void {
    const picked = (event.target as HTMLInputElement).files?.item(0) ?? null;
    const problem = picked ? uploadProblem(picked) : null;
    this.problem.set(problem);
    this.chosen.set(problem ? null : picked);
  }

  protected submit(): void {
    const picked = this.chosen();
    if (picked) {
      this.upload.emit(picked);
    }
  }
}
