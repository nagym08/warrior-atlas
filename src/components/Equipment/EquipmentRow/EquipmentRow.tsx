import { EyeOff } from 'lucide-react';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { PieceSearchMatch } from '@/state/search';
import type { GroupByMode, Piece, PieceVisibility, WarriorLayer } from '@/types/warrior';
import { HighlightedText } from '../HighlightedText/HighlightedText';
import { LayerDepthGlyph } from '../LayerDepthGlyph/LayerDepthGlyph';
import styles from './EquipmentRow.module.css';

export interface EquipmentRowProps {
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
  onKeyDown: (event: KeyboardEvent<HTMLLIElement>) => void;
  rowRef?: (element: HTMLLIElement | null) => void;
}

function getVisibilityAccessibleText(visibility: PieceVisibility): string | null {
  if (visibility === 'auto-hidden') return 'temporarily hidden';
  if (visibility === 'hidden') return 'hidden';
  return null;
}

/**
 * Single equipment piece item inside the Equipment tree (§3.7, §4.4).
 * Encodes state with shape, left bar, text, and ARIA — never colour alone.
 */
export function EquipmentRow({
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
  rowRef,
}: EquipmentRowProps) {
  const isHidden = visibility === 'hidden' || visibility === 'auto-hidden';
  const visibilityLabel = getVisibilityAccessibleText(visibility);

  const accessibleName = [
    piece.name,
    `${layer.label.toLowerCase()} layer`,
    zoneLabel.toLowerCase(),
    visibilityLabel,
  ]
    .filter(Boolean)
    .join(', ');

  const isAltOrTermMatch =
    Boolean(searchMatch) &&
    searchMatch !== undefined &&
    searchMatch.matchedField !== 'name' &&
    searchMatch.ranges.length > 0;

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

    if (isAltOrTermMatch && searchMatch) {
      return (
        <span className={styles.tag}>
          matches{' '}
          <em className={styles.matchTerm}>
            <HighlightedText text={searchMatch.matchedText} ranges={searchMatch.ranges} />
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

    return null;
  };

  return (
    <li
      ref={rowRef}
      role="treeitem"
      aria-selected={selected}
      aria-label={accessibleName}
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
        event.stopPropagation();
        onKeyDown(event);
      }}
    >
      <LayerDepthGlyph depth={layer.depth} layerCount={layerCount} size={16} />
      <span className={styles.name}>
        {searchMatch?.matchedField === 'name' && searchMatch.ranges.length > 0 ? (
          <HighlightedText text={piece.name} ranges={searchMatch.ranges} />
        ) : (
          piece.name
        )}
      </span>
      {renderRightTag()}
    </li>
  );
}
