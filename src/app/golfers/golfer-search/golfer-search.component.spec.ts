import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { GolferSearchComponent } from './golfer-search.component';
import { GolfersService } from '../golfers.service';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';

/** The golfer list shows skeleton rows under its real headers while it first loads (#283). */
describe('GolferSearchComponent', () => {
  let fixture: ComponentFixture<GolferSearchComponent>;
  let el: HTMLElement;
  let golfers$: Subject<Golfer[]>;

  beforeEach(() => {
    golfers$ = new Subject();
    TestBed.configureTestingModule({
      imports: [GolferSearchComponent],
      providers: [
        provideRouter([]),
        {
          provide: GolfersService,
          useValue: { getAllGolfers: vi.fn(), getAllGolfersUpdateListener: () => golfers$ },
        },
      ],
    });
    fixture = TestBed.createComponent(GolferSearchComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const loadingRows = () => el.querySelector('[aria-busy="true"][aria-label="Loading golfers"]');

  it('shows skeleton rows under the real column headers while loading', () => {
    expect(el.querySelector('thead')?.textContent).toContain('Affiliation');
    expect(loadingRows()).not.toBeNull();
    expect(el.querySelector('.p-datatable-mask')).toBeNull();
  });

  it('shows the golfers once they load', () => {
    golfers$.next([{ id: 1, name: 'Alice', affiliation: GolferAffiliation.APL_EMPLOYEE }]);
    fixture.detectChanges();
    expect(loadingRows()).toBeNull();
    expect(el.querySelector('tbody')?.textContent).toContain('Alice');
  });

  it('says so when there are no golfers', () => {
    golfers$.next([]);
    fixture.detectChanges();
    expect(loadingRows()).toBeNull();
    expect(el.textContent).toContain('No golfers found.');
  });
});
