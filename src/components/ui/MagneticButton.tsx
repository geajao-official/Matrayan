import React, { useRef } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { soundEffects } from '../../services/audio';

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  bodyStrength?: number;
  labelStrength?: number;
  maxBodyOffset?: number;
  maxLabelOffset?: number;
  className?: string;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  bodyStrength = 0.28,
  labelStrength = 0.48,
  maxBodyOffset = 10,
  maxLabelOffset = 17,
  className = '',
  disabled,
  onPointerMove,
  onPointerLeave,
  ...rest
}) => {
  const buttonRef = useRef<HTMLButtonElement>(null);

  const bodyXRaw = useMotionValue(0);
  const bodyYRaw = useMotionValue(0);
  const labelXRaw = useMotionValue(0);
  const labelYRaw = useMotionValue(0);

  const springConfig = { stiffness: 260, damping: 18, mass: 0.4 };
  const bodyX = useSpring(bodyXRaw, springConfig);
  const bodyY = useSpring(bodyYRaw, springConfig);
  const labelX = useSpring(labelXRaw, { stiffness: 240, damping: 16, mass: 0.35 });
  const labelY = useSpring(labelYRaw, { stiffness: 240, damping: 16, mass: 0.35 });

  const clamp = (val: number, max: number) => Math.max(-max, Math.min(max, val));

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!disabled && buttonRef.current && e.pointerType !== 'touch') {
      const rect = buttonRef.current.getBoundingClientRect();
      const offsetX = e.clientX - (rect.left + rect.width / 2);
      const offsetY = e.clientY - (rect.top + rect.height / 2);

      bodyXRaw.set(clamp(offsetX * bodyStrength, maxBodyOffset));
      bodyYRaw.set(clamp(offsetY * bodyStrength, maxBodyOffset));

      // Label translates relative to button body so total screen travel creates 2-layer parallax
      labelXRaw.set(clamp(offsetX * (labelStrength - bodyStrength), maxLabelOffset - maxBodyOffset));
      labelYRaw.set(clamp(offsetY * (labelStrength - bodyStrength), maxLabelOffset - maxBodyOffset));
    }
    onPointerMove?.(e);
  };

  React.useEffect(() => {
    if (disabled) {
      bodyXRaw.set(0);
      bodyYRaw.set(0);
      labelXRaw.set(0);
      labelYRaw.set(0);
    }
  }, [disabled, bodyXRaw, bodyYRaw, labelXRaw, labelYRaw]);

  const handlePointerLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    bodyXRaw.set(0);
    bodyYRaw.set(0);
    labelXRaw.set(0);
    labelYRaw.set(0);
    onPointerLeave?.(e);
  };

  const { onClick, ...buttonRest } = rest;

  return (
    <motion.button
      ref={buttonRef}
      style={{ x: bodyX, y: bodyY }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={(e) => {
        if (!disabled) soundEffects.playClick(660);
        onClick?.(e);
      }}
      disabled={disabled}
      className={className}
      {...(buttonRest as any)}
    >
      <motion.span
        style={{ x: labelX, y: labelY }}
        className="inline-flex items-center justify-center gap-1.5 pointer-events-none"
      >
        {children}
      </motion.span>
    </motion.button>
  );
};
