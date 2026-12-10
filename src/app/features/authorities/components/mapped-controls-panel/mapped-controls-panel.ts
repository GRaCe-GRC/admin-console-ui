import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardMappedControl, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { ReviewDetails } from '../../../../shared/review/review-details/review-details';
import { ReviewStatusPill } from '../../../../shared/review/review-status-pill/review-status-pill';

@Component({
  selector: 'app-mapped-controls-panel',
  imports: [ReviewDetails, ReviewStatusPill, RouterLink],
  templateUrl: './mapped-controls-panel.html',
  styleUrl: './mapped-controls-panel.scss',
})
export class MappedControlsPanel {
  readonly requirement = input<DashboardRequirement | null>(null);
  readonly removingId = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly mapControl = output<void>();
  readonly edit = output<DashboardMappedControl>();
  readonly remove = output<DashboardMappedControl>();

  protected readonly countLabel = computed(() => {
    const count = this.requirement()?.mappedControls.length ?? 0;
    return `${count} ${count === 1 ? 'control' : 'controls'}`;
  });
}
