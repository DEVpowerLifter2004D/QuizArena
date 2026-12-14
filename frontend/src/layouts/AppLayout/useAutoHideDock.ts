import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';

export type DockPhase = 'collapsed' | 'opening' | 'expanded' | 'waiting-to-hide' | 'closing';
const INACTIVITY_MS = 6000;

/** One timer, owned by the whole interaction region. Route changes never reset this hook. */
export function useAutoHideDock() {
  const [phase, setPhase] = useState<DockPhase>('collapsed');
  const phaseRef = useRef<DockPhase>('collapsed');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hovered = useRef(false);
  const keyboardFocus = useRef(false);
  const keyboardMode = useRef(false);
  const touching = useRef(false);
  const focusOnOpen = useRef(false);
  const focusOnClose = useRef(false);
  const regionRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstItemRef = useRef<HTMLAnchorElement>(null);

  const transition = useCallback((next: DockPhase) => { phaseRef.current = next; setPhase(next); }, []);
  const cancel = useCallback(() => { if (timer.current !== null) clearTimeout(timer.current); timer.current = null; }, []);
  const close = useCallback(() => {
    cancel();
    focusOnClose.current = Boolean(regionRef.current?.contains(document.activeElement));
    keyboardFocus.current = false; focusOnOpen.current = false;
    transition('closing');
  }, [cancel, transition]);

  const wait = useCallback(() => {
    cancel();
    if (hovered.current || keyboardFocus.current || touching.current || phaseRef.current === 'collapsed' || phaseRef.current === 'closing') return;
    transition('waiting-to-hide');
    timer.current = setTimeout(() => {
      timer.current = null;
      if (!hovered.current && !keyboardFocus.current && !touching.current && phaseRef.current === 'waiting-to-hide') close();
    }, INACTIVITY_MS);
  }, [cancel, close, transition]);

  const open = useCallback(() => {
    cancel();
    if (phaseRef.current === 'collapsed' || phaseRef.current === 'closing') transition('opening');
    else if (phaseRef.current === 'waiting-to-hide') transition('expanded');
  }, [cancel, transition]);

  const interact = useCallback(() => {
    open();
    if (!hovered.current && !keyboardFocus.current && !touching.current) wait();
  }, [open, wait]);

  const enter = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    hovered.current = true; open();
  }, [open]);
  const leave = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    hovered.current = false; wait();
  }, [wait]);
  const pointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    keyboardMode.current = false; keyboardFocus.current = false;
    touching.current = event.pointerType === 'touch'; cancel();
    if (phaseRef.current === 'closing') open();
  }, [cancel, open]);
  const pointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') { touching.current = false; wait(); }
  }, [wait]);
  const focus = useCallback(() => {
    if (keyboardMode.current) {
      keyboardFocus.current = true; cancel();
      if (phaseRef.current === 'waiting-to-hide') transition('expanded');
    }
  }, [cancel, transition]);
  const blur = useCallback((event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    const heldByKeyboard = keyboardFocus.current;
    keyboardFocus.current = false;
    if (heldByKeyboard || timer.current === null) wait();
  }, [wait]);
  const keyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && phaseRef.current !== 'collapsed') {
      event.preventDefault(); event.stopPropagation(); close(); return;
    }
    keyboardMode.current = true; keyboardFocus.current = true; cancel();
    if (phaseRef.current === 'waiting-to-hide') transition('expanded');
  }, [cancel, close, transition]);
  const openWithKeyboard = useCallback(() => {
    keyboardMode.current = true; keyboardFocus.current = true; focusOnOpen.current = true; open();
  }, [open]);
  const animationComplete = useCallback(() => {
    if (phaseRef.current === 'opening') transition('expanded');
    else if (phaseRef.current === 'closing') transition('collapsed');
  }, [transition]);

  useLayoutEffect(() => {
    if ((phase === 'opening' || phase === 'expanded') && focusOnOpen.current) {
      focusOnOpen.current = false; firstItemRef.current?.focus();
    }
    if (phase === 'collapsed' && focusOnClose.current) {
      focusOnClose.current = false; triggerRef.current?.focus();
    }
  }, [phase]);

  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => { if (event.key === 'Tab' || event.key.startsWith('Arrow')) keyboardMode.current = true; };
    const pointer = (event: PointerEvent) => {
      const hadKeyboardFocus = keyboardFocus.current;
      keyboardMode.current = false;
      if (event.target instanceof Node && !regionRef.current?.contains(event.target)) {
        keyboardFocus.current = false; touching.current = false;
        if (hadKeyboardFocus) wait();
      }
    };
    const touchEnd = (event: PointerEvent) => {
      if (event.pointerType === 'touch' && touching.current) { touching.current = false; wait(); }
    };
    window.addEventListener('keydown', keyboard, true);
    window.addEventListener('pointerdown', pointer, true);
    window.addEventListener('pointerup', touchEnd, true);
    window.addEventListener('pointercancel', touchEnd, true);
    return () => { cancel(); window.removeEventListener('keydown', keyboard, true); window.removeEventListener('pointerdown', pointer, true);
      window.removeEventListener('pointerup', touchEnd, true); window.removeEventListener('pointercancel', touchEnd, true); };
  }, [cancel, wait]);

  return { phase, regionRef, triggerRef, firstItemRef, interact, openWithKeyboard, animationComplete,
    interactive: phase !== 'collapsed' && phase !== 'closing',
    regionEvents: { onPointerEnter: enter, onPointerLeave: leave, onPointerDownCapture: pointerDown,
      onPointerUpCapture: pointerUp, onPointerCancel: pointerUp, onFocusCapture: focus, onBlurCapture: blur, onKeyDownCapture: keyDown } };
}
