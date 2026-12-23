import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { soundEffects } from '../../services/audio';

interface OriginMenuProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  width: number;
  placement?: 'top' | 'bottom';
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
  className?: string;
  children: React.ReactNode;
}

/**
 * 07. Origin-Aware Menu:
 * Portals out of overflow containers and sets CSS transform-origin to the exact corner
 * of the trigger button so the dropdown scales smoothly out of and collapses back into it.
 */
export const OriginMenu: React.FC<OriginMenuProps> = ({
  isOpen,
  onClose,
  triggerRef,
  width,
  placement = 'top',
  scrollContainerRef,
  className = '',
  children,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState({
    left: 16,
    top: 16,
    bottom: 72,
    originX: 50,
    originY: 100,
  });

  const updateCoords = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const triggerCenterX = rect.left + rect.width / 2;
    const rawLeft = triggerCenterX - width / 2;
    const clampedLeft = Math.max(8, Math.min(window.innerWidth - width - 8, rawLeft));
    // Exact corner X percentage matching where the trigger button sits relative to the menu
    const originX = Math.max(8, Math.min(width - 8, triggerCenterX - clampedLeft));

    if (placement === 'top') {
      const bottom = Math.max(8, window.innerHeight - rect.top + 10);
      setCoords({ left: clampedLeft, top: 0, bottom, originX, originY: 100 });
    } else {
      const top = Math.max(8, rect.bottom + 8);
      setCoords({ left: clampedLeft, top, bottom: 0, originX, originY: 0 });
    }
  }, [triggerRef, width, placement]);

  useEffect(() => {
    if (!isOpen) return;
    updateCoords();
    soundEffects.playMenuOpen(true);

    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      soundEffects.playMenuOpen(false);
      onClose();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundEffects.playMenuOpen(false);
        onClose();
      }
    };

    const scroller = scrollContainerRef?.current;
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('resize', updateCoords);
    scroller?.addEventListener('scroll', updateCoords);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', updateCoords);
      scroller?.removeEventListener('scroll', updateCoords);
    };
  }, [isOpen, updateCoords, onClose, triggerRef, scrollContainerRef]);

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={menuRef}
          initial={{ opacity: 0, scale: 0.35 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.3 }}
          transition={{ type: 'spring', stiffness: 460, damping: 30, mass: 0.65 }}
          style={{
            position: 'fixed',
            left: `${coords.left}px`,
            ...(placement === 'top'
              ? { bottom: `${coords.bottom}px` }
              : { top: `${coords.top}px` }),
            width: `${width}px`,
            transformOrigin: `${coords.originX}px ${coords.originY}%`,
          }}
          className={`z-[120] bg-white border border-neutral-200 rounded-xl shadow-xl ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
