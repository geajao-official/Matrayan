import React, { useState, useRef, useEffect } from 'react';
import { RotateCw, X, Move } from 'lucide-react';

interface ScreenRulerProps {
  onClose: () => void;
}

export const ScreenRuler: React.FC<ScreenRulerProps> = ({ onClose }) => {
  const [pos, setPos] = useState({ x: 120, y: 220 });
  const [rotation, setRotation] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: PointerEvent) => {
      setPos({
        x: Math.max(-300, Math.min(window.innerWidth - 60, e.clientX - dragStart.current.x)),
        y: Math.max(0, Math.min(window.innerHeight - 40, e.clientY - dragStart.current.y)),
      });
    };

    const handleUp = () => setIsDragging(false);

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [isDragging]);

  return (
    <div
      style={{
        position: 'fixed',
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        transform: `rotate(${rotation}deg)`,
        transformOrigin: 'top left',
      }}
      className="z-40 w-[600px] h-20 bg-white/95 border border-neutral-400 rounded-md shadow-md select-none flex flex-col justify-between p-1.5 text-neutral-900"
    >
      <div className="flex justify-between items-center border-b border-neutral-200 pb-1">
        <div
          onPointerDown={(e) => {
            e.preventDefault();
            dragStart.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
            setIsDragging(true);
          }}
          className="flex items-center gap-1.5 cursor-move touch-none pr-2"
          title="Drag ruler"
        >
          <Move className="w-3.5 h-3.5 text-neutral-600" />
          <span className="text-[10px] font-medium font-mono text-neutral-700">
            30 cm Ruler
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setRotation((r) => (r + 15) % 360)}
            className="p-1 rounded hover:bg-neutral-100 text-neutral-700"
            title="Rotate +15 degrees"
          >
            <RotateCw className="w-3 h-3" />
          </button>
          <span className="text-[10px] font-mono text-neutral-600 tabular-nums">{rotation}°</span>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-neutral-100 text-neutral-700"
            title="Close Ruler"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="relative w-full h-8 flex items-end">
        {Array.from({ length: 31 }).map((_, cm) => (
          <div
            key={cm}
            style={{ left: `${(cm / 30) * 100}%` }}
            className="absolute bottom-0 flex flex-col items-center -translate-x-1/2"
          >
            <span className="text-[9px] font-mono text-neutral-700 mb-0.5 tabular-nums">
              {cm}
            </span>
            <div className="w-px h-4 bg-neutral-900" />
          </div>
        ))}
        {Array.from({ length: 30 }).map((_, cm) => (
          <div
            key={`half-${cm}`}
            style={{ left: `${((cm + 0.5) / 30) * 100}%` }}
            className="absolute bottom-0 w-px h-2.5 bg-neutral-400"
          />
        ))}
      </div>
    </div>
  );
};
