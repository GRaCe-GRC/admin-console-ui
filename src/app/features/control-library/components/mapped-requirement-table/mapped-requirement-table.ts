import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardMappedRequirement } from '../../../../core/dashboard/dashboard';

@Component({
  selector: 'app-mapped-requirement-table',
  imports: [RouterLink],
  templateUrl: './mapped-requirement-table.html',
  styleUrl: './mapped-requirement-table.scss',
})
export class MappedRequirementTable {
  readonly mappings = input.required<DashboardMappedRequirement[]>();
  readonly removing = input<string | null>(null);
  readonly edit = output<DashboardMappedRequirement>();
  readonly remove = output<DashboardMappedRequirement>();
}
