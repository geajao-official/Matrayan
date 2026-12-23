import React, { useId } from 'react';
import { motion } from 'motion/react';
import { soundEffects } from '../../services/audio';

interface LiquidHeartButtonProps {
  filled: boolean;
  onToggle: (next: boolean) => void;
  size?: number;
  label?: string;
  className?: string;
}

const HEART_PATH =
  'M12 20.6C11.6 20.6 11.2 20.5 10.9 20.2C5.2 15.2 2 11.9 2 8.2C2 5.1 4.4 2.8 7.3 2.8C9 2.8 10.7 3.6 12 5C13.3 3.6 15 2.8 16.7 2.8C19.6 2.8 22 5.1 22 8.2C22 11.9 18.8 15.2 13.1 20.2C12.8 20.5 12.4 20.6 12 20.6Z';

/**
 * 10. Liquid Heart:
 * Clicking fills the outline from bottom to top like liquid in a glass,
 * complete with a sloshing horizontal wave before settling solid.
 */
export const LiquidHeartButton: React.FC<LiquidHeartButtonProps> = ({
  filled,
  onToggle,
  size = 18,
  label = 'Favorite',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `heart-clip-${uid}`;

  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-pressed={filled}
      title={filled ? 'Remove favorite' : 'Add to favorites'}
      whileTap={{ scale: 0.84 }}
      animate={filled ? { scale: [1, 1.22, 0.94, 1] } : { scale: 1 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      onClick={(e) => {
        e.stopPropagation();
        const next = !filled;
        soundEffects.playHeartFill(next);
        onToggle(next);
      }}
      className={`inline-flex items-center justify-center p-1 rounded-full hover:bg-neutral-100 transition-colors cursor-pointer shrink-0 ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        className="overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={HEART_PATH} />
          </clipPath>
        </defs>

        {/* Liquid rising from bottom to top with sloshing wave */}
        <g clipPath={`url(#${clipId})`}>
          <motion.g
            initial={false}
            animate={{
              y: filled ? -2 : 24,
            }}
            transition={{
              duration: 0.58,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <motion.path
              d="M -12 4 Q -6 0 0 4 T 12 4 T 24 4 T 36 4 L 36 30 L -12 30 Z"
              fill="#e11d48"
              animate={
                filled
                  ? {
                      x: [-10, 0, -4, 0],
                    }
                  : { x: 0 }
              }
              transition={{
                duration: 0.72,
                ease: 'easeInOut',
              }}
            />
          </motion.g>
        </g>

        {/* Crisp Heart Outline */}
        <path
          d={HEART_PATH}
          fill="none"
          stroke={filled ? '#e11d48' : '#737373'}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-colors duration-300"
        />
      </svg>
    </motion.button>
  );
};
