import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardControl } from '../../../../core/dashboard/dashboard';
import { ReviewStatusPill } from '../../../../shared/review/review-status-pill/review-status-pill';
import { ControlRow } from '../../models/control-tree';

@Component({
  selector: 'app-control-table',
  imports: [ReviewStatusPill, RouterLink],
  templateUrl: './control-table.html',
  styleUrl: './control-table.scss',
})
export class ControlTable {
  readonly rows = input.required<ControlRow[]>();
  readonly emptyText = input('');
  readonly edit = output<DashboardControl>();
  readonly remove = output<DashboardControl>();

  protected mappedLabel(row: ControlRow): string {
    const count = row.control.mappedRequirements.length;
    return `${count} ${count === 1 ? 'requirement' : 'requirements'}`;
  }
}
