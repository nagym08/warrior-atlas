/**
 * Generic Warrior Atlas data schema.
 * Source of truth: docs/design/ui-design-spec.md (§6.1)
 *
 * All UI components consume these types so no piece names, zone counts,
 * or layer counts are hard-coded to a single warrior.
 */

export type Vec3 = [number, number, number];

export interface Transform {
  position: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
}

export interface WarriorEra {
  label: string;
  start: number;
  end: number;
}

export interface WarriorArmsOf {
  /** Full historical name and title, e.g. "William Marshal, Earl of Pembroke" */
  person: string;
  /** Optional concise display name for compact headers, e.g. "William Marshal" */
  shortName?: string;
  lived: string;
  blazon: string;
  sourceIds: string[];
}

export interface LaterTerm {
  term: string;
  note: string;
}

export interface WarriorModel {
  url: string;
  sizeBytes: number;
  posterUrl: string;
}

export interface WarriorZone {
  id: string;
  label: string;
  /** Icon identifier (e.g. 'head', 'torso', 'legs', 'held') */
  icon: string;
  order: number;
}

export interface WarriorLayer {
  id: string;
  label: string;
  /** 0 = outermost; supports any number of layers */
  depth: number;
}

export type ClaimStatus = 'attested' | 'reconstructed';

export interface Claim {
  text: string;
  status: ClaimStatus;
  sourceIds?: string[];
  /** Explanatory basis shown for reconstructed claims */
  basis?: string;
}

export type TradeoffAxis =
  | 'protection'
  | 'weight'
  | 'heat'
  | 'visibility'
  | 'mobility'
  | 'ventilation'
  | 'cost'
  | (string & {});

export interface PieceTradeoff {
  axis: TradeoffAxis;
  value: 1 | 2 | 3 | 4 | 5;
  label: string;
  claim: Claim;
}

export interface PiecePoses {
  exploded: Transform;
  inspect?: Transform;
}

export interface PieceSections {
  purpose: Claim[];
  construction: Claim[];
  relationships: Claim[];
}

export interface Piece {
  id: string;
  name: string;
  altNames?: string[];
  /** Extra search synonyms, e.g. "chainmail" */
  searchTerms?: string[];
  /** Zone IDs this piece occupies; zoneIds[0] is its primary display zone */
  zoneIds: string[];
  layerId: string;
  /** GLB node names corresponding to this piece */
  meshNames: string[];
  /** Explicit override for occluded-layer auto-peel rule (§3.8) */
  coveredBy?: string[];
  poses: PiecePoses;
  summary: string;
  sections: PieceSections;
  materials?: string[];
  tradeoffs: PieceTradeoff[];
}

export type SourceKind =
  | 'artifact'
  | 'manuscript'
  | 'effigy'
  | 'seal'
  | 'text'
  | 'scholarship';

export interface Source {
  id: string;
  kind: SourceKind;
  title: string;
  date?: string;
  holder?: string;
  url?: string;
  citation: string;
}

export interface Warrior {
  id: string;
  name: string;
  subtitle: string;
  era: WarriorEra;
  region: string;
  armsOf?: WarriorArmsOf;
  laterTerms?: LaterTerm[];
  summary: string;
  model: WarriorModel;
  zones: WarriorZone[];
  layers: WarriorLayer[];
  pieces: Piece[];
  sources: Source[];
}

export type GroupByMode = 'zone' | 'layer';

export type PieceVisibility = 'visible' | 'hidden' | 'auto-hidden';
