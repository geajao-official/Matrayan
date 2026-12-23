import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Pen,
  Highlighter,
  Eraser,
  Sparkles,
  Square,
  Circle,
  Triangle,
  ArrowRight,
  ArrowLeftRight,
  MoveHorizontal,
  Grid,
  Diamond,
  Hexagon,
  Pentagon,
  Star,
  Heart,
  FilePlus,
  RotateCcw,
  RotateCw,
  Trash2,
  Download,
  Palette,
  StickyNote as StickyIcon,
  Hand,
  Layers,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Minus,
  Wand2,
  Columns,
} from 'lucide-react';
import { ToolType, ShapeType, BackgroundType, UITheme } from '../types';
import { soundEffects } from '../services/audio';
import { EclipseToggle } from './ui/EclipseToggle';
import {
  generateOfflineBoardBackground,
  loadLocalBackgroundImage,
  OFFLINE_BG_STYLES,
} from '../services/boardBackgroundAI';
import { OriginMenu } from './ui/OriginMenu';
import { VelocitySlider } from './ui/VelocitySlider';

interface WhiteboardToolbarProps {
  currentTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  currentColor: string;
  onSelectColor: (color: string) => void;
  currentSize: number;
  onSelectSize: (size: number) => void;
  currentShape: ShapeType;
  onSelectShape: (shape: ShapeType) => void;
  currentBackground: BackgroundType;
  onSelectBackground: (bg: BackgroundType) => void;
  hasCustomBackground?: boolean;
  onApplyCustomBackground?: (dataUrl: string, isDark: boolean) => void;
  onClearCustomBackground?: () => void;
  uiTheme?: UITheme;
  onSelectUITheme?: (theme: UITheme, origin?: { x: number; y: number }) => void;
  palmRejection: boolean;
  onTogglePalmRejection: () => void;
  autoLine: boolean;
  onToggleAutoLine: () => void;
  autoShape: boolean;
  onToggleAutoShape: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onExportPNG: () => void;
  currentPageIndex: number;
  totalPages: number;
  onPrevPage: () => void;
  onNextPage: () => void;
  onAddPage: () => void;
  onDeletePage: () => void;
  onOpenPagesGrid: () => void;
  isPagesSidebarOpen: boolean;
  onTogglePagesSidebar: () => void;
  onOpenSplitBook: () => void;
}

const LIGHT_INK_COLORS = [
  '#ffffff',
  '#fde047',
  '#7dd3fc',
  '#86efac',
  '#fda4af',
  '#fcd34d',
];

const DARK_INK_COLORS = [
  '#171717',
  '#1d4ed8',
  '#b91c1c',
  '#15803d',
  '#7e22ce',
  '#b45309',
];

const BG_OPTIONS: { id: BackgroundType; label: string; swatch: string }[] = [
  { id: 'blackboard', label: 'Blackboard', swatch: 'bg-[#090d16] border-neutral-900' },
  { id: 'green-chalkboard', label: 'Chalkboard', swatch: 'bg-[#004d38] border-[#004d38]' },
  { id: 'plain-white', label: 'Whiteboard', swatch: 'bg-white border-neutral-300' },
  { id: 'ruled-notebook', label: 'Ruled', swatch: 'bg-[#fdfbf7] border-neutral-300' },
  { id: 'math-grid', label: 'Grid', swatch: 'bg-neutral-50 border-neutral-300' },
  { id: 'dot-grid', label: 'Dots', swatch: 'bg-neutral-50 border-neutral-300' },
];

