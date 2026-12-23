import React, { useState, useRef, useEffect } from 'react';
import { Compass, X, Move, Circle, CornerDownRight } from 'lucide-react';
import { Point } from '../types';

interface CompassOverlayProps {
  onClose: () => void;
  onDrawPoints?: (points: Point[], closed: boolean) => void;
  inkColor?: string;
}

const PX_PER_CM = 20; // Matches ScreenRuler (600px = 30cm)

export const CompassOverlay: React.FC<CompassOverlayProps> = ({
  onClose,
  onDrawPoints,
  inkColor = '#171717',
}) => {
  const [center, setCenter] = useState({ x: 420, y: 340 });
  const [radius, setRadius] = useState(110); // 5.5 cm
  const [angleDeg, setAngleDeg] = useState(25);
  const [isDraggingPivot, setIsDraggingPivot] = useState(false);
  const [isDraggingArm, setIsDraggingArm] = useState(false);
  const [sweepPreview, setSweepPreview] = useState<number | null>(null);
  const dragOffset = useRef({ x: 0, y: 0 });
  const sweepRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isDraggingPivot && !isDraggingArm) return;

    const handleMove = (e: PointerEvent) => {
      if (isDraggingPivot) {
        setCenter({
          x: Math.max(60, Math.min(window.innerWidth - 60, e.clientX - dragOffset.current.x)),
          y: Math.max(80, Math.min(window.innerHeight - 60, e.clientY - dragOffset.current.y)),
        });
      } else if (isDraggingArm) {
        const dx = e.clientX - center.x;
        const dy = e.clientY - center.y;
        const nextRadius = Math.max(30, Math.min(280, Math.hypot(dx, dy)));
        const nextAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
        setRadius(nextRadius);
        setAngleDeg(nextAngle);
      }
    };

    const handleUp = () => {
      setIsDraggingPivot(false);
      setIsDraggingArm(false);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [isDraggingPivot, isDraggingArm, center.x, center.y]);

  useEffect(() => {
    return () => {
      if (sweepRafRef.current !== null) cancelAnimationFrame(sweepRafRef.current);
    };
  }, []);

  const rad = (angleDeg * Math.PI) / 180;
  const tipX = center.x + Math.cos(rad) * radius;
  const tipY = center.y + Math.sin(rad) * radius;

  // Hinge apex sits perpendicular/above center-tip midpoint like a physical compass
  const midX = (center.x + tipX) / 2;
  const midY = (center.y + tipY) / 2;
  const legLen = Math.max(radius * 0.95, 130);
  const halfChord = radius / 2;
  const apexHeight = Math.sqrt(Math.max(900, legLen * legLen - halfChord * halfChord));
  const nx = Math.sin(rad);
  const ny = -Math.cos(rad);
  const apexX = midX + nx * apexHeight;
  const apexY = midY + ny * apexHeight;

  const stampArcOnCanvas = (spanDeg: number) => {
    const startRad = rad;
    const targetRad = startRad + (spanDeg * Math.PI) / 180;

    // Animated visual sweep
    const t0 = performance.now();
    const dur = spanDeg >= 359 ? 520 : 340;
    const animate = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      setSweepPreview(p * spanDeg);
      if (p < 1) {
        sweepRafRef.current = requestAnimationFrame(animate);
      } else {
        setSweepPreview(null);
      }
    };
    if (sweepRafRef.current !== null) cancelAnimationFrame(sweepRafRef.current);
    sweepRafRef.current = requestAnimationFrame(animate);

    // Map overlay screen coordinates into the active whiteboard canvas coordinate space
    const canvasEl = document.querySelector<HTMLCanvasElement>('canvas[data-whiteboard-canvas="main"]');
    const rect = canvasEl?.getBoundingClientRect();
    const offsetX = rect ? rect.left : 0;
    const offsetY = rect ? rect.top : 0;

    if (onDrawPoints) {
      const steps = Math.max(24, Math.round(spanDeg / 5));
      const pts: Point[] = [];
      for (let i = 0; i <= steps; i++) {
        const a = startRad + ((targetRad - startRad) * i) / steps;
        pts.push({
          x: center.x + Math.cos(a) * radius - offsetX,
          y: center.y + Math.sin(a) * radius - offsetY,
          pressure: 0.5,
        });
      }
      onDrawPoints(pts, spanDeg >= 360);
    }
  };

  const radiusCm = (radius / PX_PER_CM).toFixed(1);

  return (
    <>
      {/* Full-viewport non-blocking SVG layer for crisp compass legs & preview circle */}
      <svg
        className="fixed inset-0 z-40 pointer-events-none"
        width="100%"
        height="100%"
        style={{ overflow: 'visible' }}
      >
        {/* Dashed guide circle showing exact radius */}
        <circle
          cx={center.x}
          cy={center.y}
          r={radius}
          fill="none"
          stroke={inkColor === '#ffffff' ? 'rgba(255,255,255,0.45)' : 'rgba(23,23,23,0.32)'}
          strokeWidth={1.25}
          strokeDasharray="6 5"
        />

        {/* Animated ink sweep preview */}
        {sweepPreview !== null && sweepPreview > 0 && (() => {
          const endA = rad + (sweepPreview * Math.PI) / 180;
          const x2 = center.x + Math.cos(endA) * radius;
          const y2 = center.y + Math.sin(endA) * radius;
          const largeArc = sweepPreview > 180 ? 1 : 0;
          if (sweepPreview >= 359.5) {
            return (
              <circle
                cx={center.x}
                cy={center.y}
                r={radius}
                fill="none"
                stroke="#2563eb"
                strokeWidth={2.5}
              />
            );
          }
          return (
            <path
              d={`M ${tipX} ${tipY} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`}
              fill="none"
              stroke="#2563eb"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          );
        })()}

        {/* Radius measurement line */}
        <line
          x1={center.x}
          y1={center.y}
          x2={tipX}
          y2={tipY}
          stroke="#2563eb"
          strokeWidth={1.25}
          strokeDasharray="4 3"
        />

        {/* Needle leg */}
        <line
          x1={apexX}
          y1={apexY}
          x2={center.x}
          y2={center.y}
          stroke="#171717"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <line
          x1={apexX}
          y1={apexY}
          x2={center.x}
          y2={center.y}
          stroke="#d4d4d8"
          strokeWidth={2}
          strokeLinecap="round"
        />

        {/* Pencil leg */}
        <line
          x1={apexX}
          y1={apexY}
          x2={tipX}
          y2={tipY}
          stroke="#171717"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <line
          x1={apexX}
          y1={apexY}
          x2={tipX}
          y2={tipY}
          stroke="#f59e0b"
          strokeWidth={2}
          strokeLinecap="round"
        />

        {/* Hinge crown */}
        <circle cx={apexX} cy={apexY} r={10} fill="#171717" stroke="#ffffff" strokeWidth={2} />
        <circle cx={apexX} cy={apexY} r={3.5} fill="#ffffff" />

        {/* Live radius pill on midpoint */}
        <g transform={`translate(${midX}, ${midY - 12})`}>
          <rect
            x={-26}
            y={-10}
            width={52}
            height={18}
            rx={4}
            fill="#171717"
            opacity={0.9}
          />
          <text
            x={0}
            y={3}
            textAnchor="middle"
            fontSize={10}
            fontFamily="monospace"
            fill="#ffffff"
          >
            r = {radiusCm}cm
          </text>
        </g>
      </svg>

      {/* Interactive Needle Pivot Handle */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          dragOffset.current = { x: e.clientX - center.x, y: e.clientY - center.y };
          setIsDraggingPivot(true);
        }}
        style={{ left: center.x - 16, top: center.y - 16 }}
        className="fixed z-50 w-8 h-8 rounded-full bg-neutral-900 border-2 border-white shadow-md flex items-center justify-center text-white cursor-move touch-none"
        title="Drag compass center (needle point)"
      >
        <Move className="w-3.5 h-3.5" />
      </button>

      {/* Interactive Pencil Tip / Radius Handle */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          setIsDraggingArm(true);
        }}
        style={{ left: tipX - 14, top: tipY - 14 }}
        className="fixed z-50 w-7 h-7 rounded-full bg-blue-600 hover:bg-blue-700 border-2 border-white shadow-md flex items-center justify-center text-white cursor-grab active:cursor-grabbing touch-none"
        title="Drag to resize radius & rotate"
      >
        <span className="w-2 h-2 rounded-full bg-white" />
      </button>

      {/* Compact Control Dock */}
      <div
        style={{
          left: Math.max(12, Math.min(window.innerWidth - 330, center.x - 155)),
          top: Math.max(58, Math.min(window.innerHeight - 64, center.y + radius + 24)),
        }}
        className="fixed z-50 bg-white/95 backdrop-blur border border-neutral-300 rounded-lg shadow-md px-2.5 py-1.5 flex items-center gap-2 text-neutral-900 select-none"
      >
        <Compass className="w-3.5 h-3.5 text-neutral-700 shrink-0" />
        <span className="text-[11px] font-mono tabular-nums font-medium shrink-0">
          r={radiusCm}cm
        </span>
        <input
          type="range"
          min={30}
          max={260}
          value={Math.round(radius)}
          onChange={(e) => setRadius(Number(e.target.value))}
          className="w-20 accent-neutral-900 cursor-pointer"
          aria-label="Compass radius"
        />
        <button
          type="button"
          onClick={() => stampArcOnCanvas(360)}
          className="px-2 py-1 rounded bg-neutral-900 hover:bg-neutral-800 text-white text-[10px] font-medium flex items-center gap-1 cursor-pointer"
          title="Draw full circle onto board"
        >
          <Circle className="w-3 h-3" />
          <span>Circle</span>
        </button>
        <button
          type="button"
          onClick={() => stampArcOnCanvas(180)}
          className="px-2 py-1 rounded border border-neutral-300 hover:bg-neutral-100 text-neutral-800 text-[10px] font-medium flex items-center gap-1 cursor-pointer"
          title="Draw 180° arc onto board"
        >
          <CornerDownRight className="w-3 h-3" />
          <span>Arc</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-neutral-100 text-neutral-600 hover:text-neutral-900 cursor-pointer"
          title="Close Compass"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </>
  );
};
