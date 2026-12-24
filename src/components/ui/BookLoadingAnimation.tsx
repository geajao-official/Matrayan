import React from 'react';
import { motion } from 'motion/react';

export interface BookLoadingAnimationProps {
  title?: string | null;
  statusLabel?: string;
  loadedBytes?: number;
  totalBytes?: number;
  compact?: boolean;
}

function formatMB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toFixed(1)} MB`;
}

const FLIPPING_PAGES = [0, 1, 2];

export const BookLoadingAnimation: React.FC<BookLoadingAnimationProps> = ({
  title,
  statusLabel = 'Opening book…',
  loadedBytes = 0,
  totalBytes = 0,
  compact = false,
}) => {
  const hasProgress = totalBytes > 0 && loadedBytes >= 0;
  const percent = hasProgress
    ? Math.min(100, Math.max(0, Math.round((loadedBytes / totalBytes) * 100)))
    : null;

  return (
    <div
      className={`flex flex-col items-center justify-center text-center select-none ${
        compact ? 'py-6 px-5' : 'py-10 px-6'
      }`}
      role="status"
      aria-live="polite"
      aria-label={title ? `Loading ${title}` : statusLabel}
    >
      {/* 3D Flipping Open Book */}
      <div
        className={`relative flex items-center justify-center ${
          compact ? 'w-32 h-22 mb-4' : 'w-44 h-28 mb-6'
        }`}
        style={{ perspective: '900px' }}
      >
        {/* Ground shadow */}
        <motion.div
          animate={{ scaleX: [0.96, 1.03, 0.96], opacity: [0.22, 0.32, 0.22] }}
          transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-2.5 inset-x-4 h-3 rounded-full bg-neutral-900 blur-md pointer-events-none"
        />

        {/* Hardcover base */}
        <motion.div
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          className="relative w-full h-full flex rounded-md bg-neutral-900 p-1.5 shadow-lg"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Left static page stack */}
          <div className="relative flex-1 h-full bg-white rounded-l-sm border-r border-neutral-200 overflow-hidden shadow-inner">
            <div className="absolute inset-0 bg-gradient-to-l from-neutral-200/70 via-transparent to-transparent pointer-events-none" />
            <div className="p-2.5 space-y-1.5">
              <div className="h-1.5 w-3/4 rounded-full bg-neutral-200" />
              <div className="h-1 w-full rounded-full bg-neutral-100" />
              <div className="h-1 w-11/12 rounded-full bg-neutral-100" />
              <div className="h-1 w-4/5 rounded-full bg-neutral-100" />
              {!compact && (
                <>
                  <div className="h-5 w-full rounded bg-neutral-100/90 mt-2" />
                  <div className="h-1 w-5/6 rounded-full bg-neutral-100" />
                </>
              )}
            </div>
          </div>

          {/* Right static page stack */}
          <div className="relative flex-1 h-full bg-white rounded-r-sm overflow-hidden shadow-inner">
            <div className="absolute inset-0 bg-gradient-to-r from-neutral-200/70 via-transparent to-transparent pointer-events-none" />
            <div className="p-2.5 space-y-1.5">
              <div className="h-1.5 w-2/3 rounded-full bg-neutral-200" />
              <div className="h-1 w-full rounded-full bg-neutral-100" />
              <div className="h-1 w-10/12 rounded-full bg-neutral-100" />
              <div className="h-1 w-3/4 rounded-full bg-neutral-100" />
              {!compact && (
                <>
                  <div className="h-1 w-full rounded-full bg-neutral-100 mt-2" />
                  <div className="h-1 w-4/5 rounded-full bg-neutral-100" />
                  <div className="h-1 w-11/12 rounded-full bg-neutral-100" />
                </>
              )}
            </div>
          </div>

          {/* Center spine highlight */}
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-1 bg-gradient-to-r from-neutral-400/50 via-neutral-900/25 to-neutral-400/50 pointer-events-none z-20" />

          {/* Animated flipping sheets */}
          {FLIPPING_PAGES.map((idx) => (
            <motion.div
              key={idx}
              className="absolute top-1.5 bottom-1.5 right-1.5 w-[calc(50%-0.375rem)] rounded-r-sm bg-white border border-neutral-200/80 shadow-sm overflow-hidden"
              style={{
                transformOrigin: 'left center',
                transformStyle: 'preserve-3d',
                zIndex: 10 + (FLIPPING_PAGES.length - idx),
              }}
              initial={{ rotateY: 0, opacity: 1 }}
              animate={{
                rotateY: [0, -180],
                boxShadow: [
                  '0 1px 2px rgba(0,0,0,0.06)',
                  '0 10px 20px rgba(0,0,0,0.16)',
                  '0 1px 2px rgba(0,0,0,0.06)',
                ],
              }}
              transition={{
                duration: 1.5,
                delay: idx * 0.42,
                repeat: Infinity,
                repeatDelay: 0.35,
                ease: [0.45, 0.05, 0.55, 0.95],
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-neutral-200/60 via-white to-neutral-50 pointer-events-none" />
              <div className="p-2.5 space-y-1.5">
                <div className="h-1.5 w-3/5 rounded-full bg-neutral-300/80" />
                <div className="h-1 w-full rounded-full bg-neutral-200/70" />
                <div className="h-1 w-5/6 rounded-full bg-neutral-200/70" />
                <div className="h-1 w-4/5 rounded-full bg-neutral-200/70" />
                {!compact && (
                  <>
                    <div className="h-1 w-full rounded-full bg-neutral-200/60 mt-2" />
                    <div className="h-1 w-2/3 rounded-full bg-neutral-200/60" />
                  </>
                )}
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Book title & live status */}
      <div className="space-y-1 max-w-xs">
        <p className="text-sm font-semibold text-neutral-900 truncate">
          {title ? title.replace(/\.pdf$/i, '') : statusLabel}
        </p>
        <p className="text-xs text-neutral-500 tabular-nums">
          {hasProgress && percent !== null
            ? `${statusLabel} ${percent}% · ${formatMB(loadedBytes)} / ${formatMB(totalBytes)}`
            : statusLabel}
        </p>
      </div>

      {/* Thin progress bar */}
      <div className="w-56 h-1.5 rounded-full bg-neutral-200 overflow-hidden mt-3.5 relative">
        {percent !== null ? (
          <motion.div
            className="h-full rounded-full bg-neutral-900"
            initial={{ width: '0%' }}
            animate={{ width: `${Math.max(4, percent)}%` }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          />
        ) : (
          <motion.div
            className="absolute inset-y-0 w-2/5 rounded-full bg-neutral-900"
            initial={{ x: '-110%' }}
            animate={{ x: '260%' }}
            transition={{ repeat: Infinity, duration: 1.25, ease: 'easeInOut' }}
          />
        )}
      </div>
    </div>
  );
};
