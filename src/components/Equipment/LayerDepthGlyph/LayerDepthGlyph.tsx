export interface LayerDepthGlyphProps {
  /** 0 = outermost layer; layerCount - 1 = innermost layer */
  depth: number;
  /** Total number of layers in the warrior dataset (works for any N >= 1) */
  layerCount?: number;
  /** Icon size in pixels (default 16) */
  size?: number;
  /** Use 'inverted' when rendered on gilt accent surfaces */
  tone?: 'default' | 'inverted';
  /** Accessible label when used standalone without adjacent text */
  label?: string;
  className?: string;
}

/**
 * Custom concentric-ring layer depth indicator (§1.6).
 * Dynamically adapts ring count to any number of layers from the warrior schema.
 */
export function LayerDepthGlyph({
  depth,
  layerCount = 3,
  size = 16,
  tone = 'default',
  label,
  className,
}: LayerDepthGlyphProps) {
  const n = Math.max(1, layerCount);
  const clampedDepth = Math.min(Math.max(0, depth), n - 1);

  const activeColor = tone === 'inverted' ? '#1B1815' : '#E2B65C';
  const inactiveRingColor = tone === 'inverted' ? 'rgba(27, 24, 21, 0.45)' : '#6B6156';
  const inactiveCenterColor = tone === 'inverted' ? 'rgba(27, 24, 21, 0.55)' : '#776C5E';

  const outerRings: { r: number; active: boolean }[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const r = 7 * (1 - i / (n - 0.6));
    outerRings.push({ r, active: i === clampedDepth });
  }

  const centerActive = clampedDepth === n - 1;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className={className}
      style={{ flex: 'none', display: 'block' }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {outerRings.map((ring, idx) => (
        <circle
          key={idx}
          cx="8"
          cy="8"
          r={Number(ring.r.toFixed(2))}
          fill="none"
          stroke={ring.active ? activeColor : inactiveRingColor}
          strokeWidth={ring.active ? 2.3 : 0.9}
        />
      ))}
      {centerActive ? (
        <circle cx="8" cy="8" r="2.2" fill={activeColor} />
      ) : (
        <circle
          cx="8"
          cy="8"
          r="1.5"
          fill="none"
          stroke={inactiveCenterColor}
          strokeWidth="1"
        />
      )}
    </svg>
  );
}
