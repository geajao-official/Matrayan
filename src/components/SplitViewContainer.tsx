import React, { useState, useRef, useEffect } from 'react';
import { GripVertical, ChevronDown, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEffects } from '../services/audio';

interface SplitViewContainerProps {
  leftContent: React.ReactNode;
  rightContent: React.ReactNode;
  activeLeftType: 'nctb' | 'pdf' | 'pptx';
  onSelectLeftType: (type: 'nctb' | 'pdf' | 'pptx') => void;
  showControls: boolean;
  onToggleControls: () => void;
}

export const SplitViewContainer: React.FC<SplitViewContainerProps> = ({
  leftContent,
  rightContent,
  activeLeftType,
  onSelectLeftType,
  showControls,
  onToggleControls,
}) => {
  const [splitRatio, setSplitRatio] = useState(50);
  const [isResizing, setIsResizing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isResizing) return;

    const handleMove = (e: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const ratio = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(Math.max(25, Math.min(75, ratio)));
    };

    const handleUp = () => {
      setIsResizing(false);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [isResizing]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex flex-col overflow-hidden select-none bg-neutral-50 relative"
    >
      {/* Shield overlays iframes/canvases while dragging divider */}
      {isResizing && <div className="fixed inset-0 z-50 cursor-col-resize" />}

      {/* Non-overlapping top control strip above split panes */}
      <AnimatePresence initial={false} mode="wait">
        {!showControls ? (
          <motion.div
            key="split-strip-collapsed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="w-full h-6 bg-white border-b border-neutral-200 flex items-center justify-center shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                soundEffects.playToggle(true);
                onToggleControls();
              }}
              className="flex items-center gap-1 px-2.5 py-0.5 rounded hover:bg-neutral-100 text-neutral-600 hover:text-neutral-900 text-[10px] font-medium transition cursor-pointer"
              title="Show book and split controls"
            >
              <ChevronDown className="w-3 h-3" />
              <span>Controls</span>
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="split-strip-expanded"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 36, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full bg-white border-b border-neutral-200 px-3 flex items-center justify-between text-xs shrink-0 overflow-hidden"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-medium text-neutral-500 hidden sm:inline">Source</span>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'nctb', label: 'Books' },
                    { id: 'pdf', label: 'PDF' },
                    { id: 'pptx', label: 'Slides' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEffects.playTabGlide();
                      onSelectLeftType(tab.id);
                    }}
                    className={`px-2.5 py-0.5 rounded text-xs font-medium transition cursor-pointer ${
                      activeLeftType === tab.id
                        ? 'bg-neutral-900 text-white'
                        : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEffects.playToggle(false);
                onToggleControls();
              }}
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-neutral-100 hover:bg-neutral-900 text-neutral-700 hover:text-white text-[11px] font-medium transition cursor-pointer"
              title="Hide book and split controls"
            >
              <ChevronUp className="w-3 h-3" />
              <span>Hide</span>
            </button>

            <span className="font-medium text-neutral-700 hidden sm:inline">Whiteboard</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Split Panes Row */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Left Pane */}
        <div
          style={{ width: `${splitRatio}%` }}
          className="h-full flex flex-col border-r border-neutral-200 bg-white relative overflow-hidden shrink-0"
        >
          <div className="flex-1 min-h-0 overflow-hidden">{leftContent}</div>
        </div>

        {/* Divider */}
        <div
          onPointerDown={(e) => {
            e.preventDefault();
            setIsResizing(true);
          }}
          className="w-2 bg-neutral-100 hover:bg-neutral-300 cursor-col-resize flex items-center justify-center transition-colors border-x border-neutral-200 shrink-0 touch-none"
          title="Drag to resize"
        >
          <GripVertical className="w-3 h-3 text-neutral-400" />
        </div>

        {/* Right Pane */}
        <div
          style={{ width: `${100 - splitRatio}%` }}
          className="h-full flex flex-col relative overflow-hidden bg-neutral-950"
        >
          <div className="flex-1 min-h-0 overflow-hidden relative">{rightContent}</div>
        </div>
      </div>
    </div>
  );
};
