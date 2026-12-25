import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { HighlightsService } from 'src/app/highlights/highlights.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import {
  FakeRequestState,
  fakeRequestState,
  mockNotificationService,
} from 'src/app/testing/component-testing';
import { Highlight } from '../highlight.model';
import { HighlightsPanelComponent } from './highlights-panel.component';

const highlight = (id: number, values: Partial<Highlight> = {}): Highlight =>
  ({
    id,
    year: 2026,
    kind: 'Kudos',
    source: 'Manual',
    occurred_on: '2026-06-08',
    message: `Kudos ${id}`,
    hidden: false,
    created_at: '',
    details: {},
    ...values,
  }) as Highlight;

describe('HighlightsPanelComponent', () => {
  let fixture: ComponentFixture<HighlightsPanelComponent>;
  let el: HTMLElement;
  let state: FakeRequestState<Highlight[]>;
  let service: Record<string, ReturnType<typeof vi.fn>>;
  let notifications: ReturnType<typeof mockNotificationService>;

  beforeEach(() => {
    state = fakeRequestState<Highlight[]>();
    service = {
      getHighlights: vi.fn(() => state.start()),
      refresh: vi.fn(),
      createHighlight: vi.fn(() => of(highlight(9))),
      updateHighlight: vi.fn(() => of(highlight(1))),
      deleteHighlight: vi.fn(() => of(undefined)),
    };
    notifications = mockNotificationService();
    TestBed.configureTestingModule({
      imports: [HighlightsPanelComponent],
      providers: [
        { provide: HighlightsService, useValue: { ...service, highlights: state.state } },
        { provide: NotificationService, useValue: notifications },
      ],
    });
    fixture = TestBed.createComponent(HighlightsPanelComponent);
    fixture.componentRef.setInput('context', 'flight');
    el = fixture.nativeElement;
  });

  const render = () => fixture.detectChanges();
  const button = (label: string) =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === label,
    );

  it("waits for the page's query, then loads once", () => {
    render();
    expect(service['getHighlights']).not.toHaveBeenCalled();
    fixture.componentRef.setInput('query', { flight_id: 4 });
    render();
    fixture.componentRef.setInput('query', { flight_id: 4 });
    render();
    expect(service['getHighlights']).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[aria-label="Loading highlights"]')).not.toBeNull();
  });

  it('shows the newest three, without hidden ones, and the rest under See all', () => {
    fixture.componentRef.setInput('query', { flight_id: 4 });
    render();
    state.respond([1, 2, 3, 4, 5].map((id) => highlight(id, { hidden: id === 2 })));
    render();
    const items = Array.from(el.querySelectorAll('li')).map((li) => li.textContent);
    expect(items.length).toBe(3);
    expect(items.join()).not.toContain('Kudos 2');
    expect(button('See all')).toBeDefined();
    expect(button('Manage')).toBeUndefined();
  });

  it("says when there aren't any, and offers a retry when they fail", () => {
    fixture.componentRef.setInput('query', { flight_id: 4 });
    render();
    state.respond([]);
    render();
    expect(el.textContent).toContain('No highlights yet');
    expect(button('See all')).toBeUndefined();

    state.start();
    state.fail();
    render();
    expect(el.textContent).toContain("Couldn't load highlights");
  });

  describe('for officers', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('query', { flight_id: 4 });
      fixture.componentRef.setInput('scope', { year: 2026, flight_id: 4 });
      fixture.componentRef.setInput('canEdit', true);
      render();
      state.respond([
        highlight(1, { kind: 'Eagle', source: 'Auto', golfer_name: 'Alex', week: 5 }),
        highlight(2, { hidden: true }),
      ]);
      button('Manage')!.click();
      render();
    });

    it('asks for hidden ones too', () => {
      expect(service['getHighlights']).toHaveBeenCalledWith({
        flight_id: 4,
        include_hidden: true,
      });
    });

    it('adds kudos about the page', () => {
      const textarea = document.querySelector<HTMLTextAreaElement>('textarea')!;
      expect(button('Add')!.disabled).toBe(true);
      textarea.value = '  Closest to the pin: Jamie  ';
      textarea.dispatchEvent(new Event('input'));
      render();
      expect(button('Add')!.disabled).toBe(false);
      button('Add')!.click();
      expect(service['createHighlight']).toHaveBeenCalledWith({
        year: 2026,
        flight_id: 4,
        message: 'Closest to the pin: Jamie',
      });
      expect(service['refresh']).toHaveBeenCalled();
      expect(notifications.showSuccess).toHaveBeenCalled();
    });

    it('hides and shows, and deletes only their own', () => {
      expect(button('Hide')).toBeDefined();
      button('Show')!.click();
      expect(service['updateHighlight']).toHaveBeenCalledWith(2, { hidden: false });
      const deletes = Array.from(document.querySelectorAll('button')).filter(
        (b) => b.textContent?.trim() === 'Delete',
      );
      expect(deletes.length).toBe(1); // the eagle is automatic
      deletes[0].click();
      expect(service['deleteHighlight']).toHaveBeenCalledWith(2);
      expect(service['refresh']).toHaveBeenCalledTimes(2);
    });

    it("keeps the message when adding fails, for the interceptor's toast", () => {
      service['createHighlight'].mockReturnValue(throwError(() => new Error('down')));
      const textarea = document.querySelector<HTMLTextAreaElement>('textarea')!;
      textarea.value = 'Nice';
      textarea.dispatchEvent(new Event('input'));
      render();
      button('Add')!.click();
      render();
      expect(textarea.value).toBe('Nice');
      expect(service['refresh']).not.toHaveBeenCalled();
      expect(notifications.showSuccess).not.toHaveBeenCalled();
    });
  });
});
