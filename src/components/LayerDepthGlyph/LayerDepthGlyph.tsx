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
  const n = Number.isFinite(layerCount) ? Math.max(1, Math.floor(layerCount)) : 1;
  const safeDepth = Number.isFinite(depth) ? Math.floor(depth) : 0;
  const clampedDepth = Math.min(Math.max(0, safeDepth), n - 1);

  const activeColor = tone === 'inverted' ? 'var(--text-on-accent)' : 'var(--accent)';
  const inactiveRingColor =
    tone === 'inverted' ? 'var(--glyph-ring-inverted)' : 'var(--glyph-ring-inactive)';
  const inactiveCenterColor =
    tone === 'inverted' ? 'var(--glyph-center-inverted)' : 'var(--border-strong)';

  const outerCount = n - 1;
  const maxRadius = 6.8;
  const minRingRadius = n <= 3 ? 4.0 : Math.max(1.8, (maxRadius * 2.2) / n);
  const ringSpacing =
    outerCount <= 1 ? maxRadius - minRingRadius : (maxRadius - minRingRadius) / (outerCount - 1);
  const activeStrokeWidth =
    n <= 3 ? 2.3 : Number(Math.min(1.8, ringSpacing * 1.05).toFixed(2));
  const inactiveStrokeWidth =
    n <= 3 ? 0.9 : Number(Math.min(0.85, ringSpacing * 0.42).toFixed(2));
  const inactiveCenterStrokeWidth =
    n <= 3 ? 1 : Number(Math.min(1, ringSpacing * 0.48).toFixed(2));
  const centerBudget = minRingRadius - activeStrokeWidth / 2;
  const inactiveCenterRadius =
    n <= 3
      ? 1.5
      : Number(
          Math.min(1.4, Math.max(0.35, centerBudget * 0.65 - inactiveCenterStrokeWidth / 2)).toFixed(
            2,
          ),
        );
  const activeCenterRadius =
    n <= 3
      ? 2.2
      : Number(Math.min(2.0, (minRingRadius - inactiveStrokeWidth / 2) * 0.68).toFixed(2));

  const outerRings: { r: number; active: boolean }[] = [];
  for (let i = 0; i < outerCount; i += 1) {
    const r = outerCount === 1 ? maxRadius : maxRadius - i * ringSpacing;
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
          strokeWidth={inactiveCenterStrokeWidth}
        />
      )}
    </svg>
  );
}
