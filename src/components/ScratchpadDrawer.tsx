'use client';

import { useEffect, useRef, useState } from 'react';
import { Eraser, Trash2, X } from 'lucide-react';
import { Lang } from '@/lib/types';

interface ScratchpadDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  promptHint?: string;
}

const COLORS = ['#1E293B', '#4F46E5', '#E11D48', '#059669'];

export function ScratchpadDrawer({ open, onClose, lang, promptHint }: ScratchpadDrawerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const [color, setColor] = useState('#4F46E5');
  const [eraser, setEraser] = useState(false);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
  }, [open]);

  if (!open) return null;

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastRef.current = getPos(e);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.globalCompositeOperation = eraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
    ctx.lineWidth = eraser ? 24 : 4;
    ctx.moveTo(lastRef.current.x, lastRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastRef.current = pos;
  };

  const handleUp = () => {
    drawingRef.current = false;
    lastRef.current = null;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-t-[28px] bg-white p-4 pb-safe shadow-2xl animate-pop-in">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-black text-slate-900">
              {lang === 'ar' ? '✍️ مسودة الحل باليد' : '✍️ Hand Scratchpad'}
            </h3>
            {promptHint && (
              <p dir="ltr" className="text-xs font-bold text-slate-500 mt-0.5 truncate max-w-[230px]">
                {promptHint}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  setEraser(false);
                }}
                className={`h-7 w-7 rounded-full border-2 transition ${
                  !eraser && color === c ? 'scale-110 border-slate-900' : 'border-white shadow'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <button
              type="button"
              onClick={() => setEraser(!eraser)}
              className={`flex h-8 w-8 items-center justify-center rounded-xl border ${
                eraser ? 'bg-brand-100 border-brand-300 text-brand-700' : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
              title={lang === 'ar' ? 'ممحاة' : 'Eraser'}
            >
              <Eraser className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={clearCanvas}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-coral-600"
              title={lang === 'ar' ? 'مسح الكل' : 'Clear'}
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              title={lang === 'ar' ? 'إغلاق' : 'Close'}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          className="mt-3 h-64 w-full rounded-2xl border-2 border-dashed border-brand-200 bg-dots bg-slate-50/40"
          style={{ touchAction: 'none' }}
        />
      </div>
    </div>
  );
}
