import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { GolferSearchComponent } from './golfer-search.component';
import { GolfersService } from '../golfers.service';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import { FakeRequestState, fakeRequestState } from 'src/app/testing/component-testing';

/** The golfer list shows skeleton rows under its real headers while it first loads (#283). */
describe('GolferSearchComponent', () => {
  let fixture: ComponentFixture<GolferSearchComponent>;
  let el: HTMLElement;
  let golfers: FakeRequestState<Golfer[]>;

  beforeEach(() => {
    golfers = fakeRequestState();
    TestBed.configureTestingModule({
      imports: [GolferSearchComponent],
      providers: [
        provideRouter([]),
        {
          provide: GolfersService,
          useValue: { getAllGolfers: vi.fn(), allGolfers: golfers.state },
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
});
