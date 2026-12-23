import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Trash2, Check } from 'lucide-react';
import { motion } from 'motion/react';
import { soundEffects } from '../../services/audio';

interface HoldToDeleteButtonProps {
  onConfirm: () => void | Promise<void>;
  label?: string;
  holdingLabel?: string;
  confirmedLabel?: string;
  holdDurationMs?: number;
  disabled?: boolean;
  className?: string;
}

export const HoldToDeleteButton: React.FC<HoldToDeleteButtonProps> = ({
  onConfirm,
  label = 'Hold to delete',
  holdingLabel = 'Keep holding…',
  confirmedLabel = 'Deleted',
  holdDurationMs = 1400,
  disabled = false,
  className = '',
}) => {
  const [progress, setProgress] = useState(0); // 0 to 100
  const [phase, setPhase] = useState<'idle' | 'holding' | 'draining' | 'done'>('idle');

  const rafRef = useRef<number | null>(null);
  const progressRef = useRef(0);
  const lastTimeRef = useRef<number | null>(null);
  const doneTimeoutRef = useRef<number | null>(null);
  const isHoldingRef = useRef(false);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTimeRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      stopAnimation();
      if (doneTimeoutRef.current !== null) {
        window.clearTimeout(doneTimeoutRef.current);
      }
    };
  }, [stopAnimation]);

  const startHold = useCallback(() => {
    if (disabled || phase === 'done' || isHoldingRef.current) return;
    isHoldingRef.current = true;
    stopAnimation();
    setPhase('holding');

    const step = (timestamp: number) => {
      if (!isHoldingRef.current) return;
      if (lastTimeRef.current === null) {
        lastTimeRef.current = timestamp;
      }
      const dt = timestamp - lastTimeRef.current;
      lastTimeRef.current = timestamp;

      const next = Math.min(100, progressRef.current + (dt / holdDurationMs) * 100);
      const prevBucket = Math.floor(progressRef.current / 18);
      const nextBucket = Math.floor(next / 18);
      if (nextBucket > prevBucket && next < 100) {
        soundEffects.playHoldPulse(next / 100);
      }
      progressRef.current = next;
      setProgress(next);

      if (next >= 100) {
        isHoldingRef.current = false;
        stopAnimation();
        setPhase('done');
        soundEffects.playDeleteConfirm();
        (async () => {
          try {
            await onConfirm();
          } catch (err) {
            console.warn('HoldToDelete action failed:', err);
          } finally {
            doneTimeoutRef.current = window.setTimeout(() => {
              progressRef.current = 0;
              setProgress(0);
              setPhase('idle');
            }, 1600);
          }
        })();
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [disabled, phase, stopAnimation, holdDurationMs, onConfirm]);

  const cancelHold = useCallback(() => {
    if (!isHoldingRef.current) return;
    isHoldingRef.current = false;
    stopAnimation();

    if (progressRef.current <= 0) {
      setPhase('idle');
      return;
    }

    setPhase('draining');
    const startVal = progressRef.current;
    // Drain smoothly back to 0%, faster when closer to 0
    const drainDuration = Math.max(220, (startVal / 100) * 520);
    let drainStart: number | null = null;

    const drainStep = (timestamp: number) => {
      if (isHoldingRef.current) return;
      if (drainStart === null) drainStart = timestamp;
      const elapsed = timestamp - drainStart;
      const t = Math.min(1, elapsed / drainDuration);
      // Smooth cubic ease-out drain
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.max(0, startVal * (1 - eased));
      progressRef.current = next;
      setProgress(next);

      if (t >= 1) {
        progressRef.current = 0;
        setProgress(0);
        setPhase('idle');
        stopAnimation();
        return;
      }

      rafRef.current = requestAnimationFrame(drainStep);
    };

    rafRef.current = requestAnimationFrame(drainStep);
  }, [stopAnimation]);

  const displayLabel =
    phase === 'done'
      ? confirmedLabel
      : phase === 'holding'
      ? holdingLabel
      : label;

  const isConfirmed = phase === 'done';

  return (
    <motion.button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          cancelHold();
        }
      }}
      onBlur={cancelHold}
      animate={{
        scale: phase === 'holding' ? 0.98 : isConfirmed ? [1, 1.03, 1] : 1,
      }}
      transition={{ duration: 0.18 }}
      className={`relative overflow-hidden inline-flex items-center justify-center px-4 py-2 rounded-md border text-xs font-medium select-none touch-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 ${
        isConfirmed
          ? 'border-red-600 bg-red-600 text-white'
          : 'border-red-200 bg-white text-red-700 hover:bg-red-50'
      } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'} ${className}`}
      aria-label={label}
    >
      {/* Left-to-right progress fill */}
      <span
        aria-hidden="true"
        style={{ width: `${progress}%` }}
        className="absolute inset-y-0 left-0 bg-red-600 pointer-events-none"
      />

      {/* Base text layer */}
      <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
        {isConfirmed ? (
          <Check className="w-3.5 h-3.5" />
        ) : (
          <Trash2 className="w-3.5 h-3.5" />
        )}
        <span>{displayLabel}</span>
      </span>

      {/* Inverted white text layer clipped precisely to the advancing fill */}
      {!isConfirmed && (
        <span
          aria-hidden="true"
          style={{
            clipPath: `inset(0 ${Math.max(0, 100 - progress)}% 0 0)`,
          }}
          className="absolute inset-0 z-20 inline-flex items-center justify-center gap-1.5 text-white whitespace-nowrap pointer-events-none"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{displayLabel}</span>
        </span>
      )}
    </motion.button>
  );
};
