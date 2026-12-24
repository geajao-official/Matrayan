import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Play,
  Pause,
  RotateCcw,
  PenTool,
  Sparkles,
  StickyNote,
  Maximize2,
  Minimize2,
  SkipBack,
  Trash2,
} from 'lucide-react';
import { Slide, SlideTransition, SlideTransitionType } from '../types';
import { isDarkHexColor } from '../services/pptxParser';
import { SlideCanvasRenderer } from './SlideCanvasRenderer';
import { soundEffects } from '../services/audio';

export type TransitionOverride = 'original' | SlideTransitionType;

export const TRANSITION_LABELS: Record<TransitionOverride, string> = {
  original: 'Original (PPTX)',
  none: 'None',
  fade: 'Fade',
  push: 'Push',
  wipe: 'Wipe',
  split: 'Split',
  cover: 'Cover',
  uncover: 'Uncover',
  reveal: 'Reveal',
  zoom: 'Zoom',
  dissolve: 'Dissolve',
  circle: 'Circle',
  diamond: 'Diamond',
  blinds: 'Blinds',
  checker: 'Checker',
  plus: 'Plus',
  cut: 'Cut',
  random: 'Random',
};

const RANDOM_POOL: SlideTransitionType[] = [
  'fade',
  'push',
  'wipe',
  'split',
  'cover',
  'zoom',
  'circle',
  'diamond',
  'reveal',
];

export function resolveSlideTransition(
  slide: Slide | undefined,
  override: TransitionOverride,
  seed = 0
): SlideTransition {
  if (override === 'none') {
    return { type: 'none', durationMs: 0 };
  }
  if (override === 'original') {
    if (slide?.transition) return slide.transition;
    return { type: 'fade', durationMs: 520 };
  }
  const type: SlideTransitionType =
    override === 'random' ? RANDOM_POOL[Math.abs(seed) % RANDOM_POOL.length] : override;
  return {
    type,
    dir: type === 'push' || type === 'cover' || type === 'uncover' || type === 'wipe' ? 'l' : undefined,
    durationMs: type === 'cut' ? 10 : 600,
    advanceAfterMs: slide?.transition?.advanceAfterMs,
    advanceOnClick: slide?.transition?.advanceOnClick ?? true,
  };
}

interface MotionSpec {
  initial: Record<string, any>;
  animate: Record<string, any>;
  exit: Record<string, any>;
  durationSec: number;
  ease?: [number, number, number, number] | string;
}

