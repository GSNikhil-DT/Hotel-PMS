"use client";

import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

type ResizableSidebarLayoutProps = {
  sidebar: ReactNode;
  main: ReactNode;
  minWidth?: number;
  maxWidth?: number;
  defaultWidth?: number;
  storageKey?: string;
};

export function ResizableSidebarLayout({
  sidebar,
  main,
  minWidth = 240,
  maxWidth = 420,
  defaultWidth = 288,
  storageKey = "pms.sidebar.width",
}: ResizableSidebarLayoutProps) {
  const [sidebarWidth, setSidebarWidth] = useState(defaultWidth);
  const [didLoadStoredWidth, setDidLoadStoredWidth] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      const raw = window.localStorage.getItem(storageKey);
      const parsed = Number(raw);
      if (raw && Number.isFinite(parsed)) {
        setSidebarWidth(clamp(parsed, minWidth, maxWidth));
      }
      setDidLoadStoredWidth(true);
    });
  }, [maxWidth, minWidth, storageKey]);

  useEffect(() => {
    if (!didLoadStoredWidth) return;
    window.localStorage.setItem(storageKey, String(sidebarWidth));
  }, [didLoadStoredWidth, sidebarWidth, storageKey]);

  useEffect(() => {
    if (!dragging) return;

    function handleMove(event: PointerEvent) {
      setSidebarWidth(clamp(event.clientX, minWidth, maxWidth));
    }

    function stopDrag() {
      setDragging(false);
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", stopDrag);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", stopDrag);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, [dragging, maxWidth, minWidth]);

  return (
    <>
      <div className="min-h-screen md:hidden">{main}</div>

      <div className="hidden min-h-screen w-full md:flex">
        <div className="relative shrink-0" style={{ width: sidebarWidth }}>
          <div className="h-full w-full">{sidebar}</div>
          <button
            type="button"
            aria-label="Resize sidebar"
            onPointerDown={() => setDragging(true)}
            className={cn(
              "absolute inset-y-0 -right-1 z-20 w-2 cursor-col-resize bg-transparent transition-colors",
              "after:absolute after:inset-y-0 after:left-1/2 after:w-px after:-translate-x-1/2 after:bg-border/80",
              "hover:bg-primary/10 hover:after:bg-primary/60",
              dragging && "bg-primary/15 after:bg-primary/70",
            )}
          />
        </div>

        <div className="min-h-screen min-w-0 flex-1">{main}</div>
      </div>
    </>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
