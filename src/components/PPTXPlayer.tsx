import React, { useState, useEffect, useRef, useCallback } from 'react';
import { SlideDeck, Slide } from '../types';
import {
  Presentation,
  Play,
  Pause,
  PenTool,
  Sparkles,
  Send,
  Columns,
  Upload,
  Clock,
  AlertCircle,
  StickyNote,
  HardDrive,
  FolderOpen,
  X,
  ExternalLink,
  LayoutTemplate,
  AlignLeft,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEffects } from '../services/audio';
import { parsePPTXFile, isDarkHexColor } from '../services/pptxParser';
import { offlineLibrary } from '../services/offlineLibrary';
import { HoldToDeleteButton } from './ui/HoldToDeleteButton';
import { UploadMorphButton, UploadMorphPhase } from './ui/UploadMorphButton';
import { SlideCanvasRenderer } from './SlideCanvasRenderer';
import {
  SlideTransitionPresenter,
  TRANSITION_LABELS,
  TransitionOverride,
  getTransitionMotionSpec,
  resolveSlideTransition,
} from './SlideTransitionPresenter';

interface ScannedPresentation {
  name: string;
  path: string;
  size: number;
  getFile: () => Promise<File>;
}

const PRESENTATION_EXT_RE = /\.(pptx|ppsx|potx|pptm|ppsm|potm)$/i;
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '$recycle.bin',
  'system volume information',
  'windows',
  'program files',
  'program files (x86)',
  'appdata',
  '.cache',
  '__macosx',
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface PPTXPlayerProps {
  onSendToWhiteboard: (title: string, content: string) => void;
  onOpenSplitScreen: () => void;
  hideToolbar?: boolean;
}

const ACCEPTED_PRESENTATION_FORMATS = '.pptx,.ppsx,.potx,.pptm,.ppsm,.potm,.ppt';

interface SlideCardProps {
  slide: Slide;
  index: number;
  total: number;
  deckTitle: string;
  aspectRatio: number;
  viewLayout: 'original' | 'outline';
  transitionOverride: TransitionOverride;
  showNotes: boolean;
  isMarkupActive: boolean;
  slideTool: 'pen' | 'laser';
  markupColor: string;
  clearVersion: number;
  onPresentFromHere: (index: number) => void;
  onVisible: (index: number) => void;
  registerEl: (index: number, el: HTMLDivElement | null) => void;
}

