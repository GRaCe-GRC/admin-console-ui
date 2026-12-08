import { Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { DashboardControl } from '../../../../core/dashboard/dashboard';

export interface ControlPick {
  controlId: string;
  rationale: string | null;
}

@Component({
  selector: 'app-control-picker',
  templateUrl: './control-picker.html',
  styleUrl: './control-picker.scss',
})
export class ControlPicker {
  readonly controls = input<DashboardControl[]>([]);
  readonly mappedIds = input<string[]>([]);
  readonly requirementLabel = input('');
  readonly submitting = input(false);
  readonly error = input<string | null>(null);
  readonly pick = output<ControlPick>();
  readonly cancelled = output<void>();

  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');
  private readonly rationaleInput = viewChild.required<ElementRef<HTMLTextAreaElement>>('rationaleInput');

  protected readonly query = signal('');
  protected readonly matches = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.controls().filter(
      (control) => !query || control.controlRef.toLowerCase().includes(query) || control.title.toLowerCase().includes(query),
    );
  });

  reset(): void {
    this.query.set('');
    this.searchInput().nativeElement.value = '';
    this.rationaleInput().nativeElement.value = '';
  }

  focus(): void {
    this.searchInput().nativeElement.focus();
  }

  protected search(value: string): void {
    this.query.set(value);
  }

  protected isMapped(control: DashboardControl): boolean {
    return this.mappedIds().includes(control.id);
  }

  protected choose(control: DashboardControl): void {
    if (this.isMapped(control) || this.submitting()) {
      return;
    }
    this.pick.emit({ controlId: control.id, rationale: this.rationaleInput().nativeElement.value.trim() || null });
  }
}
