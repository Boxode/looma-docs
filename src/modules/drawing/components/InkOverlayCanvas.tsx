import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { Trash, Palette, X } from '@/shared/icons';

interface Point {
  x: number;
  y: number;
}

type InkEffect = 'solid' | 'rainbow' | 'galaxy' | 'ocean' | 'gold' | 'lava';

interface InkStroke {
  id: string;
  kind: 'pen' | 'pencil' | 'highlighter';
  color: string;
  effect: InkEffect;
  size: number;
  points: Point[];
  shape?: {
    type: 'line' | 'rect' | 'ellipse' | 'triangle';
    x: number;
    y: number;
    w: number;
    h: number;
  };
}

interface InkOverlayCanvasProps {
  targetRef: React.RefObject<HTMLDivElement | null>;
}

const EFFECT_STOPS: Record<Exclude<InkEffect, 'solid'>, string[]> = {
  rainbow: ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6'],
  galaxy: ['#1E1B4B', '#4F46E5', '#A855F7', '#EC4899'],
  ocean: ['#0C4A6E', '#0284C7', '#22D3EE', '#67E8F9'],
  gold: ['#78350F', '#D97706', '#FDE047', '#B45309'],
  lava: ['#7F1D1D', '#DC2626', '#F97316', '#FACC15'],
};

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function pointToSegmentDist(p: Point, v: Point, w: Point): number {
  const l2 = (w.x - v.x) ** 2 + (w.y - v.y) ** 2;
  if (l2 === 0) return dist(p, v);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return dist(p, { x: v.x + t * (w.x - v.x), y: v.y + t * (w.y - v.y) });
}

