import { Fragment } from 'react';
import type { HighlightRange } from '@/state/search';

export interface HighlightedTextProps {
  text: string;
  ranges: readonly HighlightRange[];
}

export function HighlightedText({ text, ranges }: HighlightedTextProps) {
  if (!ranges.length) {
    return <>{text}</>;
  }

  const clamped = ranges
    .map((range) => ({
      start: Math.max(0, Math.min(text.length, range.start)),
      end: Math.max(0, Math.min(text.length, range.end)),
    }))
    .filter((range) => range.end > range.start)
    .sort((a, b) => a.start - b.start);

  if (!clamped.length) {
    return <>{text}</>;
  }

  const merged: HighlightRange[] = [clamped[0]];
  for (let i = 1; i < clamped.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = clamped[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push(curr);
    }
  }

  const parts: Array<{ content: string; highlighted: boolean }> = [];
  let cursor = 0;

  for (const range of merged) {
    if (range.start > cursor) {
      parts.push({ content: text.slice(cursor, range.start), highlighted: false });
    }
    parts.push({ content: text.slice(range.start, range.end), highlighted: true });
    cursor = range.end;
  }

  if (cursor < text.length) {
    parts.push({ content: text.slice(cursor), highlighted: false });
  }

  return (
    <>
      {parts.map((part, idx) =>
        part.highlighted ? (
          <mark key={idx}>{part.content}</mark>
        ) : (
          <Fragment key={idx}>{part.content}</Fragment>
        ),
      )}
    </>
  );
}
