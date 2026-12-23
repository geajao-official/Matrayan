import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Upload, ExternalLink } from 'lucide-react';
import { soundEffects } from '../../services/audio';

export type UploadMorphPhase = 'idle' | 'uploading' | 'done';

interface UploadMorphButtonProps {
  phase: UploadMorphPhase;
  progress: number; // 0 to 100
  idleLabel?: string;
  doneLabel?: string;
  disabled?: boolean;
  onClick?: () => void;
  onOpenFile?: () => void;
  type?: 'button' | 'submit';
  className?: string;
}

/**
 * 06. Button to Progress:
 * Morphs the Upload pill button vertically into a sleek horizontal progress bar with a live
 * 0–100% fill counter, then smoothly morphs back into an 'Open file' pill on completion.
 */
export const UploadMorphButton: React.FC<UploadMorphButtonProps> = ({
  phase,
  progress,
  idleLabel = 'Upload',
  doneLabel = 'Open file',
  disabled = false,
  onClick,
  onOpenFile,
  type = 'button',
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const isUploading = phase === 'uploading';
  const isDone = phase === 'done';

  const handleClick = () => {
    if (isUploading) return;
    if (isDone && onOpenFile) {
      soundEffects.playClick(740);
      onOpenFile();
      return;
    }
    if (!disabled && onClick) {
      soundEffects.playClick(640);
      onClick();
    }
  };

  return (
    <div className={`inline-flex items-center justify-end min-w-[164px] h-10 ${className}`}>
      <motion.button
        type={isDone ? 'button' : type}
        disabled={disabled && phase === 'idle'}
        onClick={type === 'submit' && !isDone ? undefined : handleClick}
        layout
        animate={{
          height: isUploading ? 14 : 36,
          width: isUploading ? 208 : 164,
          borderRadius: 9999,
        }}
        transition={{
          type: 'spring',
          stiffness: 380,
          damping: 28,
          mass: 0.7,
        }}
        className={`relative overflow-hidden inline-flex items-center justify-center font-medium text-xs whitespace-nowrap select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 ${
          isUploading
            ? 'bg-neutral-200 cursor-wait'
            : isDone
            ? 'bg-neutral-900 text-white hover:bg-neutral-800 cursor-pointer'
            : 'bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-40 disabled:pointer-events-none cursor-pointer'
        }`}
        aria-live="polite"
      >
        {/* Horizontal Fill Bar during Uploading */}
        {isUploading && (
          <motion.div
            initial={{ width: '0%' }}
            animate={{ width: `${clamped}%` }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="absolute inset-y-0 left-0 bg-neutral-900 rounded-full"
          />
        )}

        <AnimatePresence mode="wait" initial={false}>
          {isUploading ? (
            <motion.span
              key="uploading"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.16 }}
              className="relative z-10 text-[10px] font-mono font-bold tabular-nums text-white mix-blend-difference px-2"
            >
              {clamped}%
            </motion.span>
          ) : isDone ? (
            <motion.span
              key="done"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 inline-flex items-center gap-1.5 px-4"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{doneLabel}</span>
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 inline-flex items-center gap-1.5 px-4"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{idleLabel}</span>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
};
