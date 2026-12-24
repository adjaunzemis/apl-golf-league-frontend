import { cellText, clickRowLink, columnClass, CompactColumn, headerClass } from './compact-table';

interface Row {
  name: string;
  points: number;
}

describe('compact table columns', () => {
  const name: CompactColumn<Row> = { field: 'name', label: 'Golfer' };
  const points: CompactColumn<Row> = {
    field: 'points',
    label: 'Pts',
    title: 'Points won',
    numeric: true,
    hideBelow: 'md',
    format: (row) => row.points.toFixed(1),
  };

  it('right-aligns numbers with even digits', () => {
    expect(columnClass(points)).toContain('text-right tabular-nums');
    expect(columnClass(name)).toBe('text-left');
  });

  it('hides a column below its container size, and only then', () => {
    expect(columnClass(points)).toContain('hidden @md:table-cell');
    expect(columnClass(name)).not.toContain('hidden');
  });

  it('gives the header the cell classes plus its own', () => {
    expect(headerClass(points)).toContain(columnClass(points));
    expect(headerClass(points)).toContain('@md:whitespace-nowrap');
  });

  it('shows the value, or the formatted value', () => {
    const row = { name: 'Alex Carter', points: 7 };
    expect(cellText(name, row)).toBe('Alex Carter');
    expect(cellText(points, row)).toBe('7.0');
  });
});

describe('clickRowLink', () => {
  let row: HTMLTableRowElement;
  let rowLink: ReturnType<typeof vi.fn<(event: Event) => void>>;

  beforeEach(() => {
    document.body.innerHTML = `
      <table><tbody><tr>
        <td><a data-row-link href="#flight">Monday Flight</a></td>
        <td class="course">Fairway Hills</td>
        <td><button type="button">Edit</button></td>
      </tr></tbody></table>`;
    row = document.querySelector('tr')!;
    rowLink = vi.fn<(event: Event) => void>((event) => event.preventDefault());
    row.querySelector('a')!.addEventListener('click', rowLink);
    row.addEventListener('click', clickRowLink);
  });

  it('clicks the row link for a click anywhere else on the row', () => {
    row.querySelector<HTMLElement>('.course')!.click();
    expect(rowLink).toHaveBeenCalledTimes(1);
  });

  it('leaves clicks on the row’s own links and buttons alone', () => {
    row.querySelector('button')!.click();
    expect(rowLink).not.toHaveBeenCalled();
    row.querySelector('a')!.click();
    expect(rowLink).toHaveBeenCalledTimes(1);
  });
});
