import React, { useState, useRef, useEffect } from 'react';
import { X, Move, ZoomIn, ZoomOut } from 'lucide-react';

interface SpotlightOverlayProps {
  onClose: () => void;
}

export const SpotlightOverlay: React.FC<SpotlightOverlayProps> = ({ onClose }) => {
  const [pos, setPos] = useState({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const [radius, setRadius] = useState(150);
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: PointerEvent) => {
      setPos({
        x: Math.max(0, Math.min(window.innerWidth, e.clientX - dragStart.current.x)),
        y: Math.max(0, Math.min(window.innerHeight, e.clientY - dragStart.current.y)),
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
      className="fixed inset-0 z-50 pointer-events-auto"
      style={{
        background: `radial-gradient(circle ${radius}px at ${pos.x}px ${pos.y}px, transparent 96%, rgba(0, 0, 0, 0.8) 100%)`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: `${pos.x - radius}px`,
          top: `${pos.y - radius}px`,
          width: `${radius * 2}px`,
          height: `${radius * 2}px`,
        }}
        className="rounded-full border border-white/80 pointer-events-none"
      >
        <div className="absolute -top-11 left-1/2 -translate-x-1/2 flex items-center gap-0.5 bg-white border border-neutral-200 rounded-md px-1.5 py-1 shadow-md pointer-events-auto">
          <div
            onPointerDown={(e) => {
              e.preventDefault();
              dragStart.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
              setIsDragging(true);
            }}
            className="cursor-move p-1 rounded hover:bg-neutral-100 text-neutral-700 touch-none"
            title="Drag to Move Spotlight"
          >
            <Move className="w-3.5 h-3.5" />
          </div>
          <button
            onClick={() => setRadius((r) => Math.min(300, r + 25))}
            className="p-1 rounded hover:bg-neutral-100 text-neutral-700"
            title="Enlarge Spotlight"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setRadius((r) => Math.max(80, r - 25))}
            className="p-1 rounded hover:bg-neutral-100 text-neutral-700"
            title="Shrink Spotlight"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-neutral-100 text-neutral-700"
            title="Close Spotlight"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
