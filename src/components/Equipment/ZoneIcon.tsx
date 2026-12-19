import { Layers } from 'lucide-react';

export interface ZoneIconProps {
  icon: string;
  size?: number;
  className?: string;
}

/**
 * Simple 1.7px stroke line glyphs for warrior equipment zones (§1.6),
 * with a generic fallback so custom warriors with new zone IDs render cleanly.
 */
export function ZoneIcon({ icon, size = 18, className }: ZoneIconProps) {
  const commonProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    style: { flex: 'none', display: 'block' },
    'aria-hidden': true as const,
  };

  switch (icon) {
    case 'head':
      return (
        <svg {...commonProps}>
          <path d="M6 4h12v12c-3 2.5-9 2.5-12 0z" />
          <path d="M7 9h4M13 9h4M12 4v14" />
        </svg>
      );
    case 'torso':
      return (
        <svg {...commonProps}>
          <path d="M8 3 4 6l1 6 2-1v10h10V11l2 1 1-6-4-3c-1 2-2.5 3-4 3S9 5 8 3z" />
        </svg>
      );
    case 'legs':
      return (
        <svg {...commonProps}>
          <path d="M7 3h10l-1 18h-3l-1-11-1 11H8z" />
        </svg>
      );
    case 'held':
      return (
        <svg {...commonProps}>
          <path d="M5 4h14v6c0 6-4 9-7 11-3-2-7-5-7-11z" />
          <path d="M12 4v17M5 9h14" />
        </svg>
      );
    default:
      return (
        <Layers
          size={size}
          strokeWidth={1.7}
          className={className}
          style={{ flex: 'none', display: 'block' }}
          aria-hidden="true"
        />
      );
  }
}