export function getTransitionMotionSpec(
  trans: SlideTransition,
  navDir: 1 | -1
): MotionSpec {
  const dur = Math.max(0.01, Math.min(3.5, (trans.durationMs || 550) / 1000));
  const type = trans.type === 'random' ? RANDOM_POOL[0] : trans.type;
  const dir = trans.dir || 'l';

  if (type === 'none' || type === 'cut') {
    return {
      initial: { opacity: 1 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
      durationSec: 0.01,
    };
  }

  switch (type) {
    case 'fade':
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        durationSec: dur,
        ease: 'easeInOut',
      };
    case 'reveal':
      return {
        initial: { opacity: 0, scale: 1.03, filter: 'blur(6px)' },
        animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
        exit: { opacity: 0, scale: 0.98, filter: 'blur(4px)' },
        durationSec: dur,
        ease: [0.22, 1, 0.36, 1],
      };
    case 'dissolve':
      return {
        initial: { opacity: 0, filter: 'blur(10px) contrast(1.15)' },
        animate: { opacity: 1, filter: 'blur(0px) contrast(1)' },
        exit: { opacity: 0, filter: 'blur(8px)' },
        durationSec: dur,
        ease: 'easeInOut',
      };
    case 'push': {
      const vertical = dir === 'u' || dir === 'd';
      const sign = (dir === 'r' || dir === 'd' ? -1 : 1) * navDir;
      if (vertical) {
        return {
          initial: { y: `${sign * 100}%`, opacity: 1 },
          animate: { y: '0%', opacity: 1 },
          exit: { y: `${-sign * 100}%`, opacity: 1 },
          durationSec: dur,
          ease: [0.22, 1, 0.36, 1],
        };
      }
      return {
        initial: { x: `${sign * 100}%`, opacity: 1 },
        animate: { x: '0%', opacity: 1 },
        exit: { x: `${-sign * 100}%`, opacity: 1 },
        durationSec: dur,
        ease: [0.22, 1, 0.36, 1],
      };
    }
    case 'cover': {
      const sign = (dir === 'r' ? -1 : 1) * navDir;
      return {
        initial: { x: `${sign * 100}%`, zIndex: 2 },
        animate: { x: '0%', zIndex: 2 },
        exit: { opacity: 0.85, scale: 0.97, zIndex: 1 },
        durationSec: dur,
        ease: [0.22, 1, 0.36, 1],
      };
    }
    case 'uncover': {
      const sign = (dir === 'r' ? -1 : 1) * navDir;
      return {
        initial: { opacity: 0.9, scale: 0.97, zIndex: 1 },
        animate: { opacity: 1, scale: 1, zIndex: 1 },
        exit: { x: `${-sign * 100}%`, zIndex: 2 },
        durationSec: dur,
        ease: [0.22, 1, 0.36, 1],
      };
    }
    case 'wipe': {
      const clipFrom =
        dir === 'r'
          ? 'inset(0 100% 0 0)'
          : dir === 'u'
          ? 'inset(100% 0 0 0)'
          : dir === 'd'
          ? 'inset(0 0 100% 0)'
          : navDir === 1
          ? 'inset(0 0 0 100%)'
          : 'inset(0 100% 0 0)';
      return {
        initial: { clipPath: clipFrom, opacity: 1 },
        animate: { clipPath: 'inset(0 0% 0 0%)', opacity: 1 },
        exit: { opacity: 0.9 },
        durationSec: dur,
        ease: [0.25, 0.9, 0.3, 1],
      };
    }
    case 'split': {
      const isHorz = dir === 'horz';
      return {
        initial: {
          clipPath: isHorz ? 'inset(50% 0 50% 0)' : 'inset(0 50% 0 50%)',
          opacity: 1,
        },
        animate: { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 },
        exit: { opacity: 0 },
        durationSec: dur,
        ease: [0.22, 1, 0.36, 1],
      };
    }
    case 'blinds':
      return {
        initial: { clipPath: 'inset(0 0 100% 0)', opacity: 0.4 },
        animate: { clipPath: 'inset(0 0 0% 0)', opacity: 1 },
        exit: { opacity: 0 },
        durationSec: dur,
        ease: 'easeOut',
      };
    case 'checker':
      return {
        initial: { opacity: 0, clipPath: 'inset(0 100% 0 0)', scale: 0.98 },
        animate: { opacity: 1, clipPath: 'inset(0 0% 0 0)', scale: 1 },
        exit: { opacity: 0 },
        durationSec: dur,
        ease: 'easeInOut',
      };
    case 'circle':
      return {
        initial: { clipPath: 'circle(0% at 50% 50%)', opacity: 1 },
        animate: { clipPath: 'circle(78% at 50% 50%)', opacity: 1 },
        exit: { opacity: 0 },
        durationSec: dur,
        ease: [0.22, 1, 0.36, 1],
      };
    case 'diamond':
    case 'plus':
      return {
        initial: {
          clipPath: 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)',
          opacity: 1,
        },
        animate: {
          clipPath: 'polygon(50% -50%, 150% 50%, 50% 150%, -50% 50%)',
          opacity: 1,
        },
        exit: { opacity: 0 },
        durationSec: dur,
        ease: [0.22, 1, 0.36, 1],
      };
    case 'zoom':
      return {
        initial: {
          opacity: 0,
          scale: dir === 'out' ? 1.18 : 0.78,
        },
        animate: { opacity: 1, scale: 1 },
        exit: {
          opacity: 0,
          scale: dir === 'out' ? 0.84 : 1.12,
        },
        durationSec: dur,
        ease: [0.22, 1, 0.36, 1],
      };
    default:
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        durationSec: dur,
        ease: 'easeInOut',
      };
  }
}

