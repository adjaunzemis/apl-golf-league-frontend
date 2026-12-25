import { computeTeePar } from './tee.model';

describe('computeTeePar', () => {
  it('sums the hole pars', () => {
    const holes = [4, 3, 5, 4, 4, 3, 4, 5, 4].map((par) => ({ par }));
    expect(computeTeePar({ holes } as never)).toBe(36);
  });
});
