import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';
import { isPlayed, weekStart, winner } from '../flight-home';

/** One side of a bracket match: a team (undefined until decided) and its points. */
export interface BracketEntry {
  teamId?: number;
  name?: string;
  score: number | null;
  winner: boolean;
}

/** A match in the bracket: drawn (`match`), a bye, or still to be decided. */
export interface BracketSlot {
  match?: MatchSummary;
  /** The team that goes through without playing; the other entry is empty. */
  bye?: boolean;
  entries: [BracketEntry, BracketEntry];
}

export interface BracketRound {
  round: number;
  week: number;
  name: string;
  /** For the phone's round picker: Quarters, Semis, Final. */
  shortName: string;
  date: Date;
  slots: BracketSlot[];
}

const TBD: BracketEntry = { score: null, winner: false };

/** Round names, counted back from the final. */
function roundNames(round: number, rounds: number): [string, string] {
  switch (rounds - round) {
    case 0:
      return ['Final', 'Final'];
    case 1:
      return ['Semifinals', 'Semis'];
    case 2:
      return ['Quarterfinals', 'Quarters'];
    default:
      return [`Round ${round}`, `Round ${round}`];
  }
}

/** The team that won a played match, as an entry for the next round. */
function advancing(slot: BracketSlot | undefined): BracketEntry {
  if (slot?.bye) {
    return { ...slot.entries[0], score: null, winner: false };
  }
  const match = slot?.match;
  const side = match && winner(match);
  if (!match || !side) {
    return TBD;
  }
  return side === 'home'
    ? { teamId: match.home_team_id, name: match.home_team_name, score: null, winner: false }
    : { teamId: match.away_team_id, name: match.away_team_name, score: null, winner: false };
}

/**
 * A playoff flight's bracket (#417), from its match list: each week is a round, and the bracket
 * has as many rounds as it takes to get the teams down to one. A later round's match is drawn
 * beside the two it follows from, matched by team. Rounds not drawn yet show the winners so far
 * and "To be decided"; a team in round 2 with no first-round match had a bye.
 */
export function playoffBracket(info: FlightInfo, matches: readonly MatchSummary[]): BracketRound[] {
  const teams = new Set(matches.flatMap((m) => [m.home_team_id, m.away_team_id]));
  const teamCount = Math.max(info.num_teams ?? 0, teams.size, 2);
  const weeks = [...new Set(matches.map((m) => m.week))].sort((a, b) => a - b);
  const rounds = Math.max(Math.ceil(Math.log2(teamCount)), weeks.length, 1);
  const firstWeek = weeks[0] ?? 1;

  // Matches by round, in the order the API lists them
  const byRound = Array.from({ length: rounds }, (_, i) =>
    matches.filter((m) => m.week === firstWeek + i).sort((a, b) => a.match_id - b.match_id),
  );

  // Place matches from the final down: a match's two feeders are the earlier matches with its
  // teams. Slots still empty take the round's other matches in order.
  const placed: (MatchSummary | undefined)[][] = byRound.map((_, i) =>
    Array(2 ** (rounds - 1 - i)).fill(undefined),
  );
  const byes: (BracketEntry | undefined)[][] = placed.map((slots) => slots.map(() => undefined));
  const unplaced = byRound.map((list) => [...list]);
  const take = (round: number, teamId: number) => {
    const list = unplaced[round];
    const index = list.findIndex((m) => m.home_team_id === teamId || m.away_team_id === teamId);
    return index < 0 ? undefined : list.splice(index, 1)[0];
  };
  const fillRest = (round: number) => {
    placed[round] = placed[round].map(
      (match, i) => match ?? (byes[round][i] ? undefined : unplaced[round].shift()),
    );
  };

  fillRest(rounds - 1);
  for (let r = rounds - 1; r > 0; r--) {
    placed[r].forEach((match, i) => {
      if (!match) return;
      const sides: [number, string][] = [
        [match.home_team_id, match.home_team_name],
        [match.away_team_id, match.away_team_name],
      ];
      sides.forEach(([teamId, name], k) => {
        const feeder = take(r - 1, teamId);
        if (feeder) {
          placed[r - 1][2 * i + k] = feeder;
        } else if (byRound[r - 1].length > 0 || r - 1 === 0) {
          // Nothing earlier with this team: it went through without playing
          byes[r - 1][2 * i + k] = { teamId, name, score: null, winner: false };
        }
      });
    });
    fillRest(r - 1);
  }

  // Build the rounds from the first, so undrawn matches can show who has gone through
  const result: BracketRound[] = [];
  for (let r = 0; r < rounds; r++) {
    const week = firstWeek + r;
    const [name, shortName] = roundNames(r + 1, rounds);
    const slots = placed[r].map((match, i): BracketSlot => {
      if (match) {
        const side = winner(match);
        return {
          match,
          entries: [
            {
              teamId: match.home_team_id,
              name: match.home_team_name,
              score: match.home_score,
              winner: side === 'home',
            },
            {
              teamId: match.away_team_id,
              name: match.away_team_name,
              score: match.away_score,
              winner: side === 'away',
            },
          ],
        };
      }
      const bye = byes[r][i];
      if (bye) {
        return { bye: true, entries: [bye, TBD] };
      }
      const earlier = result[r - 1]?.slots;
      return { entries: [advancing(earlier?.[2 * i]), advancing(earlier?.[2 * i + 1])] };
    });
    result.push({
      round: r + 1,
      week,
      name,
      shortName,
      date: weekStart(info, week),
      slots,
    });
  }
  return result;
}

/** Whether a slot's match has been played, so it opens a scorecard. */
export function slotPlayed(slot: BracketSlot): boolean {
  return !!slot.match && isPlayed(slot.match);
}
