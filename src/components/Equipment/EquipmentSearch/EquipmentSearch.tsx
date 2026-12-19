import { Search, X } from 'lucide-react';
import type { KeyboardEvent, RefObject } from 'react';
import styles from './EquipmentSearch.module.css';

export interface EquipmentSearchProps {
  value: string;
  onChange: (value: string) => void;
  resultCount: number;
  hasQuery: boolean;
  onMoveToResults?: () => void;
  onSelectFirstResult?: () => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  placeholder?: string;
  showShortcutHint?: boolean;
  variant?: 'rail' | 'sheet';
}

/**
 * Equipment filter search input (§3.7).
 * - ArrowDown moves focus into the matching results tree.
 * - Enter selects the first matching result.
 * - Esc clears the query; a second Esc blurs the input.
 * - Announces result counts politely to screen readers.
 */
export function EquipmentSearch({
  value,
  onChange,
  resultCount,
  hasQuery,
  onMoveToResults,
  onSelectFirstResult,
  inputRef,
  placeholder = 'Search equipment',
  showShortcutHint = true,
  variant = 'rail',
}: EquipmentSearchProps) {
  const resultSummary =
    resultCount === 0
      ? 'No results'
      : `${resultCount} ${resultCount === 1 ? 'result' : 'results'}`;

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      if (value.length > 0) {
        event.preventDefault();
        event.stopPropagation();
        onChange('');
      } else {
        event.currentTarget.blur();
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      if (resultCount > 0 && onMoveToResults) {
        event.preventDefault();
        onMoveToResults();
      }
      return;
    }

    if (event.key === 'Enter') {
      if (hasQuery && resultCount > 0 && onSelectFirstResult) {
        event.preventDefault();
        onSelectFirstResult();
      }
    }
  };

  return (
    <div
      className={`${styles.search} ${variant === 'sheet' ? styles.sheet : ''}`}
      role="search"
    >
      <Search size={16} strokeWidth={1.7} className={styles.icon} aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        role="searchbox"
        className={styles.input}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        spellCheck={false}
      />
      {hasQuery ? (
        <>
          <span className={styles.count} aria-hidden="true">
            {resultSummary}
          </span>
          <button
            type="button"
            className={styles.clearBtn}
            onClick={() => {
              onChange('');
              inputRef?.current?.focus();
            }}
            aria-label="Clear search"
          >
            <X size={14} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </>
      ) : (
        showShortcutHint &&
        variant === 'rail' && (
          <kbd className={styles.shortcut} aria-hidden="true">
            /
          </kbd>
        )
      )}
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {hasQuery ? resultSummary : ''}
      </span>
    </div>
  );
}
