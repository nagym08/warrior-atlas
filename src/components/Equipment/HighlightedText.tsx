import { Fragment } from 'react';
import type { HighlightRange } from '@/state/search';

export interface HighlightedTextProps {
  text: string;
  ranges: readonly HighlightRange[];
}

/**
 * Renders `text` with matched search ranges wrapped in `<mark>` elements.
 */
export function HighlightedText({ text, ranges }: HighlightedTextProps) {
  if (!ranges.length) {
    return <>{text}</>;
  }

  const parts: Array<{ content: string; highlighted: boolean }> = [];
  let cursor = 0;

  for (const range of ranges) {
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
