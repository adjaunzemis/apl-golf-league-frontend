import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { LeagueHomeComponent } from './league-home.component';
import { SeasonsService } from '../seasons/seasons.service';
import { Season } from '../shared/season.model';
import { SectionErrorComponent } from '../shared/section-error/section-error.component';
import { fakeSeasonsService } from '../testing/component-testing';

/** The home page's season: from the URL, or the active season, written back to the URL. */
describe('LeagueHomeComponent season', () => {
  let fixture: ComponentFixture<LeagueHomeComponent>;
  let seasonsService: ReturnType<typeof fakeSeasonsService>;
  let queryParams: BehaviorSubject<Params>;
  let navigate: ReturnType<typeof vi.fn>;

  const seasons: Season[] = [
    { year: 2026, is_active: false },
    { year: 2027, is_active: true },
  ];

  function create(params: Params): void {
    seasonsService = fakeSeasonsService();
    queryParams = new BehaviorSubject(params);
    navigate = vi.fn();
    TestBed.configureTestingModule({
      imports: [LeagueHomeComponent],
      providers: [
        { provide: SeasonsService, useValue: seasonsService },
        { provide: ActivatedRoute, useValue: { queryParams } },
        { provide: Router, useValue: { navigate } },
      ],
    });
    // The dashboards have their own specs; render the page without them.
    TestBed.overrideComponent(LeagueHomeComponent, {
      set: {
        imports: [FormsModule, CardModule, SelectModule, TagModule, SectionErrorComponent],
        schemas: [CUSTOM_ELEMENTS_SCHEMA],
      },
    });
    fixture = TestBed.createComponent(LeagueHomeComponent);
    fixture.detectChanges();
  }

  const lastNavigatedYear = () => navigate.mock.lastCall?.[1].queryParams.year;

  it('asks for the seasons and has no season until they load', () => {
    create({});
    expect(seasonsService.getSeasons).toHaveBeenCalled();
    expect(fixture.componentInstance.selectedSeason()).toBeUndefined();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('shows the active season when the URL names none, and puts it in the URL', () => {
    create({});
    seasonsService.respond(seasons);
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedSeason()?.year).toBe(2027);
    expect(lastNavigatedYear()).toBe(2027);
  });

  it('shows the season in the URL without navigating', () => {
    create({ year: '2026' });
    seasonsService.respond(seasons);
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedSeason()?.year).toBe(2026);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('falls back to the active season when the URL names an unknown year', () => {
    create({ year: '1999' });
    seasonsService.respond(seasons);
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedSeason()?.year).toBe(2027);
    expect(lastNavigatedYear()).toBe(2027);
  });

  it('follows the URL when another season is picked', () => {
    create({ year: '2027' });
    seasonsService.respond(seasons);
    fixture.detectChanges();

    fixture.componentInstance.selectSeason(seasons[0]);
    expect(lastNavigatedYear()).toBe(2026);
    queryParams.next({ year: '2026' });
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedSeason()?.year).toBe(2026);
  });

  it('shows an error with Retry in place of the picker when the seasons fail to load', () => {
    create({});
    seasonsService.fail();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load seasons");
    expect(el.querySelector('p-select')).toBeNull();
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(seasonsService.seasons.retry).toHaveBeenCalled();
  });
});
