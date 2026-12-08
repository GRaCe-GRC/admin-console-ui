import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardFile } from '../../../../core/dashboard/dashboard';
import { requirementCount } from '../../models/file';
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

  protected shortId(file: DashboardFile): string {
    return file.id.slice(0, 8);
  }

  protected requirementsLabel(file: DashboardFile): string {
    const count = requirementCount(file);
    return `${count} ${count === 1 ? 'requirement' : 'requirements'}`;
  }
}
