"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Circle, Pencil, RotateCcw, Square, Type, Undo2, X } from "lucide-react";
import {
  ANNOTATION_COLORS,
  ANNOTATION_TEXT_MAX,
  ANNOTATION_TOOLS,
  DEFAULT_ANNOTATION_COLOR,
  addShape,
  arrowHead,
  cleanAnnotationText,
  isMeaningful,
  normalizeBox,
  strokeWidthFor,
  textSizeFor,
  toImagePoint,
  undoShape,
  type AnnotationTool,
  type Point,
  type Shape,
} from "@/shared/photos/annotation";

const TOOL_ICONS: Record<AnnotationTool, React.ReactNode> = {
  pen: <Pencil className="w-4 h-4" />,
  arrow: <ArrowUpRight className="w-4 h-4" />,
  rect: <Square className="w-4 h-4" />,
  ellipse: <Circle className="w-4 h-4" />,
  text: <Type className="w-4 h-4" />,
};

function drawShape(ctx: CanvasRenderingContext2D, shape: Shape) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (shape.kind === "text") {
    ctx.font = `700 ${shape.size}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = "top";
    ctx.lineWidth = Math.max(3, shape.size / 6);
    ctx.strokeStyle = shape.color === "#ffffff" ? "#0f172a" : "#ffffff"; // outline keeps it readable on any photo
    ctx.strokeText(shape.text, shape.at.x, shape.at.y);
    ctx.fillStyle = shape.color;
    ctx.fillText(shape.text, shape.at.x, shape.at.y);
    ctx.restore();
    return;
  }
  ctx.strokeStyle = shape.color;
  ctx.lineWidth = shape.width;
  ctx.beginPath();
  if (shape.kind === "pen") {
    shape.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  } else if (shape.kind === "arrow") {
    const [a, b] = arrowHead(shape.from, shape.to, shape.width * 5);
    ctx.moveTo(shape.from.x, shape.from.y);
    ctx.lineTo(shape.to.x, shape.to.y);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(shape.to.x, shape.to.y);
    ctx.lineTo(b.x, b.y);
  } else {
    const box = normalizeBox(shape.from, shape.to);
    if (shape.kind === "rect") ctx.rect(box.x, box.y, box.width, box.height);
    else ctx.ellipse(box.x + box.width / 2, box.y + box.height / 2, box.width / 2, box.height / 2, 0, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Full-screen editor to mark a photo (pen, arrow, rectangle, circle, text). Drawing happens on a canvas
 * with the photo's own pixel size; confirming exports that canvas as JPEG, so the marks are part of the image.
 */
export function PhotoAnnotator({
  src,
  quality = 0.82,
  onSave,
  onCancel,
}: {
  src: string;
  quality?: number;
  onSave: (dataUrl: string) => void;
  onCancel: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tool, setTool] = useState<AnnotationTool>("arrow");
  const [color, setColor] = useState<string>(DEFAULT_ANNOTATION_COLOR);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [textAt, setTextAt] = useState<Point | null>(null);
  const [text, setText] = useState("");
  const drawing = useRef(false);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !image || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const s of shapes) drawShape(ctx, s);
    if (draft) drawShape(ctx, draft);
  }, [shapes, draft]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      if (canvasRef.current) {
        canvasRef.current.width = image.naturalWidth;
        canvasRef.current.height = image.naturalHeight;
      }
      setReady(true);
    };
    image.onerror = () => setFailed(true);
    image.src = src;
  }, [src]);

  useEffect(() => {
    if (ready) redraw();
  }, [ready, redraw]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const pointOf = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    return toImagePoint(e.clientX, e.clientY, canvas.getBoundingClientRect(), canvas.width, canvas.height);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!ready) return;
    const canvas = canvasRef.current!;
    const point = pointOf(e);
    if (tool === "text") {
      setTextAt(point);
      setText("");
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    drawing.current = true;
    const width = strokeWidthFor(canvas.width, canvas.height);
    setDraft(tool === "pen" ? { kind: "pen", color, width, points: [point] } : { kind: tool, color, width, from: point, to: point });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const point = pointOf(e);
    setDraft((d) => (!d ? d : d.kind === "pen" ? { ...d, points: [...d.points, point] } : d.kind === "text" ? d : { ...d, to: point }));
  };

  const onPointerUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = canvasRef.current!;
    if (draft && isMeaningful(draft, strokeWidthFor(canvas.width, canvas.height) * 2)) setShapes((l) => addShape(l, draft));
    setDraft(null);
  };

  const confirmText = () => {
    const canvas = canvasRef.current;
    const clean = cleanAnnotationText(text);
    if (canvas && textAt && clean) {
      setShapes((l) => addShape(l, { kind: "text", color, size: textSizeFor(canvas.width, canvas.height), at: textAt, text: clean }));
    }
    setTextAt(null);
    setText("");
  };

  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!shapes.length) return onCancel(); // nothing drawn: keep the original photo untouched
    onSave(canvas.toDataURL("image/jpeg", quality));
  };

  const btn = "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-semibold border transition";

  return (
    <div role="dialog" aria-modal="true" aria-label="Editar foto" className="fixed inset-0 z-[100] bg-slate-950/95 flex flex-col">
      <div className="flex flex-wrap items-center gap-2 p-3 border-b border-white/10">
        <div role="radiogroup" aria-label="Ferramenta" className="flex gap-1.5">
          {(Object.keys(ANNOTATION_TOOLS) as AnnotationTool[]).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tool === t}
              title={ANNOTATION_TOOLS[t]}
              aria-label={ANNOTATION_TOOLS[t]}
              onClick={() => {
                setTool(t);
                setTextAt(null);
              }}
              className={`${btn} ${tool === t ? "bg-white text-slate-900 border-white" : "bg-white/5 text-white border-white/15 hover:bg-white/10"}`}
            >
              {TOOL_ICONS[t]}
              <span className="hidden sm:inline">{ANNOTATION_TOOLS[t]}</span>
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Cor" className="flex gap-1.5 items-center">
          {ANNOTATION_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={color === c.value}
              aria-label={c.label}
              title={c.label}
              onClick={() => setColor(c.value)}
              style={{ backgroundColor: c.value }}
              className={`w-7 h-7 rounded-full border-2 ${color === c.value ? "border-white ring-2 ring-white/60" : "border-white/30"}`}
            />
          ))}
        </div>
        <div className="flex gap-1.5 sm:ml-auto">
          <button type="button" onClick={() => setShapes(undoShape)} disabled={!shapes.length} className={`${btn} bg-white/5 text-white border-white/15 disabled:opacity-40`}>
            <Undo2 className="w-4 h-4" />
            Desfazer
          </button>
          <button type="button" onClick={() => setShapes([])} disabled={!shapes.length} className={`${btn} bg-white/5 text-white border-white/15 disabled:opacity-40`}>
            <RotateCcw className="w-4 h-4" />
            Restaurar
          </button>
        </div>
      </div>

      {textAt && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            confirmText();
          }}
          className="flex gap-2 p-3 bg-slate-900 border-b border-white/10"
        >
          <input
            autoFocus
            value={text}
            maxLength={ANNOTATION_TEXT_MAX}
            onChange={(e) => setText(e.target.value)}
            placeholder="Digite o texto que aparece na foto"
            aria-label="Texto da anotação"
            className="flex-1 px-3 py-2 rounded-xl bg-white text-slate-900 text-[14px]"
          />
          <button type="submit" className={`${btn} bg-emerald-500 text-white border-emerald-500`}>Adicionar</button>
          <button type="button" onClick={() => setTextAt(null)} className={`${btn} bg-white/5 text-white border-white/15`}>Cancelar</button>
        </form>
      )}

      <div className="flex-1 min-h-0 flex items-center justify-center p-2">
        {failed ? (
          <p role="alert" className="text-white text-[14px]">Não foi possível abrir a foto para edição.</p>
        ) : (
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            aria-label="Foto em edição"
            className="max-w-full max-h-full object-contain rounded-lg bg-slate-800 cursor-crosshair"
            style={{ touchAction: "none" }}
          />
        )}
      </div>

      <div className="flex justify-end gap-2 p-3 border-t border-white/10">
        <button type="button" onClick={onCancel} className={`${btn} bg-white/5 text-white border-white/15`}>
          <X className="w-4 h-4" />
          Cancelar
        </button>
        <button type="button" onClick={save} disabled={!ready} className={`${btn} bg-emerald-500 text-white border-emerald-500 disabled:opacity-50`}>
          <Check className="w-4 h-4" />
          Salvar foto
        </button>
      </div>
    </div>
  );
}
