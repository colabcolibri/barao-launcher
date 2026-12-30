import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';

const DRAG_THRESHOLD_PX = 6;
const AUTO_SCROLL_EDGE_PX = 52;
const AUTO_SCROLL_MAX_SPEED = 12;

function findScrollableAncestor(el) {
  let node = el?.parentElement;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) {
      return node;
    }
    node = node.parentElement;
  }
  return document.scrollingElement || null;
}

function computeDropTarget(scope, sourceKey, clientY) {
  const nodes = Array.from(document.querySelectorAll('[data-dnd-scope]')).filter(
    (el) => el.dataset.dndScope === scope
  );
  if (nodes.length < 2) return { overKey: null, position: null };

  const items = nodes
    .map((el) => ({
      key: el.dataset.dndKey,
      rect: el.getBoundingClientRect()
    }))
    .sort((a, b) => a.rect.top - b.rect.top);

  let closest = items[0];
  let bestDist = Infinity;

  for (const item of items) {
    const { top, bottom } = item.rect;
    const dist = clientY < top ? top - clientY : clientY > bottom ? clientY - bottom : 0;
    if (dist < bestDist) {
      bestDist = dist;
      closest = item;
      if (dist === 0) break;
    }
  }

  const midY = closest.rect.top + closest.rect.height / 2;
  const position = clientY < midY ? 'before' : 'after';

  const srcIdx = items.findIndex((i) => i.key === sourceKey);
  const tgtIdx = items.findIndex((i) => i.key === closest.key);

  const isNoOp =
    srcIdx === -1 ||
    tgtIdx === -1 ||
    tgtIdx === srcIdx ||
    (tgtIdx === srcIdx - 1 && position === 'after') ||
    (tgtIdx === srcIdx + 1 && position === 'before');

  if (isNoOp) {
    return { overKey: null, position: null };
  }

  return { overKey: closest.key, position };
}

/**
 * Pointer-based drag-and-drop reordering hook compatible with Tauri WebViews (WKWebView, WebView2, WebKitGTK).
 */
