import { ChevronRight, EyeOff } from 'lucide-react';
import type { KeyboardEvent, MouseEvent, Ref } from 'react';
import { HighlightedText } from '@/components/HighlightedText/HighlightedText';
import { LayerDepthGlyph } from '@/components/LayerDepthGlyph/LayerDepthGlyph';
import type { PieceSearchMatch } from '@/state/search';
import type { GroupByMode, Piece, PieceVisibility, WarriorLayer } from '@/types/warrior';
import styles from './EquipmentRow.module.css';

export interface EquipmentRowProps {
  ref?: Ref<HTMLLIElement>;
  piece: Piece;
  layer: WarriorLayer;
  layerCount: number;
  zoneLabel: string;
  groupBy: GroupByMode;
  selected: boolean;
  hovered: boolean;
  visibility: PieceVisibility;
  searchMatch?: PieceSearchMatch;
  tabIndex: number;
  variant?: 'rail' | 'sheet';
  onSelect: (pieceId: string) => void;
  onHover: (pieceId: string | null) => void;
  onFocusRow: (pieceId: string) => void;
  onKeyDown: (pieceId: string, event: KeyboardEvent<HTMLLIElement>) => void;
}

function getVisibilityAccessibleText(visibility: PieceVisibility): string | null {
  if (visibility === 'auto-hidden') return 'temporarily hidden';
  if (visibility === 'hidden') return 'hidden';
  return null;
}

export function EquipmentRow({
  ref,
  piece,
  layer,
  layerCount,
  zoneLabel,
  groupBy,
  selected,
  hovered,
  visibility,
  searchMatch,
  tabIndex,
  variant = 'rail',
  onSelect,
  onHover,
  onFocusRow,
  onKeyDown,
}: EquipmentRowProps) {
  const isHidden = visibility === 'hidden' || visibility === 'auto-hidden';
  const visibilityLabel = getVisibilityAccessibleText(visibility);
  const altOrTermMatch =
    searchMatch && searchMatch.matchedField !== 'name' && searchMatch.ranges.length > 0
      ? searchMatch
      : null;

  const srContext = [
    `${layer.label.toLowerCase()} layer`,
    zoneLabel.toLowerCase(),
    visibilityLabel,
    altOrTermMatch ? `matches ${altOrTermMatch.matchedText}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  const classNames = [
    styles.row,
    variant === 'sheet' ? styles.sheet : '',
    hovered ? styles.hovered : '',
    selected ? styles.selected : '',
    isHidden ? styles.hidden : '',
  ]
    .filter(Boolean)
    .join(' ');

  const handleClick = (event: MouseEvent<HTMLLIElement>) => {
    event.stopPropagation();
    onSelect(piece.id);
  };

  const renderRightTag = () => {
    if (visibility === 'auto-hidden') {
      return (
        <span className={styles.tag} aria-hidden="true">
          <EyeOff size={14} strokeWidth={1.7} />
          Temp. hidden
        </span>
      );
    }

    if (visibility === 'hidden') {
      return (
        <span className={styles.tag} aria-hidden="true">
          <EyeOff size={14} strokeWidth={1.7} />
          Hidden
        </span>
      );
    }

    if (selected) {
      return (
        <span className={`${styles.tag} ${styles.tagSelected}`} aria-hidden="true">
          Selected
        </span>
      );
    }

    if (altOrTermMatch) {
      return (
        <span className={styles.tag} aria-hidden="true">
          matches{' '}
          <em className={styles.matchTerm}>
            <HighlightedText
              text={altOrTermMatch.matchedText}
              ranges={altOrTermMatch.ranges}
            />
          </em>
        </span>
      );
    }

    if (groupBy === 'layer') {
      return (
        <span className={styles.tag} aria-hidden="true">
          {zoneLabel}
        </span>
      );
    }

    if (variant === 'sheet') {
      return (
        <span className={styles.tag} aria-hidden="true">
          <ChevronRight size={14} strokeWidth={1.7} />
        </span>
      );
    }

    return null;
  };

  return (
    <li
      ref={ref}
      role="treeitem"
      aria-selected={selected}
      tabIndex={tabIndex}
      className={classNames}
      onClick={handleClick}
      onMouseEnter={() => onHover(piece.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={(event) => {
        event.stopPropagation();
        onFocusRow(piece.id);
        onHover(piece.id);
      }}
      onKeyDown={(event) => {
        onKeyDown(piece.id, event);
      }}
    >
      <LayerDepthGlyph depth={layer.depth} layerCount={layerCount} size={16} />
      <span className={styles.name}>
        {searchMatch?.matchedField === 'name' && searchMatch.ranges.length > 0 ? (
          <HighlightedText text={piece.name} ranges={searchMatch.ranges} />
        ) : (
          piece.name
        )}
        <span className={styles.srInline}>{`, ${srContext}`}</span>
      </span>
      {renderRightTag()}
    </li>
  );
}
