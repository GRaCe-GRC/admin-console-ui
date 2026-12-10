import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardControl } from '../../../../core/dashboard/dashboard';
import { ControlPick, ControlPicker } from './control-picker';

describe('ControlPicker', () => {
  function control(controlRef: string, title: string): DashboardControl {
    return {
      status: 'APPROVED',
      reviewedBy: null,
      reviewedAt: null,
      reviewComment: null,
      id: `id-${controlRef}`,
      controlRef,
      title,
      statement: null,
      createdAt: '2026-10-05T09:00:00Z',
      createdBy: 'admin-console',
      mappedRequirements: [],
      enhancements: [],
    };
  }

  const ac2 = control('AC-2', 'Account Management');
  const ac3 = control('AC-3', 'Access Enforcement');
  const ia2 = control('IA-2', 'Identification and Authentication');

  let fixture: ComponentFixture<ControlPicker>;
  let element: HTMLElement;
  let picked: ControlPick[];
  let cancelled: number;

  function render(inputs: { controls?: DashboardControl[]; mappedIds?: string[]; submitting?: boolean; error?: string | null } = {}): void {
    fixture = TestBed.createComponent(ControlPicker);
    element = fixture.nativeElement as HTMLElement;
    picked = [];
    cancelled = 0;
    fixture.componentInstance.pick.subscribe((value) => picked.push(value));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('controls', inputs.controls ?? [ac2, ac3, ia2]);
    fixture.componentRef.setInput('mappedIds', inputs.mappedIds ?? []);
    fixture.componentRef.setInput('requirementLabel', 'Art. 5(1) Management body responsibility');
    fixture.componentRef.setInput('submitting', inputs.submitting ?? false);
    fixture.componentRef.setInput('error', inputs.error ?? null);
    fixture.detectChanges();
  }

  function refs(): string[] {
    return Array.from(element.querySelectorAll('.pick .tag')).map((tag) => tag.textContent?.trim() ?? '');
  }

  function search(value: string): void {
    const input = element.querySelector<HTMLInputElement>('#map-search')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function pick(ref: string): HTMLButtonElement {
    return element.querySelector<HTMLButtonElement>(`[data-testid="pick-${ref}"]`)!;
  }

  it('names the requirement and lists every control', () => {
    render();

    expect(element.querySelector('#map-title')?.textContent?.trim()).toBe('Map a control');
    expect(element.querySelector('[data-testid="map-sub"]')?.textContent?.trim()).toBe('Art. 5(1) Management body responsibility');
    expect(refs()).toEqual(['AC-2', 'AC-3', 'IA-2']);
  });

  it('filters by reference or title, ignoring case', () => {
    render();

    search('ac-');
    expect(refs()).toEqual(['AC-2', 'AC-3']);

    search('  AUTHENTICATION ');
    expect(refs()).toEqual(['IA-2']);
  });

  it('says when nothing matches and when the library is empty', () => {
    render();
    search('zz');
    expect(element.querySelector('[data-testid="no-match"]')?.textContent?.trim()).toBe('No controls match “zz”.');

    render({ controls: [] });
    expect(element.querySelector('[data-testid="no-controls"]')?.textContent?.trim()).toBe(
      'The control library is empty. Add controls in the control library first.',
    );
  });

  it('disables the controls that are already mapped', () => {
    render({ mappedIds: [ac3.id] });

    expect(pick('AC-3').disabled).toBe(true);
    expect(pick('AC-3').textContent).toContain('Already mapped');
    expect(pick('AC-2').disabled).toBe(false);
    expect(pick('AC-2').textContent).not.toContain('Already mapped');
  });

  it('emits the picked control with the trimmed rationale', () => {
    render();
    element.querySelector<HTMLTextAreaElement>('#map-rationale')!.value = ' Covers account approvals ';

    pick('AC-2').click();

    expect(picked).toEqual([{ controlId: ac2.id, rationale: 'Covers account approvals' }]);
  });

  it('sends a null rationale when it is left empty', () => {
    render();

    pick('IA-2').click();

    expect(picked).toEqual([{ controlId: ia2.id, rationale: null }]);
  });

  it('does not emit for a mapped control or while submitting', () => {
    render({ mappedIds: [ac3.id] });
    (fixture.componentInstance as unknown as { choose(control: DashboardControl): void }).choose(ac3);
    expect(picked).toEqual([]);

    render({ submitting: true });
    expect(pick('AC-2').disabled).toBe(true);
    (fixture.componentInstance as unknown as { choose(control: DashboardControl): void }).choose(ac2);
    expect(picked).toEqual([]);
  });

  it('shows the error', () => {
    render({ error: 'The requirement is already mapped to the control' });

    expect(element.querySelector('[data-testid="map-error"]')?.textContent?.trim()).toBe('The requirement is already mapped to the control');
  });

  it('emits cancelled from Close and from the close button', () => {
    render();

    element.querySelector<HTMLButtonElement>('[data-testid="map-cancel"]')!.click();
    element.querySelector<HTMLButtonElement>('[data-testid="map-close"]')!.click();

    expect(cancelled).toBe(2);
  });

  it('clears the search and rationale on reset and focuses the search on focus', () => {
    render();
    search('ac-');
    element.querySelector<HTMLTextAreaElement>('#map-rationale')!.value = 'x';

    fixture.componentInstance.reset();
    fixture.componentInstance.focus();
    fixture.detectChanges();

    expect(refs()).toEqual(['AC-2', 'AC-3', 'IA-2']);
    expect(element.querySelector<HTMLInputElement>('#map-search')!.value).toBe('');
    expect(element.querySelector<HTMLTextAreaElement>('#map-rationale')!.value).toBe('');
    expect(document.activeElement).toBe(element.querySelector('#map-search'));
  });
});