export const WhiteboardToolbar: React.FC<WhiteboardToolbarProps> = ({
  currentTool,
  onSelectTool,
  currentColor,
  onSelectColor,
  currentSize,
  onSelectSize,
  currentShape,
  onSelectShape,
  currentBackground,
  onSelectBackground,
  hasCustomBackground = false,
  onApplyCustomBackground,
  onClearCustomBackground,
  uiTheme = 'light',
  onSelectUITheme,
  palmRejection,
  onTogglePalmRejection,
  autoLine,
  onToggleAutoLine,
  autoShape,
  onToggleAutoShape,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClear,
  onExportPNG,
  currentPageIndex,
  totalPages,
  onPrevPage,
  onNextPage,
  onAddPage,
  onDeletePage,
  onOpenPagesGrid,
  isPagesSidebarOpen,
  onTogglePagesSidebar,
  onOpenSplitBook,
}) => {
  const [showShapesMenu, setShowShapesMenu] = useState(false);
  const [showBgMenu, setShowBgMenu] = useState(false);
  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showSizeMenu, setShowSizeMenu] = useState(false);
  const [eraserHoldProgress, setEraserHoldProgress] = useState(0);
  const [aiBgPrompt, setAiBgPrompt] = useState('');

  const shapesBtnRef = useRef<HTMLButtonElement>(null);
  const bgBtnRef = useRef<HTMLButtonElement>(null);
  const colorBtnRef = useRef<HTMLButtonElement>(null);
  const sizeBtnRef = useRef<HTMLButtonElement>(null);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const holdLastPulseRef = useRef<number>(0);
  const holdTriggeredRef = useRef<boolean>(false);

  const isDarkSurface =
    currentBackground === 'blackboard' || currentBackground === 'green-chalkboard';
  const suggestedColors = isDarkSurface ? LIGHT_INK_COLORS : DARK_INK_COLORS;

  const cancelEraserHold = () => {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    setEraserHoldProgress(0);
  };

  const startEraserHold = () => {
    cancelEraserHold();
    holdTriggeredRef.current = false;
    holdStartRef.current = performance.now();
    holdLastPulseRef.current = 0;
    const DURATION_MS = 1050;

    const tick = (now: number) => {
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(1, elapsed / DURATION_MS);
      setEraserHoldProgress(pct);

      if (pct - holdLastPulseRef.current >= 0.25 && pct < 1) {
        holdLastPulseRef.current = pct;
        soundEffects.playHoldPulse?.(pct);
      }

      if (pct >= 1) {
        holdTriggeredRef.current = true;
        holdRafRef.current = null;
        setEraserHoldProgress(0);
        soundEffects.playDeleteConfirm();
        onClear();
        return;
      }
      holdRafRef.current = requestAnimationFrame(tick);
    };

    holdRafRef.current = requestAnimationFrame(tick);
  };

  const closeAllMenus = () => {
    setShowShapesMenu(false);
    setShowBgMenu(false);
    setShowColorMenu(false);
    setShowSizeMenu(false);
  };

  const selectToolWithSound = (tool: ToolType) => {
    soundEffects.playToolSelect();
    onSelectTool(tool);
  };

  const toolBtn = (active: boolean) =>
    `p-1.5 rounded-lg flex items-center justify-center transition cursor-pointer ${
      active
        ? 'bg-neutral-900 text-white'
        : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
    }`;

  return (
    <div className="w-full shrink-0 bg-white border-t border-neutral-200 px-2 py-1 z-30">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 32, mass: 0.65 }}
        className="w-full flex flex-wrap items-center justify-center gap-x-1 gap-y-1 text-neutral-800"
      >
        {/* Core Tools (Pen, Highlighter, Eraser, Laser, Note, Line, Auto-Shape, Shapes) */}
        <div className="flex items-center gap-0.5 pr-1 border-r border-neutral-200">
          <button type="button" onClick={() => selectToolWithSound('pen')} className={toolBtn(currentTool === 'pen')} title="Pen">
            <Pen className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => selectToolWithSound('highlighter')} className={toolBtn(currentTool === 'highlighter')} title="Highlighter">
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onPointerDown={() => startEraserHold()}
            onPointerUp={() => {
              const didClear = holdTriggeredRef.current;
              cancelEraserHold();
              if (!didClear) selectToolWithSound('eraser');
            }}
            onPointerLeave={cancelEraserHold}
            onPointerCancel={cancelEraserHold}
            className={`relative overflow-hidden ${toolBtn(currentTool === 'eraser')} ${
              eraserHoldProgress > 0.05 ? 'ring-2 ring-red-500/70' : ''
            }`}
            title="Eraser (Hold to clear entire board)"
          >
            {eraserHoldProgress > 0 && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 bg-red-500/35 pointer-events-none transition-none"
                style={{ height: `${Math.round(eraserHoldProgress * 100)}%` }}
              />
            )}
            <Eraser className="w-3.5 h-3.5 relative z-10" />
          </button>
          <button type="button" onClick={() => selectToolWithSound('laser')} className={toolBtn(currentTool === 'laser')} title="Laser Pointer">
            <Sparkles className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => selectToolWithSound('sticky')} className={toolBtn(currentTool === 'sticky')} title="Note">
            <StickyIcon className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playToggle(!autoLine);
              onToggleAutoLine();
            }}
            className={toolBtn(autoLine)}
            title={autoLine ? 'Auto-Line ON' : 'Auto-Line OFF'}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playToggle(!autoShape);
              onToggleAutoShape();
            }}
            className={toolBtn(autoShape)}
            title={autoShape ? 'Auto-Shape ON' : 'Auto-Shape OFF'}
          >
            <Wand2 className="w-3.5 h-3.5" />
          </button>
          <button
            ref={shapesBtnRef}
            type="button"
            onClick={() => {
              const next = !showShapesMenu;
              closeAllMenus();
              setShowShapesMenu(next);
              if (currentTool !== 'shape') onSelectTool('shape');
            }}
            className={`p-1.5 rounded-lg flex items-center gap-0.5 transition cursor-pointer ${
              currentTool === 'shape' || showShapesMenu
                ? 'bg-neutral-900 text-white'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
            }`}
            title="Shapes"
            aria-expanded={showShapesMenu}
          >
            {(currentShape === 'rectangle' || currentShape === 'square' || currentShape === 'roundedRect') && <Square className="w-3.5 h-3.5" />}
            {(currentShape === 'circle' || currentShape === 'ellipse') && <Circle className="w-3.5 h-3.5" />}
            {currentShape === 'triangle' && <Triangle className="w-3.5 h-3.5" />}
            {currentShape === 'diamond' && <Diamond className="w-3.5 h-3.5" />}
            {currentShape === 'pentagon' && <Pentagon className="w-3.5 h-3.5" />}
            {currentShape === 'hexagon' && <Hexagon className="w-3.5 h-3.5" />}
            {currentShape === 'star' && <Star className="w-3.5 h-3.5" />}
            {currentShape === 'heart' && <Heart className="w-3.5 h-3.5" />}
            {currentShape === 'arrow' && <ArrowRight className="w-3.5 h-3.5" />}
            {currentShape === 'doubleArrow' && <ArrowLeftRight className="w-3.5 h-3.5" />}
            {(currentShape === 'line' || currentShape === 'numberLine') && <MoveHorizontal className="w-3.5 h-3.5" />}
            {(currentShape === 'coordinate' || currentShape === 'grid' || currentShape === 'parallelogram' || currentShape === 'trapezoid') && <Grid className="w-3.5 h-3.5" />}
            <ChevronDown className="w-2.5 h-2.5 opacity-70" />
          </button>
        </div>

        {/* Single Color Popover + Single Size Popover */}
        <div className="flex items-center gap-1 pr-1 border-r border-neutral-200">
          <button
            ref={colorBtnRef}
            type="button"
            onClick={() => {
              const next = !showColorMenu;
              closeAllMenus();
              setShowColorMenu(next);
            }}
            className={`p-1 rounded-lg flex items-center gap-1 border transition cursor-pointer ${
              showColorMenu ? 'border-neutral-900 bg-neutral-100' : 'border-neutral-200 hover:bg-neutral-100'
            }`}
            title="Ink Color"
            aria-expanded={showColorMenu}
          >
            <span
              className="w-4 h-4 rounded-full border border-neutral-400 shrink-0"
              style={{ backgroundColor: currentColor }}
            />
            <ChevronDown className="w-2.5 h-2.5 text-neutral-500" />
          </button>

          <button
            ref={sizeBtnRef}
            type="button"
            onClick={() => {
              const next = !showSizeMenu;
              closeAllMenus();
              setShowSizeMenu(next);
            }}
            className={`px-1.5 py-1 rounded-lg flex items-center gap-1 border text-[11px] font-mono tabular-nums transition cursor-pointer ${
              showSizeMenu ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-200 text-neutral-700 hover:bg-neutral-100'
            }`}
            title="Brush Size"
            aria-expanded={showSizeMenu}
          >
            <span
              className="rounded-full shrink-0"
              style={{
                width: Math.max(4, Math.min(12, Math.round(currentSize * 0.65))),
                height: Math.max(4, Math.min(12, Math.round(currentSize * 0.65))),
                backgroundColor: showSizeMenu ? '#ffffff' : '#171717',
              }}
            />
            <span>{currentSize}</span>
          </button>
        </div>

        {/* Board Surface, Split Book, Palm Rejection */}
        <div className="flex items-center gap-0.5 pr-1 border-r border-neutral-200">
          <button
            ref={bgBtnRef}
            type="button"
            onClick={() => {
              const next = !showBgMenu;
              closeAllMenus();
              setShowBgMenu(next);
            }}
            className={`p-1.5 rounded-lg flex items-center gap-0.5 transition cursor-pointer ${
              showBgMenu
                ? 'bg-neutral-900 text-white'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
            }`}
            title="Board Background"
            aria-expanded={showBgMenu}
          >
            <Layers className="w-3.5 h-3.5" />
            <ChevronDown className="w-2.5 h-2.5 opacity-70" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick(640);
              onOpenSplitBook();
            }}
            className={toolBtn(false)}
            title="Split Book"
          >
            <Columns className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playToggle(!palmRejection);
              onTogglePalmRejection();
            }}
            className={toolBtn(palmRejection)}
            title={palmRejection ? 'Palm Rejection ON' : 'Palm Rejection OFF'}
          >
            <Hand className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5 pr-1 border-r border-neutral-200">
          <button
            type="button"
            onClick={() => {
              soundEffects.playUndoRedo(false);
              onUndo();
            }}
            disabled={!canUndo}
            className="p-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            title="Undo (Ctrl+Z)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playUndoRedo(true);
              onRedo();
            }}
            disabled={!canRedo}
            className="p-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
            title="Redo (Ctrl+Y)"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Compact Page Controls */}
        <div className="flex items-center gap-0.5 pr-1 border-r border-neutral-200 text-[11px]">
          <button
            type="button"
            onClick={onPrevPage}
            disabled={currentPageIndex <= 0}
            className="p-1 rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            title="Previous Page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playMenuOpen(true);
              onOpenPagesGrid();
            }}
            className="px-1.5 py-0.5 rounded-lg font-medium text-neutral-800 hover:bg-neutral-100 tabular-nums whitespace-nowrap cursor-pointer"
            title="Pages Grid View"
          >
            {currentPageIndex + 1}/{totalPages}
          </button>
          <button
            type="button"
            onClick={onNextPage}
            disabled={currentPageIndex >= totalPages - 1}
            className="p-1 rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            title="Next Page"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playMenuOpen(true);
              onOpenPagesGrid();
            }}
            className={toolBtn(false)}
            title="Grid View"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playClick(600);
              onTogglePagesSidebar();
            }}
            className={toolBtn(isPagesSidebarOpen)}
            title={isPagesSidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onAddPage}
            className={toolBtn(false)}
            title="Add New Page"
          >
            <FilePlus className="w-3.5 h-3.5" />
          </button>
          {totalPages > 1 && (
            <button
              type="button"
              onClick={() => {
                soundEffects.playDeleteConfirm();
                onDeletePage();
              }}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
              title="Delete Current Page"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Export (Clear Board moved to Long-Press Eraser) */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onExportPNG}
            className={toolBtn(false)}
            title="Save PNG"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </motion.div>

      {/* Single Color Palette Popover */}
      <OriginMenu
        isOpen={showColorMenu}
        onClose={() => setShowColorMenu(false)}
        triggerRef={colorBtnRef}
        width={198}
        placement="top"
        className="p-2 flex flex-col gap-2"
      >
        <div className="grid grid-cols-6 gap-1.5">
          {suggestedColors.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                soundEffects.playClick(700);
                onSelectColor(c);
                setShowColorMenu(false);
              }}
              className={`w-6 h-6 rounded-full border transition cursor-pointer ${
                c.toLowerCase() === '#ffffff' ? 'border-neutral-400' : 'border-neutral-300'
              } ${
                currentColor.toLowerCase() === c.toLowerCase()
                  ? 'ring-2 ring-neutral-900 ring-offset-1 scale-105'
                  : 'hover:scale-105'
              }`}
              style={{ backgroundColor: c }}
              title={c}
            />
          ))}
        </div>
        <label className="flex items-center justify-center gap-1.5 py-1 rounded-md border border-neutral-200 hover:bg-neutral-100 text-[11px] font-medium text-neutral-700 cursor-pointer relative">
          <Palette className="w-3.5 h-3.5" />
          <span>Custom Color</span>
          <input
            type="color"
            value={currentColor}
            onChange={(e) => onSelectColor(e.target.value)}
            className="opacity-0 absolute inset-0 cursor-pointer"
          />
        </label>
      </OriginMenu>

      {/* Single Brush Size Popover */}
      <OriginMenu
        isOpen={showSizeMenu}
        onClose={() => setShowSizeMenu(false)}
        triggerRef={sizeBtnRef}
        width={180}
        placement="top"
        className="p-3 flex flex-col gap-2"
      >
        <div className="flex items-center justify-between text-[11px] font-medium text-neutral-700">
          <span>Brush Size</span>
          <span className="font-mono tabular-nums">{currentSize}px</span>
        </div>
        <VelocitySlider
          value={currentSize}
          min={2}
          max={24}
          step={1}
          onChange={onSelectSize}
          formatValue={(v) => `${v}px`}
          label="Brush Size"
          widthClass="w-full"
        />
      </OriginMenu>

      {/* Shapes Popover */}
      <OriginMenu
        isOpen={showShapesMenu}
        onClose={() => setShowShapesMenu(false)}
        triggerRef={shapesBtnRef}
        width={252}
        placement="top"
        className="p-2 grid grid-cols-4 gap-1"
      >
        {(
          [
            { id: 'line', label: 'Line', Icon: MoveHorizontal },
            { id: 'arrow', label: 'Arrow', Icon: ArrowRight },
            { id: 'doubleArrow', label: '2-Arrow', Icon: ArrowLeftRight },
            { id: 'rectangle', label: 'Rect', Icon: Square },
            { id: 'square', label: 'Square', Icon: Square },
            { id: 'roundedRect', label: 'Round', Icon: Square },
            { id: 'circle', label: 'Circle', Icon: Circle },
            { id: 'ellipse', label: 'Oval', Icon: Circle },
            { id: 'triangle', label: 'Tri', Icon: Triangle },
            { id: 'diamond', label: 'Diamond', Icon: Diamond },
            { id: 'parallelogram', label: 'Para', Icon: Grid },
            { id: 'trapezoid', label: 'Trap', Icon: Grid },
            { id: 'pentagon', label: 'Penta', Icon: Pentagon },
            { id: 'hexagon', label: 'Hex', Icon: Hexagon },
            { id: 'star', label: 'Star', Icon: Star },
            { id: 'heart', label: 'Heart', Icon: Heart },
            { id: 'coordinate', label: 'Axes', Icon: Grid },
            { id: 'numberLine', label: 'NumLine', Icon: MoveHorizontal },
            { id: 'grid', label: 'Grid', Icon: LayoutGrid },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              soundEffects.playToolSelect();
              onSelectShape(id);
              onSelectTool('shape');
              setShowShapesMenu(false);
            }}
            className={`p-1.5 rounded-lg flex flex-col items-center gap-0.5 text-[10px] font-medium transition cursor-pointer ${
              currentShape === id
                ? 'bg-neutral-900 text-white'
                : 'text-neutral-700 hover:bg-neutral-100'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${id === 'ellipse' ? 'scale-x-125' : ''}`} />
            <span className="truncate max-w-full">{label}</span>
          </button>
        ))}
      </OriginMenu>

      {/* Board Background & Theme Popover */}
      <OriginMenu
        isOpen={showBgMenu}
        onClose={() => setShowBgMenu(false)}
        triggerRef={bgBtnRef}
        width={256}
        placement="top"
        className="p-2.5 flex flex-col gap-2.5 max-h-[75vh] overflow-y-auto"
      >
        <div className="space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500 px-1">
            Board Surface
          </p>
          <div className="grid grid-cols-2 gap-1">
            {BG_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundEffects.playClick(680);
                  onSelectBackground(opt.id);
                  setShowBgMenu(false);
                }}
                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                  currentBackground === opt.id && !hasCustomBackground
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <span className={`w-3 h-3 rounded border shrink-0 ${opt.swatch}`} />
                <span className="truncate">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Local file upload & Offline AI Background */}
        {onApplyCustomBackground && (
          <div className="pt-2 border-t border-neutral-200 space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500 px-1">
              Custom / Offline AI BG
            </p>
            <div className="flex gap-1.5">
              <label className="flex-1 text-center px-2 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100 text-[11px] font-medium text-neutral-800 cursor-pointer">
                Local Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const res = await loadLocalBackgroundImage(file);
                      soundEffects.playWinnerChime();
                      onApplyCustomBackground(res.dataUrl, res.isDark);
                      setShowBgMenu(false);
                    } catch {
                      soundEffects.playError();
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              {hasCustomBackground && onClearCustomBackground && (
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick(560);
                    onClearCustomBackground();
                  }}
                  className="px-2 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100 text-[11px] font-medium text-neutral-700 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="flex gap-1">
              <input
                type="text"
                value={aiBgPrompt}
                onChange={(e) => setAiBgPrompt(e.target.value)}
                placeholder="e.g. blueprint, galaxy, graph"
                className="flex-1 min-w-0 bg-white border border-neutral-200 rounded-md px-2 py-1 text-[11px] text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-neutral-900"
              />
              <button
                type="button"
                onClick={() => {
                  const style = OFFLINE_BG_STYLES[Math.floor(Math.random() * OFFLINE_BG_STYLES.length)].id;
                  const res = generateOfflineBoardBackground(style, aiBgPrompt);
                  soundEffects.playWinnerChime();
                  onApplyCustomBackground(res.dataUrl, res.isDark);
                  setShowBgMenu(false);
                }}
                className="px-2.5 py-1 rounded-md bg-neutral-900 text-white text-[11px] font-medium cursor-pointer shrink-0"
              >
                Generate
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {OFFLINE_BG_STYLES.slice(0, 6).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    const res = generateOfflineBoardBackground(st.id);
                    soundEffects.playClick(660);
                    onApplyCustomBackground(res.dataUrl, res.isDark);
                    setShowBgMenu(false);
                  }}
                  className="px-1.5 py-0.5 rounded border border-neutral-200 hover:bg-neutral-100 text-[10px] text-neutral-700 cursor-pointer"
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* UI Theme Selector (Light / Semi-Dark / Dark / Future) */}
        {onSelectUITheme && (
          <div className="pt-2 border-t border-neutral-200 space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
                Whiteboard Theme
              </p>
              <EclipseToggle
                checked={uiTheme !== 'light'}
                onChange={(isDark, origin) =>
                  onSelectUITheme(isDark ? 'dark' : 'light', origin)
                }
                label="Switch between Light and Dark theme"
                size="sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: 'light', label: 'Light' },
                  { id: 'semi-dark', label: 'Semi-Dark' },
                  { id: 'dark', label: 'Dark' },
                  { id: 'future', label: 'Future' },
                ] as { id: UITheme; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={(e) => {
                    soundEffects.playClick(680);
                    const rect = e.currentTarget.getBoundingClientRect();
                    onSelectUITheme(t.id, {
                      x: rect.left + rect.width / 2,
                      y: rect.top + rect.height / 2,
                    });
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                    uiTheme === t.id
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </OriginMenu>
    </div>
  );
};
