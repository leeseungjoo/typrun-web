import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])';

/** Tab 이 창 밖으로 나가지 않게 처음·끝에서 되돌린다. */
function keepFocusInside(e: KeyboardEvent, box: HTMLElement): void {
  const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)];
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || !box.contains(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !box.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}

/**
 * 창(모달)이 열려 있는 동안의 기본 동작 — 열릴 때 한 번만 건다.
 *  · 처음 초점을 initialFocus 에 · Tab 은 box 안에서만 돈다 · Esc 로 닫는다 · 배경 스크롤을 잠근다
 *  · 닫히면 열었던 버튼으로 초점을 돌려준다
 * onClose 가 부모가 다시 그려질 때마다 새 함수로 와도 다시 걸지 않는다(초점을 빼앗지 않게).
 */
export function useModalDialog(boxRef: RefObject<HTMLElement>, initialFocusRef: RefObject<HTMLElement>, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    initialFocusRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
      else if (e.key === 'Tab' && boxRef.current) keepFocusInside(e, boxRef.current);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus();
    };
  }, [boxRef, initialFocusRef]);
}