export function usePointerReorder({ onReorder }) {
  const [dragState, setDragState] = useState(null);
  const latestStateRef = useRef(null);
  const onReorderRef = useRef(onReorder);
  const cleanupRef = useRef(null);

  useEffect(() => {
    onReorderRef.current = onReorder;
  }, [onReorder]);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const startDrag = useCallback((e, { scope, itemKey, label }) => {
    if (e.button !== 0) return;

    const handleEl = e.target.closest('[data-drag-handle]');
    if (!handleEl && e.target.closest('button, a, input, select, textarea, [data-no-drag]')) {
      return;
    }

    cleanupRef.current?.();

    const startX = e.clientX;
    const startY = e.clientY;
    const scrollEl = findScrollableAncestor(e.currentTarget);
    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;

    let isActive = false;
    let scrollVelocity = 0;
    let rafId = null;

    const tickAutoScroll = () => {
      if (scrollEl && scrollVelocity !== 0) {
        scrollEl.scrollTop += scrollVelocity;
        if (latestStateRef.current) {
          const { clientY } = latestStateRef.current;
          const { overKey, position } = computeDropTarget(scope, itemKey, clientY);
          const next = { ...latestStateRef.current, overKey, position };
          latestStateRef.current = next;
          setDragState(next);
        }
        rafId = window.requestAnimationFrame(tickAutoScroll);
      } else {
        rafId = null;
      }
    };

    const updateAutoScroll = (clientY) => {
      if (!scrollEl || scrollEl === document.scrollingElement) {
        scrollVelocity = 0;
        return;
      }
      const rect = scrollEl.getBoundingClientRect();
      if (clientY < rect.top + AUTO_SCROLL_EDGE_PX) {
        const ratio = Math.min(1, (rect.top + AUTO_SCROLL_EDGE_PX - clientY) / AUTO_SCROLL_EDGE_PX);
        scrollVelocity = -Math.ceil(ratio * AUTO_SCROLL_MAX_SPEED);
      } else if (clientY > rect.bottom - AUTO_SCROLL_EDGE_PX) {
        const ratio = Math.min(
          1,
          (clientY - (rect.bottom - AUTO_SCROLL_EDGE_PX)) / AUTO_SCROLL_EDGE_PX
        );
        scrollVelocity = Math.ceil(ratio * AUTO_SCROLL_MAX_SPEED);
      } else {
        scrollVelocity = 0;
      }

      if (scrollVelocity !== 0 && rafId === null) {
        rafId = window.requestAnimationFrame(tickAutoScroll);
      }
    };

    const cleanup = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      scrollVelocity = 0;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handleCancel);
      window.removeEventListener('keydown', handleKeyDown);
      if (isActive) {
        document.body.style.userSelect = prevUserSelect;
        document.body.style.cursor = prevCursor;
      }
      cleanupRef.current = null;
    };

    const finishDrag = (commit) => {
      const wasActive = isActive;
      const finalState = latestStateRef.current;
      cleanup();
      latestStateRef.current = null;
      setDragState(null);

      if (wasActive) {
        const suppressClick = (clickEvent) => {
          clickEvent.preventDefault();
          clickEvent.stopPropagation();
        };
        window.addEventListener('click', suppressClick, true);
        window.setTimeout(() => {
          window.removeEventListener('click', suppressClick, true);
        }, 60);

        if (commit && finalState?.overKey && finalState?.position) {
          onReorderRef.current?.({
            scope,
            sourceKey: itemKey,
            targetKey: finalState.overKey,
            position: finalState.position
          });
        }
      }
    };

    function handlePointerMove(ev) {
      if (!isActive) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD_PX) {
          return;
        }
        isActive = true;
        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'grabbing';
        window.getSelection?.()?.removeAllRanges?.();
      }

      const { overKey, position } = computeDropTarget(scope, itemKey, ev.clientY);
      const next = {
        scope,
        sourceKey: itemKey,
        label,
        overKey,
        position,
        clientX: ev.clientX,
        clientY: ev.clientY
      };
      latestStateRef.current = next;
      setDragState(next);
      updateAutoScroll(ev.clientY);
    }

    function handlePointerUp() {
      finishDrag(true);
    }

    function handleCancel() {
      finishDrag(false);
    }

    function handleKeyDown(ev) {
      if (ev.key === 'Escape' && isActive) {
        ev.preventDefault();
        finishDrag(false);
      }
    }

    cleanupRef.current = cleanup;
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handleCancel);
    window.addEventListener('keydown', handleKeyDown);
  }, []);

  const getItemDragProps = useCallback(
    ({ scope, itemKey, label }) => ({
      'data-dnd-scope': scope,
      'data-dnd-key': itemKey,
      onPointerDown: (e) => startDrag(e, { scope, itemKey, label })
    }),
    [startDrag]
  );

  const getDragStatus = useCallback(
    (scope, itemKey) => ({
      isDragging: dragState?.scope === scope && dragState?.sourceKey === itemKey,
      dropPosition:
        dragState?.scope === scope && dragState?.overKey === itemKey ? dragState.position : null
    }),
    [dragState]
  );

  return {
    dragState,
    getItemDragProps,
    getDragStatus
  };
}

export function DropIndicatorLine({ position }) {
  if (!position) return null;
  const posClass = position === 'before' ? '-top-1.5' : '-bottom-1.5';
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-1 ${posClass} z-20 flex items-center`}
    >
      <span className="size-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
      <span className="h-0.5 flex-1 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.75)]" />
    </div>
  );
}

export function DragGhostOverlay({ dragState }) {
  if (!dragState) return null;
  return (
    <div
      aria-hidden="true"
      style={{
        transform: `translate3d(${dragState.clientX + 14}px, ${dragState.clientY + 14}px, 0)`
      }}
      className="pointer-events-none fixed left-0 top-0 z-50 inline-flex max-w-xs items-center gap-2 rounded-xl border border-emerald-500/50 bg-slate-900/95 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-xl shadow-black/50 backdrop-blur-sm"
    >
      <GripVertical className="size-3.5 shrink-0 text-emerald-400" />
      <span className="truncate">{dragState.label}</span>
    </div>
  );
}
