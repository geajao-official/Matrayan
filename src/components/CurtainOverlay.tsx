import React, { useState, useRef, useEffect } from 'react';
import { GripHorizontal, X } from 'lucide-react';

interface CurtainOverlayProps {
  onClose: () => void;
}

export const CurtainOverlay: React.FC<CurtainOverlayProps> = ({ onClose }) => {
  const [curtainHeight, setCurtainHeight] = useState(300);
  const [isDragging, setIsDragging] = useState(false);
  const startY = useRef(0);
  const initialH = useRef(0);

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: PointerEvent) => {
      const dy = e.clientY - startY.current;
      setCurtainHeight(Math.max(60, Math.min(window.innerHeight - 60, initialH.current + dy)));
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
      style={{ height: `${curtainHeight}px` }}
      className="fixed top-11 left-0 right-0 z-40 bg-neutral-900 border-b border-neutral-700 shadow-lg flex flex-col justify-between select-none"
    >
      <div className="px-4 py-3 flex items-center justify-between text-neutral-300">
        <span className="text-xs font-medium">Screen Curtain</span>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white transition"
          title="Close Curtain"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div
        onPointerDown={(e) => {
          e.preventDefault();
          startY.current = e.clientY;
          initialH.current = curtainHeight;
          setIsDragging(true);
        }}
        className="w-full py-2 bg-neutral-800 hover:bg-neutral-700 cursor-row-resize flex flex-col items-center justify-center text-neutral-300 transition touch-none"
      >
        <GripHorizontal className="w-5 h-5" />
        <span className="text-[10px] text-neutral-400">Drag to reveal</span>
      </div>
    </div>
  );
};
