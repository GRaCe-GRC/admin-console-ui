import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardMappedControl, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { ReviewActions } from '../../../../shared/review/review-actions/review-actions';
import { ReviewDetails } from '../../../../shared/review/review-details/review-details';
import { ReviewStatusPill } from '../../../../shared/review/review-status-pill/review-status-pill';
import { ReviewDecision, ReviewTarget } from '../../../../shared/review/review-status';

@Component({
  selector: 'app-mapped-controls-panel',
  imports: [ReviewActions, ReviewDetails, ReviewStatusPill, RouterLink],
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
  readonly review = output<ReviewTarget<'requirement' | 'mapping'>>();

  protected readonly countLabel = computed(() => {
    const count = this.requirement()?.mappedControls.length ?? 0;
    return `${count} ${count === 1 ? 'control' : 'controls'}`;
  });

  protected requirementLabel(requirement: DashboardRequirement): string {
    return [requirement.provisionRef, requirement.heading].filter(Boolean).join(' ');
  }

  protected mappingLabel(requirement: DashboardRequirement, mapping: DashboardMappedControl): string {
    return `${requirement.provisionRef} ↔ ${mapping.controlRef} ${mapping.title}`;
  }

  protected reviewRequirement(requirement: DashboardRequirement, status: ReviewDecision): void {
    this.review.emit({ kind: 'requirement', id: requirement.id, label: this.requirementLabel(requirement), status });
  }

  protected reviewMapping(requirement: DashboardRequirement, mapping: DashboardMappedControl, status: ReviewDecision): void {
    this.review.emit({ kind: 'mapping', id: mapping.mappingId, label: this.mappingLabel(requirement, mapping), status });
  }
}
