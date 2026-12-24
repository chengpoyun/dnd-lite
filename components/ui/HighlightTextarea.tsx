/**
 * HighlightTextarea - 文字框內的關鍵字標色
 * textarea 本身無法上色，所以在正後方墊一層字型／間距完全相同、文字透明的底，只畫關鍵字底色。
 * 沒有搜尋字時就是一般 textarea。
 */
import React, { useLayoutEffect, useRef, useState } from 'react';
import { HighlightText } from './HighlightText';

interface HighlightTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'className' | 'defaultValue'> {
  query: string;
  defaultValue: string;
  /** 外觀（框線、內距、字級），文字框與底層共用 */
  className: string;
  /** 在版面中的尺寸與間距 */
  layoutClassName: string;
}

export const HighlightTextarea: React.FC<HighlightTextareaProps> = ({
  query,
  defaultValue,
  className,
  layoutClassName,
  onChange,
  ...props
}) => {
  const [value, setValue] = useState(defaultValue);
  const area = useRef<HTMLTextAreaElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const active = !!query.trim();

  const syncScroll = () => {
    if (area.current && backdrop.current) backdrop.current.scrollTop = area.current.scrollTop;
  };

  // 開啟時捲到第一個符合處
  useLayoutEffect(() => {
    const first = backdrop.current?.querySelector('mark');
    if (first && area.current) {
      area.current.scrollTop = first.offsetTop - 24;
      syncScroll();
    }
  }, []);

  if (!active) {
    return <textarea {...props} className={`${className} ${layoutClassName} resize-none`} defaultValue={defaultValue} onChange={onChange} />;
  }

  return (
    <div className={`relative ${layoutClassName}`}>
      <div
        ref={backdrop}
        aria-hidden
        className={`${className} absolute inset-0 overflow-hidden whitespace-pre-wrap break-words !text-transparent`}
      >
        <HighlightText text={value} query={query} markClassName="!text-transparent" />
        {/* 結尾是換行時，讓底層高度跟文字框一致 */}
        {' '}
      </div>
      <textarea
        {...props}
        ref={area}
        className={`${className} absolute inset-0 h-full resize-none !bg-transparent`}
        defaultValue={defaultValue}
        onChange={(e) => {
          setValue(e.target.value);
          onChange?.(e);
        }}
        onScroll={syncScroll}
      />
    </div>
  );
};
