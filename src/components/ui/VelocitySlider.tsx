import React, { useState, useRef } from 'react';
import {
  motion,
  useMotionValue,
  useVelocity,
  useTransform,
  useSpring,
  AnimatePresence,
} from 'motion/react';
import { soundEffects } from '../../services/audio';

interface VelocitySliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  formatValue?: (value: number) => string;
  label?: string;
  widthClass?: string;
  className?: string;
}

/**
 * 09. Velocity Tilt:
 * Slider with a floating value tooltip bubble above the thumb that dynamically tilts/rotates
 * proportionally to horizontal drag velocity and springs upright when movement stops.
 */
export const VelocitySlider: React.FC<VelocitySliderProps> = ({
  value,
  min,
  max,
  step = 1,
  onChange,
  formatValue = (v) => String(v),
  label,
  widthClass = 'w-28',
  className = '',
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const ratio = Math.max(0, Math.min(1, (value - min) / Math.max(1e-6, max - min)));

  // Motion value tracking normalized X (0..1000) to drive velocity-proportional tilt
  const thumbX = useMotionValue(ratio * 1000);
  const rawVelocity = useVelocity(thumbX);
  const smoothVelocity = useSpring(rawVelocity, { stiffness: 320, damping: 28, mass: 0.4 });
  const tiltDeg = useTransform(smoothVelocity, [-1800, 0, 1800], [-22, 0, 22]);
  const bubbleScale = useSpring(isDragging ? 1 : 0.85, { stiffness: 450, damping: 28 });

  React.useEffect(() => {
    thumbX.set(ratio * 1000);
  }, [ratio, thumbX]);

  const updateFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const norm = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const rawVal = min + norm * (max - min);
    const stepped = Math.round(rawVal / step) * step;
    const clamped = Math.max(min, Math.min(max, Number(stepped.toFixed(4))));
    if (clamped !== value) {
      soundEffects.playSliderTick(norm);
      onChange(clamped);
    }
  };

  return (
    <div
      className={`relative inline-flex items-center select-none touch-none ${widthClass} ${className}`}
      aria-label={label}
    >
      <div
        ref={trackRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          setIsDragging(true);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!isDragging) return;
          e.stopPropagation();
          updateFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          if (!isDragging) return;
          setIsDragging(false);
          try {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          } catch {
            // ignore
          }
        }}
        onPointerCancel={() => setIsDragging(false)}
        className="relative w-full h-6 flex items-center cursor-pointer group"
      >
        {/* Track */}
        <div className="w-full h-1.5 rounded-full bg-neutral-200 overflow-hidden">
          <div
            style={{ width: `${ratio * 100}%` }}
            className="h-full bg-neutral-900 rounded-full"
          />
        </div>

        {/* Thumb */}
        <div
          style={{ left: `${ratio * 100}%` }}
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          {/* Floating Tooltip Bubble with Velocity Tilt */}
          <AnimatePresence>
            {isDragging && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.7 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.7 }}
                transition={{ duration: 0.14 }}
                style={{
                  rotate: tiltDeg,
                  scale: bubbleScale,
                  transformOrigin: '50% 100%',
                }}
                className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-neutral-900 text-white text-[10px] font-mono font-semibold whitespace-nowrap shadow-md tabular-nums z-50"
              >
                {formatValue(value)}
                <span className="absolute left-1/2 -bottom-1 -translate-x-1/2 w-2 h-2 bg-neutral-900 rotate-45" />
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            animate={{ scale: isDragging ? 1.18 : 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            className="w-3.5 h-3.5 rounded-full bg-white border-2 border-neutral-900 shadow-sm group-hover:scale-110 transition-transform"
          />
        </div>
      </div>
    </div>
  );
};
