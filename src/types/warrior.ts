import type { IconName } from '@/types/icon';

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
  person: string;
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

export interface PieceModel {
  url: string;
  sizeBytes?: number;
}

export interface WarriorZone {
  id: string;
  label: string;
  icon: IconName;
  order: number;
}

export interface WarriorLayer {
  id: string;
  label: string;
  depth: number;
}

export type ClaimStatus = 'attested' | 'reconstructed';

export interface AttestedClaim {
  text: string;
  status: 'attested';
  sourceIds: string[];
}

export interface ReconstructedClaim {
  text: string;
  status: 'reconstructed';
  basis: string;
  sourceIds?: string[];
}

export type Claim = AttestedClaim | ReconstructedClaim;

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
  searchTerms?: string[];
  zoneIds: readonly [string, ...string[]];
  layerId: string;
  meshNames: string[];
  model?: PieceModel;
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

export type VisibilityByPieceId = Readonly<Record<string, PieceVisibility>>;
