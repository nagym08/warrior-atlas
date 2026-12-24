import styles from './LayerDepthGlyph.module.css';

export interface LayerDepthGlyphProps {
  depth: number;
  layerCount?: number;
  size?: number;
  tone?: 'default' | 'inverted';
  label?: string;
  className?: string;
}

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

  const activeColor = tone === 'inverted' ? 'var(--text-on-accent)' : 'var(--accent)';
  const inactiveRingColor =
    tone === 'inverted' ? 'var(--glyph-ring-inverted)' : 'var(--glyph-ring-inactive)';
  const inactiveCenterColor =
    tone === 'inverted' ? 'var(--glyph-center-inverted)' : 'var(--border-strong)';

  const outerCount = n - 1;
  const maxRadius = 6.8;
  const minRingRadius = n >= 5 ? 3.5 : 4.0;
  const activeStrokeWidth = n >= 5 ? 1.6 : n === 4 ? 2.0 : 2.3;
  const inactiveStrokeWidth = n >= 5 ? 0.75 : 0.9;
  const activeCenterRadius = n >= 5 ? 1.7 : 2.2;
  const inactiveCenterRadius = n >= 5 ? 1.2 : 1.5;

  const outerRings: { r: number; active: boolean }[] = [];
  for (let i = 0; i < outerCount; i += 1) {
    const r =
      outerCount === 1
        ? maxRadius
        : maxRadius - (i * (maxRadius - minRingRadius)) / (outerCount - 1);
    outerRings.push({ r, active: i === clampedDepth });
  }

  const centerActive = clampedDepth === n - 1;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className={className ? `${styles.glyph} ${className}` : styles.glyph}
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
          strokeWidth={ring.active ? activeStrokeWidth : inactiveStrokeWidth}
        />
      ))}
      {centerActive ? (
        <circle cx="8" cy="8" r={activeCenterRadius} fill={activeColor} />
      ) : (
        <circle
          cx="8"
          cy="8"
          r={inactiveCenterRadius}
          fill="none"
          stroke={inactiveCenterColor}
          strokeWidth="1"
        />
      )}
    </svg>
  );
}
