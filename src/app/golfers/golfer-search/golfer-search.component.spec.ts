import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, map } from 'rxjs';

import { GolferSearchComponent } from './golfer-search.component';
import { GolfersService } from '../golfers.service';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import {
  FakeRequestState,
  fakeRequestState,
  fakeSeasonsService,
  mockNotificationService,
} from 'src/app/testing/component-testing';
import { NotificationService } from 'src/app/notifications/notification.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { Season } from 'src/app/shared/season.model';

const SEASONS: Season[] = [
  { year: 2025, is_active: true },
  { year: 2024, is_active: false },
];

/**
 * The golfer list (#407) shows skeleton rows under its real headers while it first loads (#283),
 * and keeps its filters in the URL.
 */
describe('GolferSearchComponent', () => {
  let fixture: ComponentFixture<GolferSearchComponent>;
  let el: HTMLElement;
  let golfers: FakeRequestState<Golfer[]>;
  let params$: BehaviorSubject<Record<string, string>>;
  let getAllGolfers: ReturnType<typeof vi.fn>;

  function setup(params: Record<string, string> = {}) {
    params$ = new BehaviorSubject(params);
    golfers = fakeRequestState();
    getAllGolfers = vi.fn();
    TestBed.configureTestingModule({
      imports: [GolferSearchComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: params$,
            queryParamMap: params$.pipe(map(convertToParamMap)),
            snapshot: { queryParamMap: convertToParamMap(params) },
          },
        },
        { provide: NotificationService, useValue: mockNotificationService() },
        {
          provide: GolfersService,
          useValue: { getAllGolfers, allGolfers: golfers.state },
        },
        { provide: SeasonsService, useValue: fakeSeasonsService(SEASONS) },
      ],
    });
    fixture = TestBed.createComponent(GolferSearchComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  }

  beforeEach(() => setup());

  const loadingRows = () => el.querySelector('[aria-busy="true"][aria-label="Loading golfers"]');

  it('shows skeleton rows under the real column headers while loading', () => {
    expect(el.querySelector('thead')?.textContent).toContain('Affiliation');
    expect(loadingRows()).not.toBeNull();
    expect(el.querySelector('.p-datatable-mask')).toBeNull();
  });

  it('shows the golfers once they load', () => {
    golfers.respond([{ id: 1, name: 'Alice', affiliation: GolferAffiliation.APL_EMPLOYEE }]);
    fixture.detectChanges();
    expect(loadingRows()).toBeNull();
    expect(el.querySelector('tbody')?.textContent).toContain('Alice');
  });

  it('says so when there are no golfers', () => {
    golfers.respond([]);
    fixture.detectChanges();
    expect(loadingRows()).toBeNull();
    expect(el.textContent).toContain('No golfers found.');
  });

  it('shows a message with Retry when the list fails to load', () => {
    golfers.fail();
    fixture.detectChanges();
    expect(loadingRows()).toBeNull();
    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load golfers");
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(golfers.state.retry).toHaveBeenCalled();
  });

  it("doesn't let the table's in-place sort reorder the service's list", () => {
    const list = [
      { id: 2, name: 'Bob', affiliation: GolferAffiliation.APL_EMPLOYEE },
      { id: 1, name: 'Alice', affiliation: GolferAffiliation.APL_EMPLOYEE },
    ];
    golfers.respond(list);
    fixture.detectChanges();
    expect(list.map((g) => g.name)).toEqual(['Bob', 'Alice']);
  });

  describe('filters', () => {
    const list: Golfer[] = [
      {
        id: 1,
        name: 'Alice Carter',
        affiliation: GolferAffiliation.APL_EMPLOYEE,
        email: 'A@x.org',
      },
      { id: 2, name: 'Bob Nguyen', affiliation: GolferAffiliation.APL_RETIREE },
      { id: 3, name: 'Carla Alison', affiliation: GolferAffiliation.APL_RETIREE },
    ];
    const names = () =>
      [...el.querySelectorAll('tbody a[data-row-link]')].map((a) => a.textContent?.trim());

    it('starts from the search and affiliation in the URL, as after going back', () => {
      TestBed.resetTestingModule();
      setup({ q: 'ali', affiliation: GolferAffiliation.APL_RETIREE });
      golfers.respond(list);
      fixture.detectChanges();
      expect(names()).toEqual(['Carla Alison']);
      expect(el.textContent).toContain('1 of 3 golfers');
    });

    it('writes the search to the URL without adding history', () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      golfers.respond(list);
      fixture.componentInstance.setSearch('bob ');
      fixture.detectChanges();
      expect(names()).toEqual(['Bob Nguyen']);
      expect(navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { q: 'bob' }, replaceUrl: true }),
      );

      fixture.componentInstance.setAffiliation(null);
      expect(navigate).toHaveBeenLastCalledWith(
        [],
        expect.objectContaining({ queryParams: { affiliation: null } }),
      );
    });

    it('links each name to the golfer, with an email button only when there is an address', () => {
      golfers.respond(list);
      fixture.detectChanges();
      const link = el.querySelector<HTMLAnchorElement>('tbody a[data-row-link]')!;
      expect(link.getAttribute('href')).toBe('/golfer?id=1');
      const emails = [...el.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]')];
      expect(emails.map((a) => [a.getAttribute('aria-label'), a.getAttribute('href')])).toEqual([
        ['Email Alice Carter', 'mailto:a@x.org'],
      ]);
    });

    it('says when nothing matches the search', () => {
      golfers.respond(list);
      fixture.componentInstance.setSearch('zed');
      fixture.detectChanges();
      expect(el.textContent).toContain('No golfers match the search');
    });
  });

  describe('season status (#407)', () => {
    const list: Golfer[] = [
      { id: 1, name: 'Alice', affiliation: GolferAffiliation.APL_EMPLOYEE, active: true },
      { id: 2, name: 'Bob', affiliation: GolferAffiliation.APL_RETIREE, active: false },
      { id: 3, name: 'Carla', affiliation: GolferAffiliation.APL_RETIREE, active: true },
    ];
    const names = () =>
      [...el.querySelectorAll('tbody a[data-row-link]')].map((a) => a.textContent?.trim());

    it('loads the active season straight away, and a past season from the URL', () => {
      expect(getAllGolfers).toHaveBeenCalledWith(undefined);
      TestBed.resetTestingModule();
      setup({ year: '2024' });
      expect(getAllGolfers).toHaveBeenCalledWith(2024);
    });

    it('shows each status and counts the active golfers', () => {
      golfers.respond(list);
      fixture.detectChanges();
      expect(el.querySelector('thead')?.textContent).toContain('2025 status');
      const tags = [...el.querySelectorAll('tbody td:nth-child(2) .p-tag')];
      expect(tags.map((tag) => tag.textContent?.trim())).toEqual(['Active', 'Inactive', 'Active']);
      expect(el.textContent).toContain('3 golfers, 2 active in 2025');
    });

    it('tags only inactive golfers on a phone', () => {
      golfers.respond(list);
      fixture.detectChanges();
      const phoneTags = el.querySelectorAll('tbody td.text-right .p-tag');
      expect([...phoneTags].map((tag) => tag.textContent?.trim())).toEqual(['Inactive']);
    });

    it('filters by status from the URL', () => {
      TestBed.resetTestingModule();
      setup({ status: 'inactive' });
      golfers.respond(list);
      fixture.detectChanges();
      expect(names()).toEqual(['Bob']);
      expect(el.textContent).toContain('1 of 3 golfers');
    });

    it('puts a past season in the URL, and drops it for the active one', () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      fixture.componentInstance.selectSeason(SEASONS[1]);
      expect(navigate).toHaveBeenLastCalledWith(
        [],
        expect.objectContaining({ queryParams: { year: '2024' } }),
      );
      fixture.componentInstance.selectSeason(SEASONS[0]);
      expect(navigate).toHaveBeenLastCalledWith(
        [],
        expect.objectContaining({ queryParams: { year: null } }),
      );
    });

    it("shows no status until the API says who's active", () => {
      golfers.respond([{ id: 1, name: 'Alice', affiliation: GolferAffiliation.APL_EMPLOYEE }]);
      fixture.detectChanges();
      expect(el.querySelector('thead')?.textContent).not.toContain('status');
      expect(el.querySelector('[aria-label="Status"]')).toBeNull();
      expect(el.textContent).not.toContain('active in');
    });
  });
});