const ScrollableSlideCard: React.FC<SlideCardProps> = ({
  slide,
  index,
  total,
  deckTitle,
  aspectRatio,
  viewLayout,
  transitionOverride,
  showNotes,
  isMarkupActive,
  slideTool,
  markupColor,
  clearVersion,
  onPresentFromHere,
  onVisible,
  registerEl,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const [previewNonce, setPreviewNonce] = useState(0);

  useEffect(() => {
    registerEl(index, cardRef.current);
    return () => registerEl(index, null);
  }, [index, registerEl]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onVisible(index);
      },
      { threshold: 0.5 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [index, onVisible]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }, [clearVersion]);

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
      ctx.lineWidth = slideTool === 'laser' ? 7 : 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = slideTool === 'laser' ? '#ef4444' : 'transparent';
      ctx.shadowBlur = slideTool === 'laser' ? 12 : 0;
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

  const isDarkSlide = Boolean(slide.backgroundColor && isDarkHexColor(slide.backgroundColor));
  const hasFaithfulLayout =
    viewLayout === 'original' && Boolean(slide.elements && slide.elements.length > 0);
  const resolvedTrans = resolveSlideTransition(slide, transitionOverride, index);
  const previewMotion = previewNonce > 0 ? getTransitionMotionSpec(resolvedTrans, 1) : null;

  return (
    <div ref={cardRef} className="w-full max-w-5xl shrink-0 space-y-2">
      <div
        style={{
          aspectRatio: String(aspectRatio),
          backgroundColor: slide.backgroundColor || '#ffffff',
          backgroundImage: hasFaithfulLayout
            ? undefined
            : slide.backgroundImage
            ? `url("${slide.backgroundImage}")`
            : slide.backgroundGradient,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
        className={`relative w-full rounded-lg overflow-hidden border shadow-sm group ${
          hasFaithfulLayout
            ? 'border-neutral-300'
            : `flex flex-col justify-between p-7 sm:p-10 ${
                isDarkSlide
                  ? 'border-neutral-800 text-white'
                  : 'border-neutral-300 text-neutral-900'
              }`
        }`}
      >
        {hasFaithfulLayout ? (
          <>
            <motion.div
              key={previewNonce}
              initial={previewMotion ? previewMotion.initial : false}
              animate={previewMotion ? previewMotion.animate : undefined}
              transition={
                previewMotion
                  ? { duration: previewMotion.durationSec, ease: previewMotion.ease as any }
                  : undefined
              }
              className="w-full h-full"
            >
              <SlideCanvasRenderer slide={slide} aspectRatio={aspectRatio} />
            </motion.div>
            <div className="absolute bottom-1.5 right-2 z-10 flex items-center gap-1">
              {resolvedTrans.type !== 'none' && (
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playClick(620);
                    setPreviewNonce((n) => n + 1);
                  }}
                  title="Preview slide transition"
                  className="px-1.5 py-0.5 rounded bg-neutral-900/60 hover:bg-neutral-900/85 text-white text-[10px] cursor-pointer transition"
                >
                  {TRANSITION_LABELS[resolvedTrans.type]} · {(resolvedTrans.durationMs / 1000).toFixed(1)}s
                </button>
              )}
              <button
                type="button"
                onClick={() => onPresentFromHere(index)}
                title="Present from this slide"
                className="px-1.5 py-0.5 rounded bg-neutral-900/60 hover:bg-emerald-600 text-white text-[10px] cursor-pointer opacity-0 group-hover:opacity-100 transition flex items-center gap-1"
              >
                <Play className="w-2.5 h-2.5" />
                <span>Present</span>
              </button>
              <div className="px-1.5 py-0.5 rounded bg-neutral-900/55 text-white text-[10px] tabular-nums pointer-events-none">
                {index + 1} / {total}
              </div>
            </div>
          </>
        ) : (
        <>
        <div
          className="relative z-10"
          style={{ color: isDarkSlide ? '#ffffff' : '#171717' }}
        >
          {slide.subtitle && (
            <span
              className="text-xs font-medium"
              style={{ color: isDarkSlide ? '#d4d4d8' : '#525252' }}
            >
              {slide.subtitle}
            </span>
          )}
          <h1
            className="text-xl sm:text-3xl font-semibold mt-1 leading-snug font-['Hind_Siliguri']"
            style={{ color: isDarkSlide ? '#ffffff' : '#171717' }}
          >
            {slide.title}
          </h1>
        </div>

        <div className="relative z-10 my-auto flex flex-col gap-4 overflow-y-auto max-h-[68%] py-2">
          <div
            className={`flex flex-col ${
              slide.imageUrls && slide.imageUrls.length > 0 ? 'md:flex-row' : ''
            } items-start gap-6`}
          >
            {(slide.bullets.length > 0 || (slide.tables && slide.tables.length > 0)) && (
              <div className="flex-1 min-w-0 space-y-4">
                {slide.bullets.length > 0 && (
                  <ul className="space-y-2">
                    {slide.bullets.map((b, bIdx) => (
                      <li
                        key={bIdx}
                        style={{ color: isDarkSlide ? '#f4f4f5' : '#262626' }}
                        className="flex items-start gap-2.5 text-sm sm:text-base leading-relaxed font-['Hind_Siliguri'] whitespace-pre-line"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full mt-2.5 shrink-0"
                          style={{ backgroundColor: isDarkSlide ? '#a1a1aa' : '#737373' }}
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
                        className="w-full text-xs border-collapse font-['Hind_Siliguri']"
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
                                <td key={cIdx} className="px-2.5 py-1.5 align-top">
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
              <div
                className={`w-full ${
                  slide.bullets.length > 0 || (slide.tables && slide.tables.length > 0)
                    ? 'md:w-2/5'
                    : 'grid grid-cols-1 sm:grid-cols-2'
                } flex flex-wrap gap-2 justify-center items-center shrink-0`}
              >
                {slide.imageUrls.map((imgUrl, i) => (
                  <img
                    key={i}
                    src={imgUrl}
                    alt={`Slide visual ${i + 1}`}
                    className={`object-contain rounded border ${
                      isDarkSlide
                        ? 'border-white/20 bg-white/5'
                        : 'border-neutral-200 bg-neutral-50'
                    } ${
                      slide.imageUrls!.length === 1 && slide.bullets.length === 0
                        ? 'max-h-96 w-full'
                        : 'max-h-56 max-w-full'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          className="relative z-10 flex items-center justify-between text-xs pt-3 border-t"
          style={{
            color: isDarkSlide ? '#a1a1aa' : '#737373',
            borderColor: isDarkSlide ? 'rgba(255,255,255,0.15)' : '#e5e5e5',
          }}
        >
          <span className="truncate">{deckTitle}</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onPresentFromHere(index)}
              className="opacity-0 group-hover:opacity-100 px-1.5 py-0.5 rounded bg-neutral-900/75 hover:bg-emerald-600 text-white text-[10px] cursor-pointer transition flex items-center gap-1"
            >
              <Play className="w-2.5 h-2.5" />
              <span>Present</span>
            </button>
            <span className="tabular-nums">
              Slide {index + 1} of {total}
            </span>
          </div>
        </div>
        </>
        )}

        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`absolute inset-0 w-full h-full z-20 touch-canvas ${
            isMarkupActive ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
          }`}
        />
      </div>

      {showNotes && slide.notes && (
        <div className="bg-white border border-neutral-200 rounded-md px-4 py-2.5 text-xs text-neutral-700 leading-relaxed whitespace-pre-line font-['Hind_Siliguri']">
          <span className="font-semibold text-neutral-900 mr-1.5">Notes:</span>
          {slide.notes}
        </div>
      )}
    </div>
  );
};

export const PPTXPlayer: React.FC<PPTXPlayerProps> = ({
  onSendToWhiteboard,
  onOpenSplitScreen,
  hideToolbar = false,
}) => {
  const [uploadedDecks, setUploadedDecks] = useState<SlideDeck[]>([]);
  const [selectedDeck, setSelectedDeck] = useState<SlideDeck | null>(null);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isFullscreenPresentation, setIsFullscreenPresentation] = useState(false);
  const [uploadPhase, setUploadPhase] = useState<UploadMorphPhase>('idle');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [clearVersion, setClearVersion] = useState(0);
  const [viewLayout, setViewLayout] = useState<'original' | 'outline'>('original');
  const [transitionOverride, setTransitionOverride] = useState<TransitionOverride>('original');
  const [legacyMissingRaw, setLegacyMissingRaw] = useState(false);
  const [presentStartIndex, setPresentStartIndex] = useState(0);
  const [pptStatus, setPptStatus] = useState<'unknown' | 'installed' | 'missing' | 'web'>('web');
  const [lastRawFile, setLastRawFile] = useState<{ file?: File; filePath?: string; fileName: string } | null>(null);
  const [pptNotice, setPptNotice] = useState<string | null>(null);

  const [isSlideMarkupActive, setIsSlideMarkupActive] = useState(false);
  const [slideTool, setSlideTool] = useState<'pen' | 'laser'>('pen');
  const [markupColor, setMarkupColor] = useState('#dc2626');

  const slideElsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const sessionFilesRef = useRef<Map<string, File>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const dragCounterRef = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);

  const [isScanningDrive, setIsScanningDrive] = useState(false);
  const [scannedCount, setScannedCount] = useState(0);
  const [scannedFiles, setScannedFiles] = useState<ScannedPresentation[]>([]);
  const [showScanDrawer, setShowScanDrawer] = useState(false);
  const [scanLabel, setScanLabel] = useState('');

  const [lectureSeconds, setLectureSeconds] = useState(0);
  const [isLectureTimerRunning, setIsLectureTimerRunning] = useState(false);

  const isDesktop = typeof window !== 'undefined' && Boolean(window.desktopApp?.isDesktop);

  const showNotice = useCallback((msg: string) => {
    setPptNotice(msg);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setPptNotice(null);
      noticeTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isDesktop || !window.desktopApp?.checkPowerPoint) {
      setPptStatus('web');
      return;
    }
    setPptStatus('unknown');
    window.desktopApp
      .checkPowerPoint()
      .then((res) => setPptStatus(res?.available ? 'installed' : 'missing'))
      .catch(() => setPptStatus('missing'));
  }, [isDesktop]);

  const registerEl = useCallback((idx: number, el: HTMLDivElement | null) => {
    if (el) slideElsRef.current.set(idx, el);
    else slideElsRef.current.delete(idx);
  }, []);

  useEffect(() => {
    offlineLibrary.getAllUploadedDecks().then((decks) => {
      setUploadedDecks(decks);
      if (decks.length > 0) {
        setSelectedDeck((prev) => prev || decks[0]);
      }
    });
  }, []);

  useEffect(() => {
    if (!isLectureTimerRunning) return;
    const interval = window.setInterval(() => {
      setLectureSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isLectureTimerRunning]);

  const currentSlide: Slide | undefined = selectedDeck?.slides[currentSlideIndex];

  const scrollToSlide = (idx: number) => {
    const el = slideElsRef.current.get(idx);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setCurrentSlideIndex(idx);
    soundEffects.playPageFlip();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreenPresentation) {
        setIsFullscreenPresentation(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreenPresentation]);

  const handleCustomPPTXUpload = async (file: File, sourceFilePath?: string) => {
    setUploadPhase('uploading');
    setUploadProgress(15);
    setUploadError(null);
    setLastRawFile({ file, filePath: sourceFilePath, fileName: file.name });
    try {
      await new Promise((r) => window.setTimeout(r, 120));
      setUploadProgress(48);
      const parsedDeck = await parsePPTXFile(file);
      if (sourceFilePath) {
        parsedDeck.sourceFilePath = sourceFilePath;
      }
      setUploadProgress(82);
      sessionFilesRef.current.set(parsedDeck.id, file);
      await offlineLibrary.saveUploadedDeck(parsedDeck, file);
      setUploadProgress(100);
      await new Promise((r) => window.setTimeout(r, 180));
      setUploadedDecks((prev) => [parsedDeck, ...prev]);
      setSelectedDeck(parsedDeck);
      setViewLayout('original');
      setCurrentSlideIndex(0);
      setClearVersion((v) => v + 1);
      setUploadPhase('done');
      soundEffects.playWinnerChime();
    } catch (err: any) {
      soundEffects.playError();
      setUploadPhase('idle');
      setUploadProgress(0);
      setUploadError(err?.message || 'Unable to read presentation file.');
    }
  };

  // Pick presentation file using native Electron dialog when available so Microsoft PowerPoint gets the real path on disk
  const handlePickPresentation = async () => {
    if (isDesktop && window.desktopApp?.pickPowerPointFile && window.desktopApp?.readPresentationFile) {
      const picked = await window.desktopApp.pickPowerPointFile();
      if (!picked) return;
      const lower = picked.fileName.toLowerCase();
      if (/\.(ppt|pps|pot)$/i.test(lower)) {
        setLastRawFile({ filePath: picked.filePath, fileName: picked.fileName });
        setUploadError(
          `Legacy binary "${picked.fileName}" can be opened directly in Microsoft PowerPoint.`
        );
        if (window.desktopApp.openInPowerPoint) {
          const res = await window.desktopApp.openInPowerPoint({
            filePath: picked.filePath,
            fileName: picked.fileName,
          });
          if (res.ok) {
            soundEffects.playWinnerChime();
            showNotice(
              res.mode === 'powerpoint'
                ? 'Opened in Microsoft PowerPoint'
                : 'Opened in default presentation app'
            );
          }
        }
        return;
      }
      const data = await window.desktopApp.readPresentationFile(picked.filePath);
      if (data?.bytes) {
        const file = new File([data.bytes], picked.fileName, {
          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        });
        await handleCustomPPTXUpload(file, picked.filePath);
        return;
      }
    }
    fileInputRef.current?.click();
  };

  // Launch the active or last selected presentation directly in Microsoft PowerPoint
  const handleOpenInPowerPoint = async (startSlideShow = false) => {
    soundEffects.playClick(660);
    const targetDeck = selectedDeck;
    const rawFromSession = targetDeck ? sessionFilesRef.current.get(targetDeck.id) : undefined;
    const rawFromDb =
      !rawFromSession && targetDeck ? await offlineLibrary.getUploadedDeckFile(targetDeck.id) : null;
    const effectiveFile = rawFromSession || rawFromDb || lastRawFile?.file;
    const effectivePath = targetDeck?.sourceFilePath || lastRawFile?.filePath;
    const effectiveName =
      targetDeck?.fileName ||
      effectiveFile?.name ||
      lastRawFile?.fileName ||
      `${targetDeck?.title || 'presentation'}.pptx`;

    if (isDesktop && window.desktopApp?.openInPowerPoint) {
      let bytes: ArrayBuffer | undefined;
      if (!effectivePath && effectiveFile) {
        bytes = await effectiveFile.arrayBuffer();
      }
      if (!effectivePath && !bytes) {
        showNotice('Re-upload this presentation once to open it in Microsoft PowerPoint.');
        return;
      }
      const res = await window.desktopApp.openInPowerPoint({
        filePath: effectivePath,
        fileName: effectiveName,
        bytes,
        startSlideShow,
      });
      if (res?.ok) {
        soundEffects.playWinnerChime();
        showNotice(
          res.mode === 'powerpoint'
            ? startSlideShow
              ? 'Started Microsoft PowerPoint Slideshow'
              : 'Opened in Microsoft PowerPoint'
            : 'Opened in default presentation app'
        );
      } else {
        soundEffects.playError();
        setUploadError(
          res?.error ||
            'Microsoft PowerPoint was not found on this PC. Please install Office or open the file manually.'
        );
      }
      return;
    }

    // Web preview fallback: download the original .pptx file so user can open in Microsoft PowerPoint
    if (effectiveFile) {
      const url = URL.createObjectURL(effectiveFile);
      const a = document.createElement('a');
      a.href = url;
      a.download = effectiveName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showNotice('Downloaded .pptx — direct PowerPoint launch works inside the Windows app.');
    } else {
      showNotice('Direct Microsoft PowerPoint launch is available in the installed Windows app.');
    }
  };

  // Auto-upgrade legacy saved decks (layoutVersion < 2) when raw file is available in IndexedDB
  useEffect(() => {
    if (!selectedDeck || selectedDeck.layoutVersion === 2) {
      setLegacyMissingRaw(false);
      return;
    }
    let cancelled = false;
    offlineLibrary.getUploadedDeckFile(selectedDeck.id).then(async (rawFile) => {
      if (cancelled) return;
      if (!rawFile) {
        setLegacyMissingRaw(true);
        return;
      }
      setLegacyMissingRaw(false);
      try {
        const reparsed = await parsePPTXFile(rawFile);
        if (cancelled) return;
        const upgraded: SlideDeck = {
          ...reparsed,
          id: selectedDeck.id,
          sourceFilePath: selectedDeck.sourceFilePath,
        };
        await offlineLibrary.saveUploadedDeck(upgraded);
        setUploadedDecks((prev) => prev.map((d) => (d.id === upgraded.id ? upgraded : d)));
        setSelectedDeck(upgraded);
      } catch {
        setLegacyMissingRaw(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedDeck]);

  // Fast parallel recursive scan of any internal or external drive/folder
  const handleScanDrive = async () => {
    soundEffects.playClick(640);
    setUploadError(null);

    const picker = (window as any).showDirectoryPicker;
    if (typeof picker !== 'function') {
      folderInputRef.current?.click();
      return;
    }

    let dirHandle: any;
    try {
      dirHandle = await picker({ mode: 'read' });
    } catch (err: any) {
      // User cancelled or blocked by sandbox iframe — fallback to webkitdirectory input
      if (err?.name === 'AbortError') return;
      folderInputRef.current?.click();
      return;
    }

    setScanLabel(dirHandle.name || 'Drive');
    setScannedFiles([]);
    setScannedCount(0);
    setIsScanningDrive(true);
    setShowScanDrawer(true);

    const found: ScannedPresentation[] = [];
    let visited = 0;
    const queue: { handle: any; prefix: string; depth: number }[] = [
      { handle: dirHandle, prefix: dirHandle.name || '', depth: 0 },
    ];
    const MAX_DEPTH = 8;
    const BATCH = 6;

    try {
      while (queue.length > 0) {
        const batch = queue.splice(0, BATCH);
        await Promise.all(
          batch.map(async ({ handle, prefix, depth }) => {
            try {
              for await (const entry of handle.values()) {
                visited += 1;
                if (visited % 40 === 0) setScannedCount(visited);
                const lower = (entry.name || '').toLowerCase();
                if (entry.kind === 'directory') {
                  if (depth < MAX_DEPTH && !SKIP_DIRS.has(lower) && !lower.startsWith('.')) {
                    queue.push({
                      handle: entry,
                      prefix: prefix ? `${prefix}/${entry.name}` : entry.name,
                      depth: depth + 1,
                    });
                  }
                } else if (entry.kind === 'file' && PRESENTATION_EXT_RE.test(entry.name)) {
                  const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
                  let size = 0;
                  try {
                    const f = await entry.getFile();
                    size = f.size;
                  } catch {
                    // ignore unreadable metadata
                  }
                  found.push({
                    name: entry.name,
                    path: fullPath,
                    size,
                    getFile: () => entry.getFile(),
                  });
                }
              }
            } catch {
              // skip protected subdirectories silently
            }
          })
        );
        // Stream discoveries live into UI as scan progresses
        if (found.length > 0) {
          setScannedFiles([...found]);
        }
      }
      setScannedCount(visited);
      setScannedFiles(found);
      if (found.length > 0) soundEffects.playWinnerChime();
    } finally {
      setIsScanningDrive(false);
    }
  };

  const handleFolderFallbackChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setIsScanningDrive(true);
    setShowScanDrawer(true);
    const matches: ScannedPresentation[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (PRESENTATION_EXT_RE.test(f.name)) {
        matches.push({
          name: f.name,
          path: (f as any).webkitRelativePath || f.name,
          size: f.size,
          getFile: async () => f,
        });
      }
    }
    setScanLabel('Selected Drive / Folder');
    setScannedCount(fileList.length);
    setScannedFiles(matches);
    setIsScanningDrive(false);
    if (matches.length > 0) soundEffects.playWinnerChime();
    e.target.value = '';
  };

  const handleDeleteCurrentDeck = async () => {
    if (!selectedDeck) return;
    await offlineLibrary.deleteUploadedDeck(selectedDeck.id);
    const remaining = uploadedDecks.filter((d) => d.id !== selectedDeck.id);
    setUploadedDecks(remaining);
    setSelectedDeck(remaining[0] || null);
    setCurrentSlideIndex(0);
    setClearVersion((v) => v + 1);
  };

  const handleSendToBoard = () => {
    if (!currentSlide) return;
    soundEffects.playWinnerChime();
    const parts: string[] = [];
    if (currentSlide.subtitle) parts.push(currentSlide.subtitle);
    if (currentSlide.bullets.length > 0) parts.push(currentSlide.bullets.join('\n'));
    if (currentSlide.tables && currentSlide.tables.length > 0) {
      currentSlide.tables.forEach((tbl) => {
        parts.push(tbl.map((row) => row.join(' | ')).join('\n'));
      });
    }
    onSendToWhiteboard(currentSlide.title, parts.join('\n\n'));
  };

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const slideAspect = selectedDeck?.aspectRatio
    ? Math.max(1.1, Math.min(2.2, selectedDeck.aspectRatio))
    : 16 / 9;

  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        dragCounterRef.current += 1;
        setIsDraggingFile(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => {
        dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
        if (dragCounterRef.current === 0) setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragCounterRef.current = 0;
        setIsDraggingFile(false);
        const f = e.dataTransfer.files?.[0];
        if (f) handleCustomPPTXUpload(f);
      }}
      className="w-full h-full bg-neutral-100 text-neutral-900 flex flex-col overflow-hidden relative"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_PRESENTATION_FORMATS}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleCustomPPTXUpload(f);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        // @ts-expect-error webkitdirectory is supported across Chromium/Safari/Firefox
        webkitdirectory=""
        className="hidden"
        onChange={handleFolderFallbackChange}
      />

      {isDraggingFile && (
        <div className="absolute inset-0 z-40 bg-white/95 border-2 border-dashed border-neutral-900 flex flex-col items-center justify-center pointer-events-none">
          <Upload className="w-8 h-8 text-neutral-900 mb-2" />
          <p className="text-sm font-semibold text-neutral-900">Drop presentation here</p>
          <p className="text-xs text-neutral-500 mt-1">
            Supports .pptx, .ppsx, .potx, .pptm, .ppsm, .potm
          </p>
        </div>
      )}

      {/* Top Toolbar */}
      {!hideToolbar && (
      <div className="px-4 py-2 bg-white border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Presentation className="w-4 h-4 text-neutral-700 shrink-0" />
            <h2 className="text-xs font-semibold text-neutral-900 max-w-[200px] md:max-w-xs truncate">
              {selectedDeck ? selectedDeck.title : 'Slideshow'}
            </h2>
          </div>

          {uploadedDecks.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={selectedDeck?.id || ''}
                onChange={(e) => {
                  const d = uploadedDecks.find((deck) => deck.id === e.target.value);
                  if (d) {
                    soundEffects.playPageFlip();
                    setSelectedDeck(d);
                    setCurrentSlideIndex(0);
                    setClearVersion((v) => v + 1);
                  }
                }}
                className="bg-white border border-neutral-200 text-xs text-neutral-800 rounded-md px-2 py-1 focus:outline-none focus:border-neutral-400 max-w-48"
              >
                {uploadedDecks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.slides.length})
                  </option>
                ))}
              </select>

              {selectedDeck && (
                <HoldToDeleteButton
                  label="Hold to delete"
                  holdingLabel="Holding…"
                  confirmedLabel="Deleted"
                  holdDurationMs={1000}
                  onConfirm={handleDeleteCurrentDeck}
                  className="py-1 px-2.5"
                />
              )}
            </div>
          )}

          {/* 06. Button to Progress Morph Upload Pill */}
          <UploadMorphButton
            phase={uploadPhase}
            progress={uploadProgress}
            idleLabel="Upload .pptx"
            doneLabel="Open file"
            onClick={() => void handlePickPresentation()}
            onOpenFile={() => {
              setUploadPhase('idle');
              scrollToSlide(0);
            }}
          />

          {/* Fast Internal / External Drive Scan */}
          <button
            type="button"
            onClick={handleScanDrive}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border transition whitespace-nowrap cursor-pointer ${
              showScanDrawer
                ? 'bg-neutral-900 text-white border-neutral-900'
                : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
            }`}
            title="Scan internal or external drive for PowerPoint files"
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>Scan Drive</span>
          </button>
        </div>

        {selectedDeck && (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-neutral-50 px-2 py-1 rounded-md border border-neutral-200 text-xs">
              <Clock className="w-3.5 h-3.5 text-neutral-500" />
              <span className="font-mono text-xs tabular-nums text-neutral-800">
                {formatTimer(lectureSeconds)}
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(isLectureTimerRunning ? 480 : 680);
                  setIsLectureTimerRunning(!isLectureTimerRunning);
                }}
                className="p-0.5 rounded hover:bg-neutral-200 text-neutral-700 cursor-pointer"
                title={isLectureTimerRunning ? 'Pause timer' : 'Start timer'}
              >
                {isLectureTimerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
            </div>

            <span className="text-xs font-medium text-neutral-700 bg-neutral-50 px-2.5 py-1 rounded-md border border-neutral-200 tabular-nums">
              Slide {currentSlideIndex + 1} / {selectedDeck.slides.length}
            </span>

            {selectedDeck.slides.some((s) => s.notes) && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.playToggle(!showNotes);
                  setShowNotes((n) => !n);
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition whitespace-nowrap cursor-pointer ${
                  showNotes
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                }`}
              >
                <StickyNote className="w-3.5 h-3.5" />
                <span>Notes</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEffects.playToggle(!isSlideMarkupActive);
                setIsSlideMarkupActive(!isSlideMarkupActive);
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition whitespace-nowrap cursor-pointer ${
                isSlideMarkupActive
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{isSlideMarkupActive ? 'Pen On' : 'Pen'}</span>
            </button>

            {isSlideMarkupActive && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playToolSelect();
                    setSlideTool(slideTool === 'pen' ? 'laser' : 'pen');
                  }}
                  className={`p-1 rounded border text-xs cursor-pointer ${
                    slideTool === 'laser'
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                  }`}
                  title="Laser glow pen"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </button>
                {['#dc2626', '#171717', '#2563eb', '#16a34a'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      soundEffects.playClick(700);
                      setMarkupColor(c);
                    }}
                    className={`w-4 h-4 rounded-full border border-neutral-300 cursor-pointer ${
                      markupColor === c ? 'ring-2 ring-neutral-900 ring-offset-1' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playDeleteConfirm();
                    setClearVersion((v) => v + 1);
                  }}
                  className="px-2 py-0.5 rounded text-[11px] border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                soundEffects.playToggle(viewLayout !== 'original');
                setViewLayout((v) => (v === 'original' ? 'outline' : 'original'));
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-700 text-xs font-medium transition whitespace-nowrap cursor-pointer"
              title="Switch between original PowerPoint layout and text outline"
            >
              {viewLayout === 'original' ? (
                <LayoutTemplate className="w-3.5 h-3.5" />
              ) : (
                <AlignLeft className="w-3.5 h-3.5" />
              )}
              <span>{viewLayout === 'original' ? 'Layout' : 'Outline'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleOpenInPowerPoint(false)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium transition whitespace-nowrap cursor-pointer"
              title={
                pptStatus === 'installed'
                  ? 'Open this presentation in Microsoft PowerPoint'
                  : isDesktop
                  ? 'Open with Microsoft PowerPoint or default presentation app'
                  : 'Download to open in Microsoft PowerPoint (direct launch works in Windows app)'
              }
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>PowerPoint</span>
            </button>

            {isDesktop && (
              <button
                type="button"
                onClick={() => void handleOpenInPowerPoint(true)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-orange-50 border border-orange-200 text-orange-700 text-xs font-medium transition whitespace-nowrap cursor-pointer"
                title="Launch straight into Microsoft PowerPoint full-screen slideshow"
              >
                <Play className="w-3.5 h-3.5" />
                <span>PPT Show</span>
              </button>
            )}

            <select
              value={transitionOverride}
              onChange={(e) => {
                soundEffects.playClick(620);
                setTransitionOverride(e.target.value as TransitionOverride);
              }}
              className="px-2 py-1 rounded-md bg-white border border-neutral-200 text-neutral-700 text-xs font-medium focus:outline-none focus:border-neutral-400 cursor-pointer"
              title="Slide transition style for Present mode"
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
                soundEffects.playClick(620);
                setPresentStartIndex(currentSlideIndex);
                setIsFullscreenPresentation(true);
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition whitespace-nowrap cursor-pointer"
              title="Start full-screen slideshow with transitions from current slide"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Present</span>
            </button>

            <button
              type="button"
              onClick={handleSendToBoard}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-700 text-xs font-medium transition whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEffects.playClick(620);
                onOpenSplitScreen();
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-700 text-xs font-medium transition whitespace-nowrap cursor-pointer"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>
          </div>
        )}
      </div>
      )}

      {/* Legacy Deck Re-upload Notice */}
      {legacyMissingRaw && selectedDeck && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-950 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              This slideshow was saved with the older viewer format. Re-upload the .pptx file once to display its original PowerPoint design, colors, shapes, and transitions.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handlePickPresentation()}
            className="px-2.5 py-1 rounded bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            Re-upload .pptx
          </button>
        </div>
      )}

      {/* PowerPoint Status Notice */}
      {pptNotice && (
        <div className="px-4 py-1.5 bg-orange-50 border-b border-orange-200 text-orange-900 text-xs flex items-center justify-between gap-2 shrink-0">
          <span>{pptNotice}</span>
          <button
            type="button"
            onClick={() => setPptNotice(null)}
            className="text-orange-700 hover:text-orange-900 font-medium cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Upload Error Banner */}
      {uploadError && (
        <div className="px-4 py-2 bg-neutral-100 border-b border-neutral-300 text-neutral-900 text-xs flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-neutral-700 shrink-0" />
            <span>{uploadError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {lastRawFile && (
              <button
                type="button"
                onClick={() => void handleOpenInPowerPoint(false)}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Open in PowerPoint</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="text-neutral-600 hover:text-neutral-900 text-xs font-medium cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Fast Drive Scan Results Drawer */}
      <AnimatePresence>
        {showScanDrawer && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border-b border-neutral-200 overflow-hidden shrink-0"
          >
            <div className="px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderOpen className="w-4 h-4 text-neutral-700 shrink-0" />
                  <span className="font-semibold text-neutral-900 truncate">
                    {scanLabel || 'Drive Scan'}
                  </span>
                  <span className="text-neutral-500 tabular-nums shrink-0">
                    {scannedFiles.length} found · {scannedCount} checked
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowScanDrawer(false)}
                  className="p-1 rounded hover:bg-neutral-100 text-neutral-500 hover:text-neutral-900 cursor-pointer"
                  title="Close scan results"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {isScanningDrive && (
                <div className="w-full h-1 rounded-full bg-neutral-100 overflow-hidden relative">
                  <motion.div
                    initial={{ x: '-60%' }}
                    animate={{ x: '220%' }}
                    transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
                    className="h-full w-1/3 rounded-full bg-neutral-900"
                  />
                </div>
              )}

              {scannedFiles.length === 0 ? (
                !isScanningDrive && (
                  <p className="text-xs text-neutral-500 py-1">
                    No .pptx, .ppsx, .potx, or .pptm files found in this drive or folder.
                  </p>
                )
              ) : (
                <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {scannedFiles.map((item, i) => (
                    <button
                      key={`${item.path}_${i}`}
                      type="button"
                      onClick={async () => {
                        try {
                          const file = await item.getFile();
                          setShowScanDrawer(false);
                          await handleCustomPPTXUpload(file);
                        } catch {
                          soundEffects.playError();
                          setUploadError(`Could not open ${item.name}`);
                        }
                      }}
                      className="text-left px-2.5 py-2 rounded-lg border border-neutral-200 hover:border-neutral-900 hover:bg-neutral-50 transition flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-neutral-900 truncate">
                          {item.name}
                        </p>
                        <p className="text-[10px] text-neutral-500 truncate">{item.path}</p>
                      </div>
                      <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                        {item.size > 0 ? formatFileSize(item.size) : ''}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Continuous Scrollable Slides Stage */}
      <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center gap-8 bg-neutral-100">
        {!selectedDeck ? (
          <div className="m-auto w-full max-w-md bg-white border border-dashed border-neutral-300 rounded-xl p-10 text-center space-y-4">
            <Presentation className="w-8 h-8 text-neutral-400 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-neutral-900">No slideshow uploaded</h3>
              <p className="text-xs text-neutral-500">
                Drop or upload any .pptx, .ppsx, .potx, .pptm, .ppsm, or .potm file and scroll smoothly through every slide.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <UploadMorphButton
                phase={uploadPhase}
                progress={uploadProgress}
                idleLabel="Upload Presentation"
                doneLabel="Open file"
                onClick={() => void handlePickPresentation()}
                onOpenFile={() => {
                  setUploadPhase('idle');
                  scrollToSlide(0);
                }}
              />
              <button
                type="button"
                onClick={handleScanDrive}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-800 text-xs font-medium transition cursor-pointer whitespace-nowrap"
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>Scan Drive</span>
              </button>
              <button
                type="button"
                onClick={() => void handlePickPresentation()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium transition cursor-pointer whitespace-nowrap"
                title="Pick a .pptx or .ppt file to preview or launch in Microsoft PowerPoint"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Microsoft PowerPoint</span>
              </button>
            </div>
          </div>
        ) : (
          selectedDeck.slides.map((s, idx) => (
            <ScrollableSlideCard
              key={s.id}
              slide={s}
              index={idx}
              total={selectedDeck.slides.length}
              deckTitle={selectedDeck.title}
              aspectRatio={slideAspect}
              viewLayout={viewLayout}
              transitionOverride={transitionOverride}
              showNotes={showNotes}
              isMarkupActive={isSlideMarkupActive}
              slideTool={slideTool}
              markupColor={markupColor}
              clearVersion={clearVersion}
              onPresentFromHere={(slideIdx) => {
                soundEffects.playClick(620);
                setPresentStartIndex(slideIdx);
                setCurrentSlideIndex(slideIdx);
                setIsFullscreenPresentation(true);
              }}
              onVisible={setCurrentSlideIndex}
              registerEl={registerEl}
            />
          ))
        )}
      </div>

      {/* Full-Screen Animated Presentation Stage */}
      {isFullscreenPresentation && selectedDeck && (
        <SlideTransitionPresenter
          slides={selectedDeck.slides}
          deckTitle={selectedDeck.title}
          aspectRatio={slideAspect}
          initialIndex={presentStartIndex}
          viewLayout={viewLayout}
          transitionOverride={transitionOverride}
          onTransitionOverrideChange={setTransitionOverride}
          onIndexChange={(idx) => setCurrentSlideIndex(idx)}
          onExit={() => setIsFullscreenPresentation(false)}
        />
      )}
    </div>
  );
};
