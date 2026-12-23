import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEffects } from '../services/audio';

interface StartupSplashProps {
  onComplete: () => void;
}

const LETTERS = 'MATRAYAN BOARD'.split('');

export const StartupSplash: React.FC<StartupSplashProps> = ({ onComplete }) => {
  const [visible, setVisible] = useState(true);
  const playedSoundRef = useRef(false);
  const finishedRef = useRef(false);

  const triggerSound = () => {
    if (playedSoundRef.current) return;
    const unlocked = soundEffects.unlock();
    if (unlocked || soundEffects.getMode() !== 'off') {
      soundEffects.playStartupChime();
      playedSoundRef.current = true;
    }
  };

  useEffect(() => {
    // Attempt immediate startup sound (succeeds when autoplay is allowed)
    try {
      soundEffects.playStartupChime();
      playedSoundRef.current = true;
    } catch {
      // browser may require user gesture
    }

    const onFirstGesture = () => {
      if (!playedSoundRef.current) {
        soundEffects.playStartupChime();
        playedSoundRef.current = true;
      }
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    window.addEventListener('keydown', onFirstGesture, { once: true });

    const timer = window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        setVisible(false);
      }
    }, 2200);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  const handleDismiss = () => {
    triggerSound();
    if (!finishedRef.current) {
      finishedRef.current = true;
      setVisible(false);
    }
  };

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {visible && (
        <motion.div
          key="matrayan-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          onClick={handleDismiss}
          className="fixed inset-0 z-[200] bg-neutral-50 flex flex-col items-center justify-center px-6 cursor-pointer select-none"
          role="dialog"
          aria-label="MATRAYAN BOARD startup animation"
        >
          <div className="flex flex-col items-center gap-7">
            {/* Animated Geometric Logo Mark */}
            <motion.div
              initial={{ scale: 0.72, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20, mass: 0.8 }}
              className="relative"
            >
              <svg
                viewBox="0 0 128 128"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-sm"
              >
                <motion.rect
                  x="6"
                  y="6"
                  width="116"
                  height="116"
                  rx="28"
                  fill="#171717"
                  initial={{ scale: 0.88, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: '64px 64px' }}
                />
                {/* Outer Board Frame draw-on */}
                <motion.rect
                  x="18"
                  y="24"
                  width="92"
                  height="68"
                  rx="10"
                  stroke="#fafafa"
                  strokeWidth="5"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.65, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                />
                {/* Precision "M" Stroke draw-on */}
                <motion.path
                  d="M36 74V46L64 68L92 46V74"
                  stroke="#fafafa"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.62, delay: 0.38, ease: [0.16, 1, 0.3, 1] }}
                />
                {/* Base Tray Line draw-on */}
                <motion.line
                  x1="42"
                  y1="104"
                  x2="86"
                  y2="104"
                  stroke="#fafafa"
                  strokeWidth="6"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.42, delay: 0.72, ease: [0.16, 1, 0.3, 1] }}
                />
              </svg>
            </motion.div>

            {/* Staggered Wordmark */}
            <div className="flex flex-col items-center gap-2.5">
              <div className="flex items-center justify-center overflow-hidden">
                {LETTERS.map((char, idx) => (
                  <motion.span
                    key={`${char}-${idx}`}
                    initial={{ y: 26, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{
                      delay: 0.32 + idx * 0.035,
                      duration: 0.42,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`text-2xl sm:text-4xl font-extrabold tracking-[0.14em] text-neutral-900 ${
                      char === ' ' ? 'w-3 sm:w-4' : ''
                    }`}
                  >
                    {char === ' ' ? '\u00A0' : char}
                  </motion.span>
                ))}
              </div>

              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.95, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="text-xs sm:text-sm text-neutral-500 tracking-wide"
              >
                Offline classroom whiteboard, books & slides
              </motion.p>
            </div>

            {/* Minimal Progress Sweep Line */}
            <div className="w-40 h-[2px] bg-neutral-200 rounded-full overflow-hidden">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '0%' }}
                transition={{ duration: 1.9, ease: [0.22, 1, 0.36, 1] }}
                className="w-full h-full bg-neutral-900 rounded-full"
              />
            </div>

            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.55 }}
              transition={{ delay: 1.05, duration: 0.4 }}
              className="text-[11px] text-neutral-500"
            >
              Tap anywhere to skip
            </motion.span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
