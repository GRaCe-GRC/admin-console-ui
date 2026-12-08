import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { DashboardStore } from '../../../../core/dashboard/dashboard-store';
import { CoverageBar } from '../../components/coverage-bar/coverage-bar';
import { RequirementTree } from '../../components/requirement-tree/requirement-tree';
import { requirementCount } from '../../models/file';

@Component({
  selector: 'app-file-page',
  imports: [CoverageBar, DatePipe, RequirementTree, RouterLink],
  templateUrl: './file-page.html',
  styleUrl: './file-page.scss',
})
export class FilePage implements OnInit {
  private readonly store = inject(DashboardStore);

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
  protected readonly countLabel = computed(() => {
    const file = this.file();
    const count = file ? requirementCount(file) : 0;
    return `${count} ${count === 1 ? 'requirement' : 'requirements'}`;
  });
  protected readonly unmappedOnly = signal(false);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly allMapped = computed(() => this.requirements().every((requirement) => this.isCovered(requirement)));

  ngOnInit(): void {
    this.store.load();
  }

  protected toggleUnmapped(): void {
    this.unmappedOnly.update((value) => !value);
  }

  protected select(requirement: DashboardRequirement): void {
    this.selectedId.set(requirement.id);
  }

  private isCovered(requirement: DashboardRequirement): boolean {
    return requirement.children.length > 0
      ? requirement.children.every((child) => this.isCovered(child))
      : requirement.mappedControls.length > 0;
  }
}
