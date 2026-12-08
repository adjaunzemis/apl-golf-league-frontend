import { formatErrorDetail } from './error-detail';

describe('formatErrorDetail', () => {
  it('returns a string detail as it is', () => {
    expect(formatErrorDetail('Scorecard is locked')).toBe('Scorecard is locked');
  });

  it('returns undefined for an empty or missing detail', () => {
    expect(formatErrorDetail('  ')).toBeUndefined();
    expect(formatErrorDetail(undefined)).toBeUndefined();
    expect(formatErrorDetail(null)).toBeUndefined();
  });

  it('names the field of a validation error, without the request part', () => {
    expect(
      formatErrorDetail([
        { type: 'missing', loc: ['body', 'golfer_id'], msg: 'Field required', input: {} },
      ]),
    ).toBe('golfer_id: Field required');
  });

  it('joins a nested field path', () => {
    expect(
      formatErrorDetail([
        { loc: ['body', 'rounds', 0, 'score'], msg: 'Input should be greater than 0' },
      ]),
    ).toBe('rounds.0.score: Input should be greater than 0');
  });

  it('keeps a query or path parameter name', () => {
    expect(formatErrorDetail([{ loc: ['query', 'year'], msg: 'Field required' }])).toBe(
      'year: Field required',
    );
  });

  it('shows just the message when the error names no field', () => {
    expect(formatErrorDetail([{ loc: ['body'], msg: 'Invalid JSON' }])).toBe('Invalid JSON');
    expect(formatErrorDetail([{ msg: 'Something is wrong' }])).toBe('Something is wrong');
  });

  it('joins several validation errors', () => {
    expect(
      formatErrorDetail([
        { loc: ['body', 'name'], msg: 'Field required' },
        { loc: ['body', 'year'], msg: 'Input should be a valid integer' },
      ]),
    ).toBe('name: Field required; year: Input should be a valid integer');
  });

  it('returns undefined for a detail it does not recognize', () => {
    expect(formatErrorDetail({ message: 'not FastAPI' })).toBeUndefined();
    expect(formatErrorDetail([{ not: 'an error item' }])).toBeUndefined();
    expect(formatErrorDetail(42)).toBeUndefined();
  });
});
