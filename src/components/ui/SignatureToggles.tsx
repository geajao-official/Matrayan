import React, { useEffect, useRef } from 'react';
import { soundEffects } from '../../services/audio';
import { registerCurtainToggle } from './curtainToggleElement';
import { registerAuroraToggle } from './auroraToggleElement';
import { registerBrassToggle } from './brassToggleElement';
import { registerInkToggle } from './inkToggleElement';

// Register all bespoke canvas toggles synchronously before mount
registerCurtainToggle();
registerAuroraToggle();
registerBrassToggle();
registerInkToggle();

interface BaseToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  id?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

interface TgElement extends HTMLElement {
  checked: boolean;
  toggle: () => void;
}

function createCanvasToggle(
  tagName: 'tg-curtain' | 'tg-aurora' | 'tg-brass' | 'tg-ink',
  registerFn: () => void
): React.FC<BaseToggleProps> {
  const Component: React.FC<BaseToggleProps> = ({
    checked,
    onChange,
    label,
    id,
    disabled = false,
    size = 'md',
    className = '',
  }) => {
    const elRef = useRef<TgElement | null>(null);
    const onChangeRef = useRef(onChange);
    const checkedRef = useRef(checked);
    const syncingRef = useRef(false);

    onChangeRef.current = onChange;
    checkedRef.current = checked;

    useEffect(() => {
      registerFn();
      const el = elRef.current;
      if (!el) return;

      const handleChange = (e: Event) => {
        if (syncingRef.current) return;
        const custom = e as CustomEvent<{ checked?: boolean }>;
        const next = Boolean(custom.detail?.checked ?? el.hasAttribute('checked'));
        if (next !== checkedRef.current) {
          soundEffects.playToggle(next);
          onChangeRef.current(next);
        }
      };

      el.addEventListener('change', handleChange);
      return () => {
        el.removeEventListener('change', handleChange);
      };
    }, []);

    useEffect(() => {
      const el = elRef.current;
      if (!el) return;
      if (el.hasAttribute('checked') !== checked) {
        syncingRef.current = true;
        el.toggleAttribute('checked', checked);
        syncingRef.current = false;
      }
    }, [checked]);

    const sizeClass = size === 'sm' ? 'w-[56px] h-[30px]' : 'w-[68px] h-[38px]';

    return (
      <div
        id={id}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            const el = elRef.current;
            if (el && typeof el.toggle === 'function') {
              el.toggle();
            } else {
              const next = !checkedRef.current;
              soundEffects.playToggle(next);
              onChangeRef.current(next);
            }
          }
        }}
        className={`relative inline-flex items-center justify-center ${sizeClass} rounded-full overflow-hidden shrink-0 select-none border border-black/15 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${
          disabled ? 'opacity-45 pointer-events-none' : 'cursor-pointer'
        } ${className}`}
      >
        {React.createElement(tagName, {
          ref: elRef,
          fill: '1.14',
          'data-initial-checked': checked ? '1' : '0',
          style: {
            display: 'block',
            width: '100%',
            height: '100%',
          },
        })}
      </div>
    );
  };

  Component.displayName = `CanvasToggle(${tagName})`;
  return Component;
}

export const CurtainToggle = createCanvasToggle('tg-curtain', registerCurtainToggle);
export const AuroraToggle = createCanvasToggle('tg-aurora', registerAuroraToggle);
export const BrassToggle = createCanvasToggle('tg-brass', registerBrassToggle);
export const InkToggle = createCanvasToggle('tg-ink', registerInkToggle);