const PresentedSlideContent: React.FC<{
  slide: Slide;
  aspectRatio: number;
  viewLayout: 'original' | 'outline';
  deckTitle: string;
  index: number;
  total: number;
}> = ({ slide, aspectRatio, viewLayout, deckTitle, index, total }) => {
  const isDarkSlide = isDarkHexColor(slide.backgroundColor);
  const hasFaithfulLayout =
    viewLayout === 'original' && Boolean(slide.elements && slide.elements.length > 0);

  if (hasFaithfulLayout) {
    return <SlideCanvasRenderer slide={slide} aspectRatio={aspectRatio} />;
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: slide.backgroundColor || '#ffffff',
        backgroundImage: slide.backgroundImage
          ? `url("${slide.backgroundImage}")`
          : slide.backgroundGradient,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        color: isDarkSlide ? '#f8fafc' : '#171717',
      }}
      className="flex flex-col justify-between p-8 sm:p-12 overflow-hidden"
    >
      <div style={{ color: isDarkSlide ? '#f8fafc' : '#171717' }}>
        {slide.subtitle && (
          <div
            className="text-sm font-medium"
            style={{ color: isDarkSlide ? '#cbd5e1' : '#525252' }}
          >
            {slide.subtitle}
          </div>
        )}
        <h1
          className="text-2xl sm:text-4xl font-semibold mt-1 leading-snug font-['Hind_Siliguri']"
          style={{ color: isDarkSlide ? '#ffffff' : '#171717' }}
        >
          {slide.title}
        </h1>
      </div>

      <div className="my-auto flex flex-col gap-4 overflow-y-auto max-h-[68%] py-2">
        <div
          className={`flex flex-col ${
            slide.imageUrls && slide.imageUrls.length > 0 ? 'md:flex-row' : ''
          } items-start gap-6`}
        >
          {(slide.bullets.length > 0 || (slide.tables && slide.tables.length > 0)) && (
            <div className="flex-1 min-w-0 space-y-4">
              {slide.bullets.length > 0 && (
                <ul className="space-y-2.5">
                  {slide.bullets.map((b, bIdx) => (
                    <li
                      key={bIdx}
                      style={{ color: isDarkSlide ? '#f4f4f5' : '#262626' }}
                      className="flex items-start gap-2.5 text-base sm:text-xl leading-relaxed font-['Hind_Siliguri'] whitespace-pre-line"
                    >
                      <span
                        className="w-2 h-2 rounded-full mt-2.5 shrink-0"
                        style={{ backgroundColor: isDarkSlide ? '#a1a1aa' : '#525252' }}
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
              {slide.tables &&
                slide.tables.map((tbl, tIdx) => (
                  <div
                    key={tIdx}
                    className="overflow-x-auto rounded border"
                    style={{
                      borderColor: isDarkSlide ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.2)',
                    }}
                  >
                    <table
                      className="w-full text-sm border-collapse font-['Hind_Siliguri']"
                      style={{ color: isDarkSlide ? '#f8fafc' : '#171717' }}
                    >
                      <tbody>
                        {tbl.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            style={{
                              backgroundColor:
                                rIdx === 0
                                  ? isDarkSlide
                                    ? 'rgba(255,255,255,0.14)'
                                    : '#f5f5f5'
                                  : 'transparent',
                              borderTop:
                                rIdx > 0
                                  ? `1px solid ${
                                      isDarkSlide ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.12)'
                                    }`
                                  : undefined,
                              fontWeight: rIdx === 0 ? 600 : 400,
                            }}
                          >
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-1.5 align-top">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
            </div>
          )}

          {slide.imageUrls && slide.imageUrls.length > 0 && (
            <div className="w-full md:w-2/5 flex flex-wrap gap-2 justify-center items-center shrink-0">
              {slide.imageUrls.map((imgUrl, i) => (
                <img
                  key={i}
                  src={imgUrl}
                  alt=""
                  className="object-contain rounded max-h-72 max-w-full"
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        className="flex items-center justify-between text-xs pt-3 border-t"
        style={{
          color: isDarkSlide ? '#a1a1aa' : '#737373',
          borderColor: isDarkSlide ? 'rgba(255,255,255,0.15)' : '#e5e5e5',
        }}
      >
        <span className="truncate">{deckTitle}</span>
        <span className="tabular-nums shrink-0">
          Slide {index + 1} of {total}
        </span>
      </div>
    </div>
  );
};

interface SlideTransitionPresenterProps {
  slides: Slide[];
  deckTitle: string;
  aspectRatio: number;
  initialIndex: number;
  viewLayout: 'original' | 'outline';
  transitionOverride: TransitionOverride;
  onTransitionOverrideChange: (val: TransitionOverride) => void;
  onIndexChange: (idx: number) => void;
  onExit: () => void;
}

export const SlideTransitionPresenter: React.FC<SlideTransitionPresenterProps> = ({
  slides,
  deckTitle,
  aspectRatio,
  initialIndex,
  viewLayout,
  transitionOverride,
  onTransitionOverrideChange,
  onIndexChange,
  onExit,
}) => {
  const [activeIndex, setActiveIndex] = useState(
    Math.max(0, Math.min(slides.length - 1, initialIndex))
  );
  const [navDir, setNavDir] = useState<1 | -1>(1);
  const [replayNonce, setReplayNonce] = useState(0);
  const [isAutoPlay, setIsAutoPlay] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [pauseScreen, setPauseScreen] = useState<'none' | 'black' | 'white'>('none');
  const [showNotes, setShowNotes] = useState(false);
  const [isMarkupActive, setIsMarkupActive] = useState(false);
  const [slideTool, setSlideTool] = useState<'pen' | 'laser'>('pen');
  const [markupColor, setMarkupColor] = useState('#dc2626');
  const [showControls, setShowControls] = useState(true);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);

  const activeSlide = slides[activeIndex];
  const effectiveTransition = resolveSlideTransition(
    activeSlide,
    transitionOverride,
    activeIndex + replayNonce
  );
  const motionSpec = getTransitionMotionSpec(effectiveTransition, navDir);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const goToIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(slides.length - 1, nextIdx));
      if (clamped === activeIndex) return;
      setPauseScreen('none');
      setNavDir(clamped > activeIndex ? 1 : -1);
      setActiveIndex(clamped);
      onIndexChange(clamped);
      clearCanvas();
      soundEffects.playPageFlip();
    },
    [activeIndex, slides.length, onIndexChange, clearCanvas]
  );

  const handleNext = useCallback(() => {
    if (pauseScreen !== 'none') {
      setPauseScreen('none');
      return;
    }
    if (activeIndex < slides.length - 1) goToIndex(activeIndex + 1);
  }, [activeIndex, slides.length, goToIndex, pauseScreen]);

  const handlePrev = useCallback(() => {
    if (pauseScreen !== 'none') {
      setPauseScreen('none');
      return;
    }
    if (activeIndex > 0) goToIndex(activeIndex - 1);
  }, [activeIndex, goToIndex, pauseScreen]);

  const handleReplay = useCallback(() => {
    setPauseScreen('none');
    setReplayNonce((n) => n + 1);
    soundEffects.playClick(640);
  }, []);

  // Attempt native fullscreen on mount so slideshow covers the whole screen cleanly
  useEffect(() => {
    const el = stageRef.current;
    if (el && typeof el.requestFullscreen === 'function' && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {
        // Fallback overlay mode still fills the viewport
      });
    }
    const onFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {
          // ignore
        });
      }
    };
  }, []);

  const toggleNativeFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {
        // ignore
      });
    } else if (stageRef.current?.requestFullscreen) {
      stageRef.current.requestFullscreen().catch(() => {
        // ignore
      });
    }
  };

  // Auto-hide controls gently when mouse is idle
  const bumpControls = useCallback(() => {
    setShowControls(true);
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      if (!isMarkupActive && !showNotes) setShowControls(false);
    }, 3200);
  }, [isMarkupActive, showNotes]);

  useEffect(() => {
    bumpControls();
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, [bumpControls]);

  // Keyboard slideshow shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'SELECT' || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape') onExit();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown' || e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'Home') {
        e.preventDefault();
        goToIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        goToIndex(slides.length - 1);
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        setPauseScreen((p) => (p === 'black' ? 'none' : 'black'));
      } else if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setPauseScreen((p) => (p === 'white' ? 'none' : 'white'));
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReplay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, goToIndex, slides.length, onExit, handleReplay]);

  // Auto-play timer (uses slide's embedded advTm if present, otherwise 5s)
  useEffect(() => {
    if (!isAutoPlay || pauseScreen !== 'none') return;
    if (activeIndex >= slides.length - 1) {
      setIsAutoPlay(false);
      return;
    }
    const waitMs =
      activeSlide?.transition?.advanceAfterMs !== undefined &&
      activeSlide.transition.advanceAfterMs >= 500
        ? activeSlide.transition.advanceAfterMs
        : 5000;
    const t = window.setTimeout(() => {
      goToIndex(activeIndex + 1);
    }, waitMs);
    return () => window.clearTimeout(t);
  }, [isAutoPlay, activeIndex, slides.length, activeSlide, goToIndex, pauseScreen]);

  // Markup canvas helpers
  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isMarkupActive) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const canvas = canvasRef.current;
    const pt = getPoint(e);
    if (!canvas || !pt) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    isDrawingRef.current = true;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.strokeStyle = slideTool === 'laser' ? '#dc2626' : markupColor;
      ctx.lineWidth = slideTool === 'laser' ? 8 : 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = slideTool === 'laser' ? '#ef4444' : 'transparent';
      ctx.shadowBlur = slideTool === 'laser' ? 14 : 0;
      ctx.lineTo(pt.x + 0.01, pt.y);
      ctx.stroke();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !isMarkupActive) return;
    const canvas = canvasRef.current;
    const pt = getPoint(e);
    if (!canvas || !pt) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMarkupActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.2) handlePrev();
    else handleNext();
  };

  if (!activeSlide) return null;

  const slideKey = `${activeSlide.id}_${activeIndex}_${replayNonce}`;
  const isPopLayout =
    effectiveTransition.type === 'push' ||
    effectiveTransition.type === 'cover' ||
    effectiveTransition.type === 'uncover';

  return (
    <div
      ref={stageRef}
      onMouseMove={bumpControls}
      onTouchStart={bumpControls}
      className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center overflow-hidden select-none"
      style={{ backgroundColor: pauseScreen === 'white' ? '#ffffff' : '#000000' }}
    >
      {/* Active Slide Viewport (maintains exact aspect ratio) */}
      <div
        onClick={handleStageClick}
        style={{
          aspectRatio: String(aspectRatio),
          width: '100%',
          maxWidth: `min(100vw, calc(100vh * ${aspectRatio}))`,
          maxHeight: `min(100vh, calc(100vw / ${aspectRatio}))`,
        }}
        className={`relative overflow-hidden shadow-2xl ${
          isMarkupActive ? 'cursor-crosshair' : 'cursor-pointer'
        }`}
      >
        <AnimatePresence mode={isPopLayout ? 'sync' : 'wait'} initial={true}>
          <motion.div
            key={slideKey}
            initial={motionSpec.initial}
            animate={motionSpec.animate}
            exit={motionSpec.exit}
            transition={{
              duration: motionSpec.durationSec,
              ease: motionSpec.ease as any,
            }}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              willChange: 'transform, opacity, clip-path',
            }}
          >
            <PresentedSlideContent
              slide={activeSlide}
              aspectRatio={aspectRatio}
              viewLayout={viewLayout}
              deckTitle={deckTitle}
              index={activeIndex}
              total={slides.length}
            />
          </motion.div>
        </AnimatePresence>

        {/* Live Annotation Overlay */}
        <canvas
          ref={canvasRef}
          width={1920}
          height={1080}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`absolute inset-0 w-full h-full z-20 touch-canvas ${
            isMarkupActive ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
          }`}
        />

        {/* Black/White Screen Pause Overlay */}
        {pauseScreen !== 'none' && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setPauseScreen('none');
            }}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 30,
              backgroundColor: pauseScreen === 'white' ? '#ffffff' : '#000000',
            }}
            className="flex items-center justify-center cursor-pointer"
          >
            <span
              style={{ color: pauseScreen === 'white' ? '#737373' : '#525252' }}
              className="text-xs font-medium"
            >
              Click or press any key to resume slideshow
            </span>
          </div>
        )}
      </div>

      {/* Speaker Notes Popover */}
      {showNotes && activeSlide.notes && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.94)', color: '#f8fafc' }}
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[90vw] max-w-2xl max-h-44 overflow-y-auto rounded-xl border border-white/20 px-4 py-3 text-xs leading-relaxed whitespace-pre-line font-['Hind_Siliguri'] shadow-2xl"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-white">Speaker Notes</span>
            <button
              type="button"
              onClick={() => setShowNotes(false)}
              className="text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {activeSlide.notes}
        </div>
      )}

      {/* Floating Presentation Control Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.88)',
          color: '#f8fafc',
          opacity: showControls ? 1 : 0,
          pointerEvents: showControls ? 'auto' : 'none',
          transition: 'opacity 220ms ease',
        }}
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-full border border-white/15 backdrop-blur-md shadow-2xl max-w-[96vw]"
      >
        <button
          type="button"
          onClick={() => goToIndex(0)}
          disabled={activeIndex === 0}
          className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-35 cursor-pointer"
          title="Start from Slide 1 (Home)"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handlePrev}
          disabled={activeIndex === 0}
          className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-35 cursor-pointer"
          title="Previous Slide (←)"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <span className="px-2 text-xs font-mono tabular-nums text-white whitespace-nowrap">
          {activeIndex + 1} / {slides.length}
        </span>

        <button
          type="button"
          onClick={handleNext}
          disabled={activeIndex >= slides.length - 1}
          className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-35 cursor-pointer"
          title="Next Slide (→ / Space)"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <div className="w-px h-4 bg-white/20 mx-0.5" />

        <button
          type="button"
          onClick={handleReplay}
          className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
          title="Replay slide transition (R)"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <select
          value={transitionOverride}
          onChange={(e) => {
            const nextVal = e.target.value as TransitionOverride;
            onTransitionOverrideChange(nextVal);
            setReplayNonce((n) => n + 1);
          }}
          style={{ backgroundColor: 'rgba(30,41,59,0.95)', color: '#f8fafc', borderColor: 'rgba(255,255,255,0.2)' }}
          className="text-xs rounded-full border px-2 py-1 focus:outline-none cursor-pointer"
          title="Slide transition style"
        >
          {(Object.keys(TRANSITION_LABELS) as TransitionOverride[]).map((key) => (
            <option key={key} value={key}>
              {TRANSITION_LABELS[key]}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
            soundEffects.playToggle(!isAutoPlay);
            setIsAutoPlay((p) => !p);
          }}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer transition ${
            isAutoPlay ? 'bg-emerald-500 text-white' : 'hover:bg-white/15 text-slate-100'
          }`}
          title="Auto-advance slideshow"
        >
          {isAutoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">Auto</span>
        </button>

        <div className="w-px h-4 bg-white/20 mx-0.5" />

        <button
          type="button"
          onClick={() => {
            soundEffects.playToggle(!isMarkupActive);
            setIsMarkupActive((p) => !p);
          }}
          className={`p-1.5 rounded-full cursor-pointer transition ${
            isMarkupActive ? 'bg-white text-slate-900' : 'hover:bg-white/15 text-white'
          }`}
          title="Draw on slide"
        >
          <PenTool className="w-3.5 h-3.5" />
        </button>

        {isMarkupActive && (
          <>
            <button
              type="button"
              onClick={() => setSlideTool((t) => (t === 'pen' ? 'laser' : 'pen'))}
              className={`p-1.5 rounded-full cursor-pointer ${
                slideTool === 'laser' ? 'bg-red-500 text-white' : 'hover:bg-white/15 text-white'
              }`}
              title="Laser glow pen"
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>
            {['#dc2626', '#facc15', '#38bdf8', '#4ade80', '#ffffff'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setMarkupColor(c)}
                className={`w-3.5 h-3.5 rounded-full border border-white/40 cursor-pointer ${
                  markupColor === c ? 'ring-2 ring-white ring-offset-1 ring-offset-slate-900' : ''
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <button
              type="button"
              onClick={clearCanvas}
              className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
              title="Clear drawings"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {activeSlide.notes && (
          <button
            type="button"
            onClick={() => setShowNotes((n) => !n)}
            className={`p-1.5 rounded-full cursor-pointer ${
              showNotes ? 'bg-white text-slate-900' : 'hover:bg-white/15 text-white'
            }`}
            title="Speaker Notes"
          >
            <StickyNote className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setPauseScreen((p) => (p === 'black' ? 'none' : 'black'))}
          className={`px-2 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
            pauseScreen === 'black' ? 'bg-white text-slate-900' : 'hover:bg-white/15 text-slate-200'
          }`}
          title="Black screen pause (B)"
        >
          B
        </button>

        <button
          type="button"
          onClick={toggleNativeFullscreen}
          className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
          title={isNativeFullscreen ? 'Exit monitor fullscreen' : 'Fill entire monitor'}
        >
          {isNativeFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
          title="Exit Slideshow (Esc)"
        >
          <X className="w-3.5 h-3.5" />
          <span>Exit</span>
        </button>
      </div>

      {/* Subtle clickable slide progress bar at bottom edge */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="fixed bottom-0 inset-x-0 h-1.5 bg-white/10 flex z-30 cursor-pointer"
      >
        {slides.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => goToIndex(i)}
            title={`Go to Slide ${i + 1}: ${s.title}`}
            className="flex-1 h-full transition-colors cursor-pointer"
            style={{
              backgroundColor:
                i <= activeIndex ? 'rgba(16, 185, 129, 0.9)' : 'transparent',
            }}
          />
        ))}
      </div>
    </div>
  );
};
