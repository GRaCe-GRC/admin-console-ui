import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardFile } from '../../../../core/dashboard/dashboard';
import { StatusTone, awaitsContent, formatBytes, requirementCount, statusLabel, statusTone } from '../../models/file';
import { CoverageBar } from '../coverage-bar/coverage-bar';

@Component({
  selector: 'app-file-table',
  imports: [CoverageBar, DatePipe, RouterLink],
  templateUrl: './file-table.html',
  styleUrl: './file-table.scss',
})
export class FileTable {
  readonly files = input.required<DashboardFile[]>();
  readonly edit = output<DashboardFile>();
  readonly remove = output<DashboardFile>();
  readonly upload = output<DashboardFile>();

  protected shortId(file: DashboardFile): string {
    return file.id.slice(0, 8);
  }

  protected canUpload(file: DashboardFile): boolean {
    return awaitsContent(file);
  }

  protected statusLabel(file: DashboardFile): string {
    return statusLabel(file.ingestionStatus);
  }

  protected statusTone(file: DashboardFile): StatusTone {
    return statusTone(file.ingestionStatus);
  }

  protected sizeLabel(file: DashboardFile): string | null {
    return file.sizeBytes === null ? null : formatBytes(file.sizeBytes);
  }

  protected requirementsLabel(file: DashboardFile): string {
    const count = requirementCount(file);
    return `${count} ${count === 1 ? 'requirement' : 'requirements'}`;
  }
}
