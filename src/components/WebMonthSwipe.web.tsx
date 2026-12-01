import { type ReactNode, useRef } from "react";

const swipeDistance = 48;

export function WebMonthSwipe({
  children,
  onMoveMonth,
}: {
  children: ReactNode;
  onMoveMonth: (offset: -1 | 1) => void;
}) {
  const start = useRef<{ id: number; x: number; y: number }>(null);
  const swiped = useRef(false);
  return (
    <div
      style={{ touchAction: "pan-y", display: "flex", flexDirection: "column", flex: 1 }}
      onPointerDown={(event) => {
        swiped.current = false;
        if (event.pointerType !== "mouse")
          start.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onPointerCancel={() => {
        start.current = null;
      }}
      onPointerUp={(event) => {
        const origin = start.current;
        start.current = null;
        if (origin?.id !== event.pointerId) return;
        const horizontal = event.clientX - origin.x;
        const vertical = event.clientY - origin.y;
        if (Math.abs(horizontal) < swipeDistance || Math.abs(horizontal) <= Math.abs(vertical))
          return;
        swiped.current = true;
        onMoveMonth(horizontal < 0 ? 1 : -1);
      }}
      onClickCapture={(event) => {
        if (!swiped.current) return;
        swiped.current = false;
        if (event.detail) event.stopPropagation();
      }}
    >
      {children}
    </div>
  );
}
