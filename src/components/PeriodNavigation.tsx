import { useCallback, useRef, useState, type CSSProperties, type TouchEvent, type WheelEvent } from "react";

export function usePeriodNavigation(onNext: () => void, onPrevious: () => void) {
  const touchStart = useRef<{ x: number; y: number; width: number } | null>(null);
  const wheelDistance = useRef(0);
  const gestureLocked = useRef(false);
  const [dragOffset, setDragOffset] = useState(0);

  const navigate = useCallback((direction: -1 | 1) => {
    if (gestureLocked.current) return;

    gestureLocked.current = true;
    if (direction === -1) onPrevious();
    else onNext();
    window.setTimeout(() => {
      gestureLocked.current = false;
    }, 650);
  }, [onNext, onPrevious]);

  const handleWheel = useCallback((event: WheelEvent<HTMLElement>) => {
    if (gestureLocked.current) {
      wheelDistance.current = 0;
      return;
    }

    const horizontalDelta = event.shiftKey ? event.deltaY : event.deltaX;
    if (horizontalDelta === 0) return;

    wheelDistance.current += horizontalDelta;
    if (Math.abs(wheelDistance.current) < 35) return;

    event.preventDefault();
    const direction = wheelDistance.current > 0 ? 1 : -1;
    wheelDistance.current = 0;
    navigate(direction);
  }, [navigate]);

  const handleTouchStart = useCallback((event: TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    if (!touch) return;

    touchStart.current = {
      x: touch.clientX,
      y: touch.clientY,
      width: event.currentTarget.clientWidth,
    };
  }, []);

  const handleTouchMove = useCallback((event: TouchEvent<HTMLElement>) => {
    if (!touchStart.current) return;

    const touch = event.touches[0];
    if (!touch) return;

    const distanceX = touch.clientX - touchStart.current.x;
    const distanceY = touch.clientY - touchStart.current.y;
    if (Math.abs(distanceX) <= Math.abs(distanceY)) return;

    event.preventDefault();
    setDragOffset(Math.max(-touchStart.current.width, Math.min(touchStart.current.width, distanceX)));
  }, []);

  const handleTouchEnd = useCallback((event: TouchEvent<HTMLElement>) => {
    if (!touchStart.current) return;

    const distance = event.changedTouches[0].clientX - touchStart.current.x;
    const threshold = touchStart.current.width * 0.5;
    touchStart.current = null;
    setDragOffset(0);
    if (Math.abs(distance) < threshold) return;

    navigate(distance < 0 ? 1 : -1);
  }, [navigate]);

  return {
    onTouchEnd: handleTouchEnd,
    onTouchMove: handleTouchMove,
    onTouchStart: handleTouchStart,
    onWheel: handleWheel,
    dragOffset,
    periodStyle: { transform: `translateX(${dragOffset}px)` } as CSSProperties,
    isDragging: dragOffset !== 0,
  };
}

export default function PeriodNavigation({
  isCurrent,
  label,
  labelId,
  onToday,
}: {
  isCurrent: boolean;
  label: string | number;
  labelId: string;
  onToday: () => void;
}) {
  return (
    <div
      aria-label="Navigate period"
      className="period-navigation"
    >
      <p className="period-label" id={labelId} key={label}>{label}</p>
      {!isCurrent && <button className="period-today-button" onClick={onToday} type="button">Today</button>}
    </div>
  );
}
