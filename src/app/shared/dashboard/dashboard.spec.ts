import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { stubResizeObserver } from 'src/app/testing/component-testing';
import { DashboardColumnComponent } from './dashboard-column.component';
import { DashboardComponent, DashboardTab } from './dashboard.component';
import { PageHeaderComponent } from './page-header.component';
import { PanelComponent } from './panel.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DashboardComponent, DashboardColumnComponent, PageHeaderComponent, PanelComponent],
  template: `
    <app-dashboard [tabs]="tabs()">
      <app-page-header [title]="title()" logo="logo.png" logoAlt="Fairway Hills">
        <span>12 teams</span>
        <button pageActions>Details</button>
      </app-page-header>
      <app-dashboard-column [weight]="7">
        <app-panel title="Matches" section="matches">
          <button panelActions>Next</button>
          <p>Week 7</p>
        </app-panel>
      </app-dashboard-column>
      <app-dashboard-column [weight]="5">
        <app-panel title="Standings" section="standings" fill>Pin Seekers</app-panel>
        <app-panel title="News">Always here</app-panel>
      </app-dashboard-column>
    </app-dashboard>
  `,
})
class HostComponent {
  readonly title = signal<string | undefined>('Monday Flight');
  readonly tabs = signal<DashboardTab[]>([
    { value: 'matches', label: 'Matches' },
    { value: 'standings', label: 'Standings' },
  ]);
}

describe('Dashboard layout', () => {
  let fixture: ComponentFixture<HostComponent>;
  let el: HTMLElement;
  let params$: BehaviorSubject<Record<string, string>>;

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    params$ = new BehaviorSubject<Record<string, string>>({ id: '4' });
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParams: params$ } },
      ],
    });
    fixture = TestBed.createComponent(HostComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  /** Titles of the panels that show on a phone. */
  const phonePanels = () =>
    [...el.querySelectorAll('app-panel')]
      .filter((panel) => !panel.classList.contains('max-lg:hidden'))
      .map((panel) => panel.querySelector('h2')!.textContent);

  it('shows the first section on a phone by default, and panels without a section', () => {
    expect(phonePanels()).toEqual(['Matches', 'News']);
  });

  it("shows the URL's section", () => {
    params$.next({ id: '4', tab: 'standings' });
    fixture.detectChanges();
    expect(phonePanels()).toEqual(['Standings', 'News']);
  });

  it('falls back to the first section for an unknown one', () => {
    params$.next({ id: '4', tab: 'nope' });
    fixture.detectChanges();
    expect(phonePanels()).toEqual(['Matches', 'News']);
  });

  it('shows every panel when there are no tabs', () => {
    fixture.componentInstance.tabs.set([]);
    fixture.detectChanges();
    expect(phonePanels()).toEqual(['Matches', 'Standings', 'News']);
    expect(el.querySelector('p-tabs')).toBeNull();
  });

  it("puts the selected tab in the URL and keeps the page's own parameters", () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    el.querySelectorAll<HTMLElement>('p-tab')[1].click();
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { tab: 'standings' },
        queryParamsHandling: 'merge',
      }),
    );
  });

  it('names each panel by its title', () => {
    const panels = [...el.querySelectorAll('app-panel')];
    const ids = panels.map((panel) => panel.getAttribute('aria-labelledby')!);
    expect(new Set(ids).size).toBe(panels.length);
    expect(el.querySelector(`#${ids[1]}`)!.textContent).toBe('Standings');
  });

  it("makes only a filling panel's body focusable, so it can be scrolled by keyboard", () => {
    const focusable = [...el.querySelectorAll('app-panel')].map(
      (panel) => panel.querySelector('[tabindex="0"]') !== null,
    );
    expect(focusable).toEqual([false, true, false]);
  });

  it('sizes columns by weight', () => {
    const weights = [...el.querySelectorAll<HTMLElement>('app-dashboard-column')].map(
      (column) => column.style.flexGrow,
    );
    expect(weights).toEqual(['7', '5']);
  });

  it('shows a skeleton until the page title is known', () => {
    const header = el.querySelector('app-page-header')!;
    expect(header.querySelector('h1')!.textContent).toBe('Monday Flight');
    expect(header.querySelector('img')!.getAttribute('src')).toBe('assets/logo.png');
    expect(header.textContent).toContain('12 teams');
    expect(header.textContent).toContain('Details');

    fixture.componentInstance.title.set(undefined);
    fixture.detectChanges();
    expect(header.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(header.querySelector('h1')).toBeNull();
  });
});
