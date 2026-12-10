import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AppHeader } from './app-header';

@Component({ selector: 'app-blank', template: '' })
class Blank {}

describe('AppHeader', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: Blank }])],
    }),
  );

  function render(): HTMLElement {
    const fixture = TestBed.createComponent(AppHeader);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  async function renderAt(url: string): Promise<HTMLElement> {
    const harness = await RouterTestingHarness.create();
    const fixture = TestBed.createComponent(AppHeader);
    await harness.navigateByUrl(url);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function current(element: HTMLElement): string[] {
    return Array.from(element.querySelectorAll('.sections a[aria-current="page"]')).map((link) => link.textContent!.trim());
  }

  it('shows the logo and the product name', () => {
    const element = render();

    expect(element.querySelector('app-logo-mark svg')).not.toBeNull();
    expect(element.querySelector('app-logo-mark')?.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('[data-testid="brand"]')?.textContent?.trim()).toBe('GRaCe-GRC');
    expect(element.textContent).toContain('Admin console');
  });

  it('shows the signed-in user with initials', () => {
    const user = render().querySelector('[data-testid="user"]')!;

    expect(user.getAttribute('aria-label')).toBe('Signed in as Compliance Expert');
    expect(user.querySelector('.user-name')?.textContent?.trim()).toBe('Compliance Expert');
    expect(user.querySelector('.avatar')?.textContent?.trim()).toBe('CE');
  });

  it('links the three sections', () => {
    const links = Array.from(render().querySelectorAll<HTMLAnchorElement>('.sections a'));

    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Regulatory data', '/authorities'],
      ['Control library', '/control-library'],
      ['Review', '/review'],
    ]);
  });

  it('highlights Regulatory data on the regulatory pages', async () => {
    expect(current(await renderAt('/authorities/3f2c1a9e'))).toEqual(['Regulatory data']);
  });

  it('highlights Control library on the library pages', async () => {
    expect(current(await renderAt('/control-library/6c5b4a39'))).toEqual(['Control library']);
  });

  it('highlights Control library on the control pages', async () => {
    expect(current(await renderAt('/controls/9d8c7b6a'))).toEqual(['Control library']);
  });

  it('highlights Review on the review queue', async () => {
    expect(current(await renderAt('/review'))).toEqual(['Review']);
  });

  it('follows later navigations', async () => {
    const harness = await RouterTestingHarness.create('/authorities');
    const fixture = TestBed.createComponent(AppHeader);
    fixture.detectChanges();
    expect(current(fixture.nativeElement)).toEqual(['Regulatory data']);

    await harness.navigateByUrl('/control-library');
    fixture.detectChanges();

    expect(current(fixture.nativeElement)).toEqual(['Control library']);
  });
});
