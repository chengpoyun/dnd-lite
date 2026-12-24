import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useDragScroll } from '../../hooks/useDragScroll';

// jsdom 沒有 PointerEvent，補一個帶 pointerType 的版本
beforeAll(() => {
  class FakePointerEvent extends MouseEvent {
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerType = init.pointerType ?? '';
    }
  }
  vi.stubGlobal('PointerEvent', FakePointerEvent);
});

const onTab = vi.fn();
const Bar = () => (
  <div data-testid="bar" {...useDragScroll()}>
    <button onClick={onTab}>分頁</button>
  </div>
);

const drag = (from: number, to: number, pointerType = 'mouse') => {
  const button = screen.getByText('分頁');
  fireEvent.pointerDown(button, { clientX: from, button: 0, pointerType });
  fireEvent.pointerMove(window, { clientX: to, pointerType });
  fireEvent.pointerUp(window, { clientX: to, pointerType });
  fireEvent.click(button);
};

describe('useDragScroll', () => {
  it('滑鼠往左拖會往右捲，放開時不會誤點分頁', () => {
    onTab.mockClear();
    render(<Bar />);
    drag(300, 200);
    expect(screen.getByTestId('bar').scrollLeft).toBe(100);
    expect(onTab).not.toHaveBeenCalled();
  });

  it('沒有拖動（或只有幾像素抖動）照常點擊', () => {
    onTab.mockClear();
    render(<Bar />);
    drag(300, 297);
    expect(onTab).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('bar').scrollLeft).toBe(0);
  });

  it('放開後移動滑鼠不再捲動', () => {
    render(<Bar />);
    drag(300, 200);
    fireEvent.pointerMove(window, { clientX: 0, pointerType: 'mouse' });
    expect(screen.getByTestId('bar').scrollLeft).toBe(100);
  });

  it('觸控交給瀏覽器原生捲動', () => {
    render(<Bar />);
    drag(300, 200, 'touch');
    expect(screen.getByTestId('bar').scrollLeft).toBe(0);
  });
});