function pointInPolygon(pt: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function getStrokeBounds(stroke: InkStroke): { minX: number; minY: number; maxX: number; maxY: number } {
  if (stroke.shape) {
    const { x, y, w, h } = stroke.shape;
    return {
      minX: Math.min(x, x + w),
      minY: Math.min(y, y + h),
      maxX: Math.max(x, x + w),
      maxY: Math.max(y, y + h),
    };
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of stroke.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

function hitTestStroke(stroke: InkStroke, p: Point, radius: number): boolean {
  const pad = radius + (stroke.kind === 'highlighter' ? Math.max(8, stroke.size * 2) : stroke.size);
  const b = getStrokeBounds(stroke);
  if (p.x < b.minX - pad || p.x > b.maxX + pad || p.y < b.minY - pad || p.y > b.maxY + pad) {
    return false;
  }
  if (stroke.shape) {
    return true;
  }
  for (let i = 1; i < stroke.points.length; i++) {
    if (pointToSegmentDist(p, stroke.points[i - 1], stroke.points[i]) <= pad) {
      return true;
    }
  }
  return stroke.points.length === 1 && dist(p, stroke.points[0]) <= pad;
}

/**
 * Reconocimiento geométrico ligero para "Tinta a forma":
 * - Trazo recto -> línea recta
 * - Trazo cerrado -> círculo/elipse, triángulo o rectángulo
 */
function recognizeShape(points: Point[]): InkStroke['shape'] | undefined {
  if (points.length < 6) return undefined;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let pathLen = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) pathLen += dist(points[i - 1], p);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  const diag = Math.hypot(w, h);
  if (diag < 22) return undefined;

  const startEndDist = dist(points[0], points[points.length - 1]);

  // 1. Línea recta si la longitud del trazo es casi igual a la distancia inicio-fin
  if (startEndDist > 24 && pathLen / startEndDist < 1.12) {
    return {
      type: 'line',
      x: points[0].x,
      y: points[0].y,
      w: points[points.length - 1].x - points[0].x,
      h: points[points.length - 1].y - points[0].y,
    };
  }

  // 2. Forma cerrada si inicio y fin están relativamente cerca
  if (startEndDist < Math.max(36, diag * 0.35) && w > 18 && h > 18) {
    const cx = minX + w / 2;
    const cy = minY + h / 2;
    const rx = w / 2;
    const ry = h / 2;

    // Medir qué tan cerca están los puntos de la elipse ideal
    let ellipseErr = 0;
    for (const p of points) {
      const norm = Math.hypot((p.x - cx) / rx, (p.y - cy) / ry);
      ellipseErr += Math.abs(norm - 1);
    }
    ellipseErr /= points.length;

    if (ellipseErr < 0.22) {
      return { type: 'ellipse', x: minX, y: minY, w, h };
    }

    // Si los puntos se concentran más arriba/abajo con vértice superior estrecho -> triángulo
    const topBand = points.filter((p) => p.y < minY + h * 0.28);
    const botBand = points.filter((p) => p.y > maxY - h * 0.28);
    const topSpan =
      topBand.length > 1
        ? Math.max(...topBand.map((p) => p.x)) - Math.min(...topBand.map((p) => p.x))
        : 0;
    const botSpan =
      botBand.length > 1
        ? Math.max(...botBand.map((p) => p.x)) - Math.min(...botBand.map((p) => p.x))
        : 0;

    if (botSpan > w * 0.55 && topSpan < w * 0.45) {
      return { type: 'triangle', x: minX, y: minY, w, h };
    }

    return { type: 'rect', x: minX, y: minY, w, h };
  }

  return undefined;
}

function getStrokeStyle(
  ctx: CanvasRenderingContext2D,
  stroke: InkStroke
): string | CanvasGradient {
  if (stroke.effect === 'solid') return stroke.color;
  const stops = EFFECT_STOPS[stroke.effect];
  const b = getStrokeBounds(stroke);
  const grad = ctx.createLinearGradient(
    b.minX,
    b.minY,
    Math.max(b.maxX, b.minX + 40),
    Math.max(b.maxY, b.minY + 40)
  );
  stops.forEach((col, i) => grad.addColorStop(i / (stops.length - 1), col));
  return grad;
}

function drawSingleStroke(ctx: CanvasRenderingContext2D, stroke: InkStroke, isSelected: boolean) {
  ctx.save();

  const style = getStrokeStyle(ctx, stroke);
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';

  if (stroke.kind === 'highlighter') {
    ctx.globalAlpha = 0.36;
    ctx.lineCap = 'butt';
    ctx.lineWidth = Math.max(12, stroke.size * 4.5);
  } else if (stroke.kind === 'pencil') {
    ctx.globalAlpha = 0.72;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.2, stroke.size * 0.9);
  } else {
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    ctx.lineWidth = stroke.size;
  }

  if (isSelected) {
    ctx.shadowColor = 'rgba(47, 107, 255, 0.55)';
    ctx.shadowBlur = 8;
  }

  if (stroke.shape) {
    const { type, x, y, w, h } = stroke.shape;
    ctx.beginPath();
    if (type === 'line') {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + h);
    } else if (type === 'rect') {
      ctx.rect(x, y, w, h);
    } else if (type === 'ellipse') {
      ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
    } else if (type === 'triangle') {
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  const pts = stroke.points;
  if (pts.length === 0) {
    ctx.restore();
    return;
  }

  const tracePath = (offsetX = 0, offsetY = 0) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x + offsetX, pts[0].y + offsetY);
    if (pts.length === 1) {
      ctx.lineTo(pts[0].x + offsetX + 0.1, pts[0].y + offsetY + 0.1);
    } else {
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) / 2 + offsetX;
        const midY = (pts[i].y + pts[i + 1].y) / 2 + offsetY;
        ctx.quadraticCurveTo(pts[i].x + offsetX, pts[i].y + offsetY, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x + offsetX, last.y + offsetY);
    }
    ctx.stroke();
  };

  tracePath();

  // Textura sutil de grafito para el Lápiz
  if (stroke.kind === 'pencil') {
    ctx.globalAlpha = 0.25;
    ctx.setLineDash([1.5, 2.5]);
    tracePath(0.6, 0.5);
    tracePath(-0.5, -0.4);
  }

  ctx.restore();
}

