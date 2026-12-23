import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, X } from 'lucide-react';
import { soundEffects } from '../../services/audio';

interface ExpandingSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  shortcutLabel?: string;
  expandedWidth?: number;
  enableShortcut?: boolean;
  className?: string;
}

/**
 * 08. Search Expand:
 * Starts as a compact magnifying-glass button that unrolls smoothly into a full pill
 * search input with a shortcut badge while sliding the icon neatly to the left edge.
 */
export const ExpandingSearch: React.FC<ExpandingSearchProps> = ({
  value,
  onChange,
  placeholder = 'Search...',
  shortcutLabel = 'Ctrl K',
  expandedWidth = 230,
  enableShortcut = true,
  className = '',
}) => {
  const [expanded, setExpanded] = useState(Boolean(value));
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (expanded) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => window.clearTimeout(id);
    }
  }, [expanded]);

  useEffect(() => {
    if (!enableShortcut) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!expanded) {
          soundEffects.playSearchExpand(true);
          setExpanded(true);
        } else {
          inputRef.current?.focus();
        }
      } else if (e.key === 'Escape' && expanded && document.activeElement === inputRef.current) {
        if (value) {
          onChange('');
        } else {
          soundEffects.playSearchExpand(false);
          setExpanded(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expanded, value, onChange, enableShortcut]);

  const handleOpen = () => {
    if (!expanded) {
      soundEffects.playSearchExpand(true);
      setExpanded(true);
    }
  };

  const handleCollapse = () => {
    if (!value) {
      soundEffects.playSearchExpand(false);
      setExpanded(false);
    }
  };

  return (
    <motion.div
      ref={containerRef}
      initial={false}
      animate={{ width: expanded ? expandedWidth : 34 }}
      transition={{ type: 'spring', stiffness: 400, damping: 32, mass: 0.7 }}
      onClick={handleOpen}
      className={`relative h-[34px] rounded-full border border-neutral-200 bg-white overflow-hidden flex items-center shrink-0 transition-colors ${
        expanded
          ? 'border-neutral-400 shadow-xs'
          : 'hover:border-neutral-400 hover:bg-neutral-50 cursor-pointer'
      } ${className}`}
    >
      {/* Magnifying glass smoothly sliding to left edge */}
      <motion.span
        animate={{
          x: expanded ? 10 : 9,
        }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        className="absolute left-0 flex items-center justify-center text-neutral-500 pointer-events-none z-10"
      >
        <Search className="w-3.5 h-3.5" />
      </motion.span>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="search-input-wrap"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="w-full h-full flex items-center pl-8 pr-2 gap-1.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onBlur={handleCollapse}
              placeholder={placeholder}
              className="flex-1 min-w-0 bg-transparent text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none select-text"
            />

            {value ? (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  soundEffects.playClick(460);
                  onChange('');
                  inputRef.current?.focus();
                }}
                className="p-0.5 rounded-full hover:bg-neutral-100 text-neutral-500 hover:text-neutral-900 shrink-0"
                aria-label="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            ) : (
              <span className="text-[10px] font-mono text-neutral-400 bg-neutral-100 border border-neutral-200 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                {shortcutLabel}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
