import { useRef } from 'react';
import type React from 'react';

/** 超過這個距離才算拖曳，避免點擊時的手抖被吃掉 */
const DRAG_THRESHOLD = 5;

/**
 * 讓水平捲動列可以用滑鼠拖曳（觸控本來就能滑，不處理）。
 * 回傳的事件處理器直接展開到捲動容器上。
 */
export function useDragScroll() {
  const dragged = useRef(false);

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    dragged.current = false;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = e.currentTarget;
    const startX = e.clientX;
    const startLeft = el.scrollLeft;
    // 監聽 window 而不是用 pointer capture：capture 會讓點擊事件落在容器上，分頁按鈕就點不到
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > DRAG_THRESHOLD) dragged.current = true;
      if (dragged.current) el.scrollLeft = startLeft - dx;
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  };

  /** 拖曳放開時，不要觸發游標底下按鈕的點擊 */
  const onClickCapture = (e: React.MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  return { onPointerDown, onClickCapture };
}