export const InkOverlayCanvas: React.FC<InkOverlayCanvasProps> = ({ targetRef }) => {
  const {
    drawTool,
    drawColor,
    drawEffect,
    drawSize,
    inkToShapeEnabled,
    inkClearCounter,
    setDrawTool,
  } = useDocumentStore();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 816, height: 1056 });
  const [strokes, setStrokes] = useState<InkStroke[]>([]);
  const [redoStack, setRedoStack] = useState<InkStroke[][]>([]);
  const [undoStack, setUndoStack] = useState<InkStroke[][]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [eraserPos, setEraserPos] = useState<Point | null>(null);

  const activeStrokeRef = useRef<InkStroke | null>(null);
  const lassoPointsRef = useRef<Point[]>([]);
  const draggingSelectionRef = useRef<{ lastPt: Point } | null>(null);
  const isErasingRef = useRef(false);
  const eraserSnapshotSavedRef = useRef(false);

  // Sincronizar tamaño del canvas con el contenedor del editor
  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;

    const updateSize = () => {
      const w = Math.max(el.scrollWidth, el.clientWidth, 100);
      const h = Math.max(el.scrollHeight, el.clientHeight, 100);
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [targetRef]);

  // Limpiar todo cuando se solicita desde "Borrar todo"
  useEffect(() => {
    if (inkClearCounter > 0) {
      setStrokes((prev) => {
        if (prev.length > 0) {
          setUndoStack((u) => [...u.slice(-24), prev]);
          setRedoStack([]);
        }
        return [];
      });
      setSelectedIds([]);
    }
  }, [inkClearCounter]);

  // Limpiar selección de lazo al salir de modo lazo
  useEffect(() => {
    if (drawTool !== 'lasso') {
      setSelectedIds([]);
      lassoPointsRef.current = [];
    }
    if (drawTool !== 'eraser') {
      setEraserPos(null);
    }
  }, [drawTool]);

  // Atajos de teclado en modo dibujo: Escape -> Seleccionar, Delete -> borrar selección, Ctrl+Z/Y -> deshacer/rehacer tinta
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (drawTool === 'select') return;
      if (e.key === 'Escape') {
        if (selectedIds.length > 0) {
          setSelectedIds([]);
        } else {
          setDrawTool('select');
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        setUndoStack((u) => [...u.slice(-24), strokes]);
        setRedoStack([]);
        setStrokes((prev) => prev.filter((s) => !selectedIds.includes(s.id)));
        setSelectedIds([]);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && undoStack.length > 0) {
        e.preventDefault();
        const prev = undoStack[undoStack.length - 1];
        setUndoStack((u) => u.slice(0, -1));
        setRedoStack((r) => [...r, strokes]);
        setStrokes(prev);
        setSelectedIds([]);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && redoStack.length > 0) {
        e.preventDefault();
        const next = redoStack[redoStack.length - 1];
        setRedoStack((r) => r.slice(0, -1));
        setUndoStack((u) => [...u, strokes]);
        setStrokes(next);
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawTool, selectedIds, strokes, undoStack, redoStack, setDrawTool]);

  const getSelectionBox = useCallback(
    (list: InkStroke[], ids: string[]) => {
      if (ids.length === 0) return null;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const s of list) {
        if (!ids.includes(s.id)) continue;
        const b = getStrokeBounds(s);
        if (b.minX < minX) minX = b.minX;
        if (b.minY < minY) minY = b.minY;
        if (b.maxX > maxX) maxX = b.maxX;
        if (b.maxY > maxY) maxY = b.maxY;
      }
      if (!isFinite(minX)) return null;
      return { x: minX - 8, y: minY - 8, w: maxX - minX + 16, h: maxY - minY + 16 };
    },
    []
  );

  // Renderizado completo del canvas (DPR-aware)
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(size.width * dpr);
    const targetH = Math.round(size.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);

    // 1. Trazos guardados
    for (const stroke of strokes) {
      drawSingleStroke(ctx, stroke, selectedIds.includes(stroke.id));
    }

    // 2. Trazo activo en curso
    if (activeStrokeRef.current) {
      drawSingleStroke(ctx, activeStrokeRef.current, false);
    }

    // 3. Recuadro de selección del Lazo
    const box = getSelectionBox(strokes, selectedIds);
    if (box) {
      ctx.save();
      ctx.strokeStyle = '#2F6BFF';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.fillStyle = 'rgba(47, 107, 255, 0.06)';
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeRect(box.x, box.y, box.w, box.h);
      ctx.restore();
    }

    // 4. Trazo del Lazo mientras se dibuja
    const lasso = lassoPointsRef.current;
    if (lasso.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#2F6BFF';
      ctx.fillStyle = 'rgba(47, 107, 255, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(lasso[0].x, lasso[0].y);
      for (let i = 1; i < lasso.length; i++) ctx.lineTo(lasso[i].x, lasso[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. Retícula circular del Borrador
    if (drawTool === 'eraser' && eraserPos) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(eraserPos.x, eraserPos.y, Math.max(10, drawSize * 2.5), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.12)';
      ctx.strokeStyle = '#E11D48';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }, [size, strokes, selectedIds, drawTool, eraserPos, drawSize, getSelectionBox]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const eraseAt = (pt: Point) => {
    const radius = Math.max(10, drawSize * 2.5);
    setStrokes((prev) => {
      const remaining = prev.filter((s) => !hitTestStroke(s, pt, radius));
      if (remaining.length !== prev.length) {
        if (!eraserSnapshotSavedRef.current) {
          eraserSnapshotSavedRef.current = true;
          setUndoStack((u) => [...u.slice(-24), prev]);
          setRedoStack([]);
        }
        return remaining;
      }
      return prev;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawTool === 'select' || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getLocalPoint(e);

    if (drawTool === 'eraser') {
      isErasingRef.current = true;
      eraserSnapshotSavedRef.current = false;
      setEraserPos(pt);
      eraseAt(pt);
      return;
    }

    if (drawTool === 'lasso') {
      const box = getSelectionBox(strokes, selectedIds);
      if (
        box &&
        pt.x >= box.x &&
        pt.x <= box.x + box.w &&
        pt.y >= box.y &&
        pt.y <= box.y + box.h
      ) {
        // Arrastrar los trazos seleccionados
        setUndoStack((u) => [...u.slice(-24), strokes]);
        setRedoStack([]);
        draggingSelectionRef.current = { lastPt: pt };
      } else {
        setSelectedIds([]);
        lassoPointsRef.current = [pt];
        renderCanvas();
      }
      return;
    }

    // Pluma, Lápiz o Resaltador
    activeStrokeRef.current = {
      id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: drawTool,
      color: drawColor,
      effect: drawEffect,
      size: drawSize,
      points: [pt],
    };
    renderCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawTool === 'select') return;
    const pt = getLocalPoint(e);

    if (drawTool === 'eraser') {
      setEraserPos(pt);
      if (isErasingRef.current) {
        eraseAt(pt);
      }
      return;
    }

    if (drawTool === 'lasso') {
      if (draggingSelectionRef.current) {
        const dx = pt.x - draggingSelectionRef.current.lastPt.x;
        const dy = pt.y - draggingSelectionRef.current.lastPt.y;
        draggingSelectionRef.current.lastPt = pt;
        setStrokes((prev) =>
          prev.map((s) => {
            if (!selectedIds.includes(s.id)) return s;
            return {
              ...s,
              points: s.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
              shape: s.shape
                ? { ...s.shape, x: s.shape.x + dx, y: s.shape.y + dy }
                : undefined,
            };
          })
        );
      } else if (lassoPointsRef.current.length > 0) {
        lassoPointsRef.current.push(pt);
        renderCanvas();
      }
      return;
    }

    if (activeStrokeRef.current) {
      const pts = activeStrokeRef.current.points;
      if (pts.length === 0 || dist(pts[pts.length - 1], pt) >= 1.5) {
        pts.push(pt);
        renderCanvas();
      }
    }
  };

  const handlePointerUp = () => {
    if (drawTool === 'eraser') {
      isErasingRef.current = false;
      eraserSnapshotSavedRef.current = false;
      return;
    }

    if (drawTool === 'lasso') {
      if (draggingSelectionRef.current) {
        draggingSelectionRef.current = null;
        return;
      }
      const poly = lassoPointsRef.current;
      if (poly.length >= 3) {
        const found = strokes
          .filter((s) => {
            const b = getStrokeBounds(s);
            const center = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
            return (
              pointInPolygon(center, poly) ||
              s.points.some((p) => pointInPolygon(p, poly))
            );
          })
          .map((s) => s.id);
        setSelectedIds(found);
      }
      lassoPointsRef.current = [];
      renderCanvas();
      return;
    }

    if (activeStrokeRef.current) {
      const finished = activeStrokeRef.current;
      activeStrokeRef.current = null;

      if (
        inkToShapeEnabled &&
        (finished.kind === 'pen' || finished.kind === 'pencil')
      ) {
        const recognized = recognizeShape(finished.points);
        if (recognized) {
          finished.shape = recognized;
        }
      }

      setUndoStack((u) => [...u.slice(-24), strokes]);
      setRedoStack([]);
      setStrokes((prev) => [...prev, finished]);
    }
  };

  const isInteractive = drawTool !== 'select';
  const selectionBox = getSelectionBox(strokes, selectedIds);

  const cursorClass =
    drawTool === 'select'
      ? 'pointer-events-none'
      : drawTool === 'eraser'
        ? 'pointer-events-auto cursor-none'
        : drawTool === 'lasso'
          ? 'pointer-events-auto cursor-crosshair'
          : 'pointer-events-auto cursor-crosshair';

  return (
    <>
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setEraserPos(null);
          if (isErasingRef.current) isErasingRef.current = false;
        }}
        style={{
          width: `${size.width}px`,
          height: `${size.height}px`,
        }}
        className={`absolute top-0 left-0 z-20 touch-none ${cursorClass}`}
      />

      {/* Barra flotante contextual cuando hay trazos seleccionados con el Lazo */}
      {isInteractive && drawTool === 'lasso' && selectionBox && (
        <div
          style={{
            left: `${Math.max(8, selectionBox.x)}px`,
            top: `${Math.max(8, selectionBox.y - 36)}px`,
          }}
          className="absolute z-30 flex items-center space-x-1 bg-[#070910] text-white px-2 py-1 rounded-lg shadow-xl border border-white/15 text-[11px] animate-dropdown"
        >
          <span className="text-slate-300 px-1">
            {selectedIds.length} {selectedIds.length === 1 ? 'trazo' : 'trazos'}
          </span>
          <button
            type="button"
            onClick={() => {
              setUndoStack((u) => [...u.slice(-24), strokes]);
              setRedoStack([]);
              setStrokes((prev) =>
                prev.map((s) =>
                  selectedIds.includes(s.id)
                    ? { ...s, color: drawColor, effect: drawEffect }
                    : s
                )
              );
            }}
            title="Aplicar color actual a la selección"
            className="flex items-center space-x-1 px-2 py-0.5 rounded hover:bg-white/10 text-[#22D3EE] cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Recolorear</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setUndoStack((u) => [...u.slice(-24), strokes]);
              setRedoStack([]);
              setStrokes((prev) => prev.filter((s) => !selectedIds.includes(s.id)));
              setSelectedIds([]);
            }}
            title="Eliminar trazos seleccionados"
            className="flex items-center space-x-1 px-2 py-0.5 rounded hover:bg-rose-500/20 text-rose-400 cursor-pointer"
          >
            <Trash className="w-3.5 h-3.5" />
            <span>Eliminar</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            title="Deseleccionar"
            className="p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
