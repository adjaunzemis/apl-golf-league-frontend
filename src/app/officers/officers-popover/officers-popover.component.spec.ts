import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OfficersPopoverComponent } from './officers-popover.component';
import { OfficersService } from '../officers.service';
import { Committee, Officer } from 'src/app/shared/officer.model';
import { FakeRequestState, fakeRequestState } from 'src/app/testing/component-testing';

const officer = (name: string, role: string, year = 2026, committee = Committee.LEAGUE) =>
  ({
    id: name.length,
    name,
    role,
    year,
    committee,
    email: `${name.split(' ')[0]}@example.com`,
  }) as Officer;

describe('OfficersPopoverComponent', () => {
  let fixture: ComponentFixture<OfficersPopoverComponent>;
  let state: FakeRequestState<Officer[]>;
  let getOfficersList: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    state = fakeRequestState<Officer[]>();
    getOfficersList = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: OfficersService, useValue: { officers: state.state, getOfficersList } },
      ],
    });
    fixture = TestBed.createComponent(OfficersPopoverComponent);
    fixture.componentRef.setInput('season', { year: 2026, is_active: true });
    fixture.detectChanges();
  });

  const component = () =>
    fixture.componentInstance as unknown as {
      officers: () => Officer[] | undefined;
      emailAll: () => string;
      title: () => string;
    };

  it('loads the season’s officers', () => {
    expect(getOfficersList).toHaveBeenCalledWith(2026);
    expect(component().title()).toBe('2026 officers');
  });

  it('lists league officers only, with one email link for all of them', () => {
    state.respond([
      officer('Jordan Ellis', 'President'),
      officer('Indigo Shaw', 'Vice President'),
      officer('Casey Morgan', 'Chair', 2026, Committee.TOURNAMENT),
    ]);
    expect(
      component()
        .officers()
        ?.map((o) => o.name),
    ).toEqual(['Jordan Ellis', 'Indigo Shaw']);
    expect(component().emailAll()).toBe('Jordan@example.com;Indigo@example.com');
  });

  it('ignores a list loaded for another season', () => {
    state.respond([officer('Jordan Ellis', 'President', 2025)]);
    expect(component().officers()).toBeUndefined();
  });
});
