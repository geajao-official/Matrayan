import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

interface ShimmerRevealCardProps {
  children: React.ReactNode;
  delayMs?: number;
  durationMs?: number;
  className?: string;
}

/**
 * 05. Skeleton Handoff:
 * Uses a directional moving highlight shimmer wave whose mask progressively reveals
 * the live card underneath instead of snapping abruptly from skeleton to content.
 */
export const ShimmerRevealCard: React.FC<ShimmerRevealCardProps> = ({
  children,
  delayMs = 0,
  durationMs = 680,
  className = '',
}) => {
  const [revealProgress, setRevealProgress] = useState(0); // 0 -> 140
  const [done, setDone] = useState(false);

  useEffect(() => {
    let rafId = 0;
    let startTime = 0;
    const timeoutId = window.setTimeout(() => {
      const tick = (now: number) => {
        if (!startTime) startTime = now;
        const t = Math.min(1, (now - startTime) / durationMs);
        // Smooth cubic-out sweep
        const eased = 1 - Math.pow(1 - t, 2.4);
        setRevealProgress(eased * 135);
        if (t < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          setDone(true);
        }
      };
      rafId = requestAnimationFrame(tick);
    }, delayMs);

    return () => {
      window.clearTimeout(timeoutId);
      cancelAnimationFrame(rafId);
    };
  }, [delayMs, durationMs]);

  const maskGradient = done
    ? 'none'
    : `linear-gradient(110deg, #000 ${Math.max(0, revealProgress - 28)}%, rgba(0,0,0,0.45) ${Math.max(
        0,
        revealProgress - 6
      )}%, transparent ${Math.min(100, revealProgress + 8)}%)`;

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Subtle minimal skeleton underneath during reveal */}
      {!done && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-neutral-100 border border-neutral-200 rounded-xl p-4 flex flex-col justify-between pointer-events-none"
        >
          <div className="space-y-2.5">
            <div className="w-8 h-8 rounded-lg bg-neutral-200/80" />
            <div className="h-3 w-2/3 rounded bg-neutral-200/80" />
            <div className="h-2.5 w-1/2 rounded bg-neutral-200/60" />
          </div>
          <div className="h-2.5 w-1/3 rounded bg-neutral-200/60" />
        </div>
      )}

      {/* Live content progressively revealed by moving directional mask */}
      <motion.div
        style={
          done
            ? undefined
            : {
                WebkitMaskImage: maskGradient,
                maskImage: maskGradient,
              }
        }
        className="relative w-full h-full"
      >
        {children}
      </motion.div>

      {/* Directional specular wave ridge riding the reveal edge */}
      {!done && (
        <div
          aria-hidden="true"
          style={{
            transform: `translateX(${revealProgress - 24}%) skewX(-18deg)`,
          }}
          className="pointer-events-none absolute inset-y-0 -left-1/4 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
        />
      )}
    </div>
  );
};
