import type { GroupByMode } from '@/types/warrior';
import styles from './GroupBySwitch.module.css';

export interface GroupBySwitchProps {
  value: GroupByMode;
  onChange: (value: GroupByMode) => void;
  variant?: 'rail' | 'sheet';
  ariaLabel?: string;
}

const OPTIONS: ReadonlyArray<{ value: GroupByMode; label: string }> = [
  { value: 'zone', label: 'Zone' },
  { value: 'layer', label: 'Layer' },
];

/**
 * Segmented Zone | Layer grouping switch (§3.7).
 * Shared between the desktop EquipmentRail and mobile Equipment tab.
 */
export function GroupBySwitch({
  value,
  onChange,
  variant = 'rail',
  ariaLabel = 'Group equipment by',
}: GroupBySwitchProps) {
  return (
    <div
      className={`${styles.segmented} ${variant === 'sheet' ? styles.sheet : ''}`}
      role="group"
      aria-label={ariaLabel}
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.button}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
