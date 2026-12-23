import React, { useState, useRef, useEffect } from 'react';
import { Move, RotateCw, X, PenLine } from 'lucide-react';
import { Point } from '../types';

interface ProtractorOverlayProps {
  onClose: () => void;
  onStampAngle?: (lines: Point[][]) => void;
}

const PROTRACTOR_R = 165;
const PRESET_ANGLES = [30, 45, 60, 90, 120, 135, 180];

function classifyAngle(deg: number): string {
  const rounded = Math.round(deg);
  if (rounded === 0 || rounded === 360) return 'Zero';
  if (rounded < 90) return 'Acute';
  if (rounded === 90) return 'Right';
  if (rounded < 180) return 'Obtuse';
  if (rounded === 180) return 'Straight';
  return 'Reflex';
}

export const ProtractorOverlay: React.FC<ProtractorOverlayProps> = ({
  onClose,
  onStampAngle,
}) => {
  const [center, setCenter] = useState({ x: 480, y: 400 });
  const [baseRotation, setBaseRotation] = useState(0); // deg
  const [arm1Deg, setArm1Deg] = useState(0); // relative to base
  const [arm2Deg, setArm2Deg] = useState(60); // relative to base
  const [dragMode, setDragMode] = useState<'move' | 'arm1' | 'arm2' | null>(null);
  const dragOffset = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!dragMode) return;

    const handleMove = (e: PointerEvent) => {
      if (dragMode === 'move') {
        setCenter({
          x: Math.max(80, Math.min(window.innerWidth - 80, e.clientX - dragOffset.current.x)),
          y: Math.max(120, Math.min(window.innerHeight - 60, e.clientY - dragOffset.current.y)),
        });
        return;
      }

      const dx = e.clientX - center.x;
      const dy = -(e.clientY - center.y); // standard math CCW upward
      let rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (rawDeg < 0) rawDeg += 360;
      let rel = (rawDeg + baseRotation) % 360;
      if (rel < 0) rel += 360;
      // Snap to nearest 1 degree
      rel = Math.round(rel);

      if (dragMode === 'arm1') setArm1Deg(rel);
      if (dragMode === 'arm2') setArm2Deg(rel);
    };

    const handleUp = () => setDragMode(null);

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragMode, center.x, center.y, baseRotation]);

  // Compute smallest angle between arm1 and arm2
  let diff = Math.abs(arm2Deg - arm1Deg) % 360;
  if (diff > 180) diff = 360 - diff;
  const angleLabel = Math.round(diff);

  // Convert math CCW relative angle (from right horizontal) into screen SVG coordinates
  const toScreen = (relDeg: number, r: number) => {
    const worldDeg = relDeg - baseRotation;
    const rad = (worldDeg * Math.PI) / 180;
    return {
      x: center.x + Math.cos(rad) * r,
      y: center.y - Math.sin(rad) * r,
    };
  };

  const a1End = toScreen(arm1Deg, PROTRACTOR_R + 28);
  const a2End = toScreen(arm2Deg, PROTRACTOR_R + 28);
  const arcR = 54;
  const arcP1 = toScreen(arm1Deg, arcR);
  const arcP2 = toScreen(arm2Deg, arcR);
  const deltaCCW = ((arm2Deg - arm1Deg) % 360 + 360) % 360;
  const sweepFlag = deltaCCW <= 180 ? 0 : 1; // SVG y-down flips CCW

  const stampToBoard = () => {
    if (!onStampAngle) return;
    const canvasEl = document.querySelector<HTMLCanvasElement>('canvas[data-whiteboard-canvas="main"]');
    const rect = canvasEl?.getBoundingClientRect();
    const ox = rect ? rect.left : 0;
    const oy = rect ? rect.top : 0;
    const origin = { x: center.x - ox, y: center.y - oy, pressure: 0.5 };
    const p1 = { x: a1End.x - ox, y: a1End.y - oy, pressure: 0.5 };
    const p2 = { x: a2End.x - ox, y: a2End.y - oy, pressure: 0.5 };

    const arcPts: Point[] = [];
    const steps = 20;
    const startA = arm1Deg;
    const stepDir = deltaCCW <= 180 ? deltaCCW : deltaCCW - 360;
    for (let i = 0; i <= steps; i++) {
      const sp = toScreen(startA + (stepDir * i) / steps, arcR);
      arcPts.push({ x: sp.x - ox, y: sp.y - oy, pressure: 0.45 });
    }
    onStampAngle([[origin, p1], [origin, p2], arcPts]);
  };

  // Precompute ticks for 0..180 deg semicircle
  const ticks: React.ReactNode[] = [];
  for (let d = 0; d <= 180; d++) {
    const isMajor = d % 10 === 0;
    const isMid = !isMajor && d % 5 === 0;
    const rOuter = PROTRACTOR_R;
    const rInner = isMajor ? PROTRACTOR_R - 14 : isMid ? PROTRACTOR_R - 9 : PROTRACTOR_R - 5;
    const rad = (d * Math.PI) / 180;
    const x1 = Math.cos(rad) * rOuter;
    const y1 = -Math.sin(rad) * rOuter;
    const x2 = Math.cos(rad) * rInner;
    const y2 = -Math.sin(rad) * rInner;
    ticks.push(
      <line
        key={d}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={isMajor ? '#171717' : '#737373'}
        strokeWidth={isMajor ? 1.3 : 0.75}
      />
    );
    if (isMajor) {
      const lr = PROTRACTOR_R - 26;
      const lx = Math.cos(rad) * lr;
      const ly = -Math.sin(rad) * lr;
      ticks.push(
        <text
          key={`lbl-${d}`}
          x={lx}
          y={ly + 3}
          textAnchor="middle"
          fontSize={8.5}
          fontFamily="monospace"
          fill="#171717"
          fontWeight="600"
        >
          {d}
        </text>
      );
    }
  }

  return (
    <>
      <svg
        className="fixed inset-0 z-40 pointer-events-none"
        width="100%"
        height="100%"
        style={{ overflow: 'visible' }}
      >
        {/* Translucent 180° Protractor body */}
        <g transform={`translate(${center.x}, ${center.y}) rotate(${baseRotation})`}>
          <path
            d={`M ${-PROTRACTOR_R} 0 A ${PROTRACTOR_R} ${PROTRACTOR_R} 0 0 1 ${PROTRACTOR_R} 0 Z`}
            fill="rgba(255,255,255,0.88)"
            stroke="#171717"
            strokeWidth={1.6}
          />
          <path
            d={`M ${-PROTRACTOR_R * 0.62} 0 A ${PROTRACTOR_R * 0.62} ${PROTRACTOR_R * 0.62} 0 0 1 ${PROTRACTOR_R * 0.62} 0`}
            fill="none"
            stroke="#a3a3a3"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          <line x1={-PROTRACTOR_R} y1={0} x2={PROTRACTOR_R} y2={0} stroke="#171717" strokeWidth={1.2} />
          <line x1={0} y1={0} x2={0} y2={-PROTRACTOR_R} stroke="#a3a3a3" strokeWidth={0.8} strokeDasharray="3 3" />
          {ticks}
        </g>

        {/* Measured angle shaded sector */}
        <path
          d={`M ${center.x} ${center.y} L ${arcP1.x} ${arcP1.y} A ${arcR} ${arcR} 0 0 ${sweepFlag} ${arcP2.x} ${arcP2.y} Z`}
          fill="rgba(37, 99, 235, 0.16)"
          stroke="#2563eb"
          strokeWidth={1.6}
        />

        {/* Ray 1 */}
        <line
          x1={center.x}
          y1={center.y}
          x2={a1End.x}
          y2={a1End.y}
          stroke="#171717"
          strokeWidth={2.2}
          strokeLinecap="round"
        />

        {/* Ray 2 */}
        <line
          x1={center.x}
          y1={center.y}
          x2={a2End.x}
          y2={a2End.y}
          stroke="#2563eb"
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      </svg>

      {/* Center Vertex Move Handle */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          dragOffset.current = { x: e.clientX - center.x, y: e.clientY - center.y };
          setDragMode('move');
        }}
        style={{ left: center.x - 14, top: center.y - 14 }}
        className="fixed z-50 w-7 h-7 rounded-full bg-neutral-900 border-2 border-white shadow flex items-center justify-center text-white cursor-move touch-none"
        title="Move protractor"
      >
        <Move className="w-3 h-3" />
      </button>

      {/* Arm 1 Handle */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          setDragMode('arm1');
        }}
        style={{ left: a1End.x - 12, top: a1End.y - 12 }}
        className="fixed z-50 w-6 h-6 rounded-full bg-neutral-900 border-2 border-white shadow cursor-grab active:cursor-grabbing touch-none flex items-center justify-center"
        title="Drag ray 1"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-white" />
      </button>

      {/* Arm 2 Handle */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          setDragMode('arm2');
        }}
        style={{ left: a2End.x - 12, top: a2End.y - 12 }}
        className="fixed z-50 w-6 h-6 rounded-full bg-blue-600 border-2 border-white shadow cursor-grab active:cursor-grabbing touch-none flex items-center justify-center"
        title="Drag ray 2"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-white" />
      </button>

      {/* Live Angle Control Strip */}
      <div
        style={{
          left: Math.max(12, Math.min(window.innerWidth - 420, center.x - 200)),
          top: Math.max(58, Math.min(window.innerHeight - 64, center.y + 22)),
        }}
        className="fixed z-50 bg-white/95 backdrop-blur border border-neutral-300 rounded-lg shadow-md px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 text-neutral-900 select-none"
      >
        <span className="text-sm font-mono font-bold tabular-nums text-blue-700 min-w-[42px]">
          {angleLabel}°
        </span>
        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-neutral-700">
          {classifyAngle(diff)}
        </span>
        <div className="flex items-center gap-0.5 pl-1 border-l border-neutral-200">
          {PRESET_ANGLES.map((ang) => (
            <button
              key={ang}
              type="button"
              onClick={() => {
                setArm1Deg(0);
                setArm2Deg(ang);
              }}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums cursor-pointer transition ${
                angleLabel === ang
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {ang}°
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setBaseRotation((r) => (r + 15) % 360)}
          className="p-1 rounded hover:bg-neutral-100 text-neutral-700 cursor-pointer"
          title="Rotate base +15°"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>
        {onStampAngle && (
          <button
            type="button"
            onClick={stampToBoard}
            className="px-2 py-1 rounded bg-neutral-900 hover:bg-neutral-800 text-white text-[10px] font-medium flex items-center gap-1 cursor-pointer"
            title="Draw angle onto board"
          >
            <PenLine className="w-3 h-3" />
            <span>Draw</span>
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-neutral-100 text-neutral-600 hover:text-neutral-900 cursor-pointer"
          title="Close Protractor"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </>
  );
};
