import { TestBed } from '@angular/core/testing';
import { Type } from '@angular/core';

import { TableSkeletonComponent } from './table-skeleton.component';
import { CardListSkeletonComponent } from './card-list-skeleton.component';
import { StatBlockSkeletonComponent } from './stat-block-skeleton.component';
import { placeholderWidth, range } from './skeleton-utils';

function render<T>(component: Type<T>, inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(component);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  return {
    el,
    count: (testId: string) => el.querySelectorAll(`[data-testid="${testId}"]`).length,
  };
}

describe('skeleton utils', () => {
  it('range() lists indexes and ignores negative or fractional counts', () => {
    expect(range(3)).toEqual([0, 1, 2]);
    expect(range(0)).toEqual([]);
    expect(range(-2)).toEqual([]);
    expect(range(2.7)).toEqual([0, 1]);
  });

  it('placeholderWidth() varies between rows but is stable for a row', () => {
    expect(placeholderWidth(0)).not.toBe(placeholderWidth(1));
    expect(placeholderWidth(7)).toBe(placeholderWidth(7));
  });
});

describe.each([
  ['TableSkeletonComponent', TableSkeletonComponent],
  ['CardListSkeletonComponent', CardListSkeletonComponent],
  ['StatBlockSkeletonComponent', StatBlockSkeletonComponent],
] as const)('%s accessibility', (_name, component) => {
  it('marks itself busy and names what is loading', () => {
    const { el } = render(component as Type<unknown>, { label: 'Loading standings' });
    expect(el.getAttribute('aria-busy')).toBe('true');
    expect(el.getAttribute('role')).toBe('status');
    expect(el.getAttribute('aria-label')).toBe('Loading standings');
    expect(el.textContent).toContain('Loading standings');
  });

  it('has a generic label by default', () => {
    expect(render(component as Type<unknown>).el.getAttribute('aria-label')).toBe('Loading…');
  });
});

describe('TableSkeletonComponent', () => {
  it('renders 5 rows of 4 columns with a header by default', () => {
    const { el, count } = render(TableSkeletonComponent);
    expect(count('skeleton-header')).toBe(1);
    expect(count('skeleton-row')).toBe(5);
    expect(el.querySelectorAll('[data-testid="skeleton-row"] p-skeleton').length).toBe(20);
  });

  it('matches the requested size, and can leave out the header', () => {
    const { el, count } = render(TableSkeletonComponent, { rows: 3, cols: 6, header: false });
    expect(count('skeleton-header')).toBe(0);
    expect(count('skeleton-row')).toBe(3);
    expect(el.querySelectorAll('[data-testid="skeleton-row"] p-skeleton').length).toBe(18);
  });
});

describe('CardListSkeletonComponent', () => {
  it('renders 3 items with a logo, a title and 2 detail lines by default', () => {
    const { el, count } = render(CardListSkeletonComponent);
    expect(count('skeleton-item')).toBe(3);
    // 1 logo + 1 title + 2 lines per item
    expect(el.querySelectorAll('p-skeleton').length).toBe(12);
  });

  it('matches the requested count, without logos', () => {
    const { el, count } = render(CardListSkeletonComponent, { count: 5, image: false, lines: 1 });
    expect(count('skeleton-item')).toBe(5);
    expect(el.querySelectorAll('p-skeleton').length).toBe(10);
  });

  it('separates items with a border, except the first', () => {
    const items = render(CardListSkeletonComponent).el.querySelectorAll(
      '[data-testid="skeleton-item"]',
    );
    expect(items[0].classList).not.toContain('border-t');
    expect(items[1].classList).toContain('border-t');
  });
});

describe('StatBlockSkeletonComponent', () => {
  it('renders 4 label/value rows and no title by default', () => {
    const { count } = render(StatBlockSkeletonComponent);
    expect(count('skeleton-row')).toBe(4);
    expect(count('skeleton-title')).toBe(0);
  });

  it('can show a title placeholder', () => {
    const { count } = render(StatBlockSkeletonComponent, { rows: 2, title: true });
    expect(count('skeleton-row')).toBe(2);
    expect(count('skeleton-title')).toBe(1);
  });
});
