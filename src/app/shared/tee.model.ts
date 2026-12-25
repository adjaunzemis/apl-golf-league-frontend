import { Hole, HoleData } from './hole.model';

export interface Tee {
  id: number;
  track_id: number;
  name: string;
  color: string;
  gender: string;
  rating: number;
  slope: number;
  holes: Hole[];
}

export interface TeeData {
  id?: number;
  track_id?: number;
  name: string;
  color: string;
  gender: string;
  rating: number;
  slope: number;
  holes: HoleData[];
}

/** Total par of a tee's holes. */
export function computeTeePar(tee: Pick<Tee, 'holes'>): number {
  return tee.holes.reduce((sum, hole) => sum + hole.par, 0);
}
