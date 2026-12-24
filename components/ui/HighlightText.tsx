import React from 'react';
import { HIGHLIGHT_CLASS, splitByQuery } from '../../utils/highlight';

/** 純文字中的搜尋關鍵字標色 */
export const HighlightText: React.FC<{ text: string; query: string; markClassName?: string }> = ({
  text,
  query,
  markClassName = 'text-inherit',
}) => (
  <>
    {splitByQuery(text, query).map((part, i) =>
      part.match ? (
        <mark key={i} className={`${HIGHLIGHT_CLASS} ${markClassName}`}>
          {part.text}
        </mark>
      ) : (
        part.text
      )
    )}
  </>
);
