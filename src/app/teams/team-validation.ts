/**
 * Team sign-up rules, mirroring the backend's checks in `routers/teams.py` (`validate_team_signup_data`) so
 * the form can block a submission the API would reject. "Golfer already on another team" needs
 * server data and is left to the API.
 */

export const TEAM_NAME_MIN_LENGTH = 3;
export const TEAM_NAME_MAX_LENGTH = 32;
const TEAM_NAME_PATTERN = /^[a-zA-Z0-9\s\-']+$/;

/** Captain role name, as sent to and returned by the API. */
export const CAPTAIN_ROLE = 'Captain';

/** Returns user-facing messages for each rule the team breaks; empty when it is valid. */
export function validateTeam(
  name: string | null | undefined,
  golfers: { golfer_id: number; role: string }[],
): string[] {
  const errors: string[] = [];
  const trimmedName = (name ?? '').trim();

  if (trimmedName.length < TEAM_NAME_MIN_LENGTH) {
    errors.push(`Team name must be at least ${TEAM_NAME_MIN_LENGTH} characters.`);
  } else if (trimmedName.length > TEAM_NAME_MAX_LENGTH) {
    errors.push(`Team name must be at most ${TEAM_NAME_MAX_LENGTH} characters.`);
  } else if (!TEAM_NAME_PATTERN.test(trimmedName)) {
    errors.push('Team name may only contain letters, numbers, spaces, hyphens and apostrophes.');
  }

  const golferIds = golfers.map((g) => g.golfer_id);
  if (new Set(golferIds).size !== golferIds.length) {
    errors.push('A golfer is listed more than once.');
  }

  // The API accepts and may return either 'Captain' or 'CAPTAIN'.
  const captains = golfers.filter(
    (g) => g.role?.toUpperCase() === CAPTAIN_ROLE.toUpperCase(),
  ).length;
  if (captains === 0) {
    errors.push('Team must have a captain.');
  } else if (captains > 1) {
    errors.push('Team cannot have more than one captain.');
  }

  return errors;
}
