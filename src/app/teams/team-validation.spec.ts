import { validateTeam } from './team-validation';

describe('validateTeam', () => {
  const captain = { golfer_id: 1, role: 'Captain' };
  const player = { golfer_id: 2, role: 'Player' };

  it('accepts a valid team', () => {
    expect(validateTeam("O'Brien Swingers - 2", [captain, player])).toEqual([]);
  });

  it.each([
    [undefined, 'at least 3'],
    ['', 'at least 3'],
    ['  ab  ', 'at least 3'],
    ['x'.repeat(33), 'at most 32'],
    ['Team #1', 'letters, numbers'],
    ['Team_One', 'letters, numbers'],
  ])('rejects team name %j', (name, message) => {
    const errors = validateTeam(name, [captain]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain(message);
  });

  it('accepts names at the length limits', () => {
    expect(validateTeam('abc', [captain])).toEqual([]);
    expect(validateTeam('x'.repeat(32), [captain])).toEqual([]);
  });

  it('requires a captain', () => {
    expect(validateTeam('Team', [player])).toEqual(['Team must have a captain.']);
    expect(validateTeam('Team', [])).toEqual(['Team must have a captain.']);
  });

  it('allows only one captain', () => {
    expect(validateTeam('Team', [captain, { golfer_id: 2, role: 'Captain' }])).toEqual([
      'Team cannot have more than one captain.',
    ]);
  });

  it('recognises the API spelling of the captain role', () => {
    expect(validateTeam('Team', [{ golfer_id: 1, role: 'CAPTAIN' }])).toEqual([]);
  });

  it('rejects the same golfer twice', () => {
    expect(validateTeam('Team', [captain, { golfer_id: 1, role: 'Player' }])).toEqual([
      'A golfer is listed more than once.',
    ]);
  });

  it('reports every broken rule at once', () => {
    expect(validateTeam('', [player, player])).toHaveLength(3);
  });
});
