import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from '../workers/pdf.worker.ts?worker&url';
import {
  FileText,
  Settings,
  ZoomIn,
  ZoomOut,
  PenTool,
  Send,
  Columns,
  Upload,
  AlertCircle,
  Lock,
  Maximize2,
  X,
  Hash,
  Highlighter,
  Eraser,
  Minus,
  BrainCircuit,
  Save,
  Check,
  Trash2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { soundEffects } from '../services/audio';
import { storageService } from '../services/storage';
import { offlineLibrary } from '../services/offlineLibrary';
import { UploadedBook } from '../types';
import { VelocitySlider } from './ui/VelocitySlider';
import { BookLoadingAnimation } from './ui/BookLoadingAnimation';
import { InkToggle } from './ui/SignatureToggles';

const AUTO_SAVE_ANNOT_KEY = 'matrayan_pdf_annot_autosave_v1';

type PDFAnnotTool = 'pen' | 'highlighter' | 'eraser';

interface PDFPt {
  x: number;
  y: number;
}

function pdfDistToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Straightens near-horizontal/straight underlines under book text while keeping normal writing natural.
 */
function detectPDFAutoLine(pts: PDFPt[]): { p1: PDFPt; p2: PDFPt } | null {
  if (pts.length < 4) return null;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const chord = Math.hypot(last.x - first.x, last.y - first.y);
  if (chord < 48) return null;

  let pathLen = 0;
  let maxDev = 0;
  for (let i = 1; i < pts.length; i++) {
    pathLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const d = pdfDistToSegment(pts[i].x, pts[i].y, first.x, first.y, last.x, last.y);
    if (d > maxDev) maxDev = d;
  }

  if (pathLen > chord * 1.15) return null;
  if (maxDev > Math.max(9, chord * 0.09)) return null;

  const dx = last.x - first.x;
  const dy = last.y - first.y;
  if (Math.abs(dy) <= Math.max(12, Math.abs(dx) * 0.12)) {
    const avgY = (first.y + last.y) / 2;
    return { p1: { x: first.x, y: avgY }, p2: { x: last.x, y: avgY } };
  }
  if (Math.abs(dx) <= Math.max(12, Math.abs(dy) * 0.12)) {
    const avgX = (first.x + last.x) / 2;
    return { p1: { x: avgX, y: first.y }, p2: { x: avgX, y: last.y } };
  }
  return { p1: first, p2: last };
}

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface StreamedBookSource {
  id: string;
  url: string;
  fileName: string;
  fileSize: number;
}

interface PDFReaderProps {
  onSendToWhiteboard: (title: string, text: string) => void;
  onOpenSplitScreen: () => void;
  onOpenSettings: () => void;
  uploadedBooks: UploadedBook[];
  onOpenUploadedBook: (id: string) => void;
  initialFile?: File | null;
  initialBookUrl?: StreamedBookSource | null;
  hideToolbar?: boolean;
  onQuizFromPdf?: (file: File | null, page: number, bookId?: string | null) => void;
}

interface ScrollablePDFPageProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  bookPageOffset: number;
  zoomLevel: number;
  availableWidth: number;
  isAnnotating: boolean;
  annotTool: PDFAnnotTool;
  autoLine: boolean;
  penColor: string;
  savedAnnotationsRef: React.MutableRefObject<Record<number, string>>;
  annotationVersion: number;
  onAnnotationChange: (pageNumber: number, dataUrl: string) => void;
  onBecomeVisible: (pageNumber: number) => void;
  registerEl: (pageNumber: number, el: HTMLDivElement | null) => void;
}

const ScrollablePDFPage: React.FC<ScrollablePDFPageProps> = ({
  pdfDoc,
  pageNumber,
  bookPageOffset,
  zoomLevel,
  availableWidth,
  isAnnotating,
  annotTool,
  autoLine,
  penColor,
  savedAnnotationsRef,
  annotationVersion,
  onAnnotationChange,
  onBecomeVisible,
  registerEl,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const annotCanvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const isDrawingRef = useRef(false);
  const strokePtsRef = useRef<PDFPt[]>([]);
  const snapshotRef = useRef<ImageData | null>(null);
  const [nearViewport, setNearViewport] = useState(pageNumber <= 3);
  const [cssSize, setCssSize] = useState({ width: Math.min(820, Math.max(320, availableWidth)), height: 1000 });
  const [isRendering, setIsRendering] = useState(false);

  useEffect(() => {
    const el = wrapperRef.current;
    registerEl(pageNumber, el);
    return () => registerEl(pageNumber, null);
  }, [pageNumber, registerEl]);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setNearViewport(true);
        }
      },
      { rootMargin: '900px 0px' }
    );

    const activeObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onBecomeVisible(pageNumber);
        }
      },
      { threshold: 0.45 }
    );

    loadObserver.observe(el);
    activeObserver.observe(el);
    return () => {
      loadObserver.disconnect();
      activeObserver.disconnect();
    };
  }, [pageNumber, onBecomeVisible]);

  const restoreAnnotation = useCallback(() => {
    const canvas = annotCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const saved = savedAnnotationsRef.current[pageNumber];
    if (saved) {
      const img = new Image();
      img.onload = () => {
        if (savedAnnotationsRef.current[pageNumber] !== saved) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = saved;
    }
  }, [pageNumber, savedAnnotationsRef]);

  useEffect(() => {
    restoreAnnotation();
  }, [annotationVersion, restoreAnnotation]);

  useEffect(() => {
    if (!nearViewport) return;
    const canvas = pdfCanvasRef.current;
    const annotCanvas = annotCanvasRef.current;
    if (!canvas || !annotCanvas) return;

    let cancelled = false;
    setIsRendering(true);

    (async () => {
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const widthBasis = Math.max(300, availableWidth - 48);
        const fitScale = Math.min(2, widthBasis / baseViewport.width);
        const cssScale = fitScale * (zoomLevel / 100);
        const cssViewport = page.getViewport({ scale: cssScale });
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const renderViewport = page.getViewport({ scale: cssScale * dpr });

        const targetW = Math.ceil(cssViewport.width);
        const targetH = Math.ceil(cssViewport.height);
        setCssSize({ width: targetW, height: targetH });

        canvas.width = Math.ceil(renderViewport.width);
        canvas.height = Math.ceil(renderViewport.height);
        canvas.style.width = `${targetW}px`;
        canvas.style.height = `${targetH}px`;

        if (annotCanvas.width !== targetW || annotCanvas.height !== targetH) {
          annotCanvas.width = targetW;
          annotCanvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const task = page.render({ canvas, canvasContext: ctx, viewport: renderViewport });
        renderTaskRef.current = task;
        await task.promise;
        renderTaskRef.current = null;
        if (!cancelled) {
          restoreAnnotation();
        }
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          console.error(`[PDFReader] Failed to render page ${pageNumber}:`, err);
        }
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    })();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
    };
  }, [pdfDoc, pageNumber, zoomLevel, availableWidth, nearViewport, restoreAnnotation]);

  const getAnnotPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = annotCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const drawPDFPath = (ctx: CanvasRenderingContext2D, pts: PDFPt[], straight?: { p1: PDFPt; p2: PDFPt } | null) => {
    ctx.save();
    if (annotTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = 26;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 1;
    } else if (annotTool === 'highlighter') {
      ctx.globalCompositeOperation = 'multiply';
      ctx.strokeStyle = penColor;
      ctx.lineWidth = 18;
      ctx.lineCap = 'square';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.36;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = penColor;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 1;
    }

    ctx.beginPath();
    if (straight) {
      ctx.moveTo(straight.p1.x, straight.p1.y);
      ctx.lineTo(straight.p2.x, straight.p2.y);
    } else if (pts.length === 1) {
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[0].x + 0.01, pts[0].y);
    } else if (pts.length > 1) {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
    }
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isAnnotating) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const canvas = annotCanvasRef.current;
    const pt = getAnnotPoint(e);
    if (!canvas || !pt) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    isDrawingRef.current = true;
    strokePtsRef.current = [pt];
    const ctx = canvas.getContext('2d');
    if (ctx) {
      try {
        snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
      } catch {
        snapshotRef.current = null;
      }
      drawPDFPath(ctx, strokePtsRef.current);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !isAnnotating) return;
    const canvas = annotCanvasRef.current;
    const pt = getAnnotPoint(e);
    if (!canvas || !pt) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    strokePtsRef.current.push(pt);
    if (annotTool === 'eraser') {
      drawPDFPath(ctx, strokePtsRef.current.slice(-2));
      return;
    }

    if (snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
    }
    drawPDFPath(ctx, strokePtsRef.current);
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
    const canvas = annotCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx && annotTool !== 'eraser' && autoLine && strokePtsRef.current.length >= 4) {
      const straight = detectPDFAutoLine(strokePtsRef.current);
      if (straight && snapshotRef.current) {
        ctx.putImageData(snapshotRef.current, 0, 0);
        drawPDFPath(ctx, strokePtsRef.current, straight);
      }
    }
    strokePtsRef.current = [];
    snapshotRef.current = null;
    if (canvas && canvas.width > 0 && canvas.height > 0) {
      const dataUrl = canvas.toDataURL('image/png');
      savedAnnotationsRef.current[pageNumber] = dataUrl;
      onAnnotationChange(pageNumber, dataUrl);
    }
  };

  return (
    <div
      ref={wrapperRef}
      style={{ width: `${cssSize.width}px`, minHeight: `${cssSize.height}px` }}
      className="relative bg-white border border-neutral-200 rounded-md shadow-sm overflow-hidden shrink-0"
    >
      <div className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded bg-neutral-900/80 text-white text-[10px] font-mono tabular-nums pointer-events-none">
        {bookPageOffset !== 0
          ? `Book p. ${pageNumber + bookPageOffset} · PDF ${pageNumber}`
          : `p. ${pageNumber}`}
      </div>

      {/* Non-text shimmer wave sweep while page rasterizes */}
      {isRendering && (
        <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
            className="w-1/2 h-full bg-gradient-to-r from-transparent via-neutral-200/60 to-transparent"
          />
        </div>
      )}

      <canvas ref={pdfCanvasRef} className="block" />
      <canvas
        ref={annotCanvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ width: `${cssSize.width}px`, height: `${cssSize.height}px` }}
        className={`absolute inset-0 z-20 touch-canvas ${
          isAnnotating ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
        }`}
      />
    </div>
  );
};

export const PDFReader: React.FC<PDFReaderProps> = ({
  onSendToWhiteboard,
  onOpenSplitScreen,
  onOpenSettings,
  uploadedBooks,
  onOpenUploadedBook,
  initialFile,
  initialBookUrl,
  hideToolbar = false,
  onQuizFromPdf,
}) => {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [activeFileName, setActiveFileName] = useState<string | null>(null);
  const [activeBookKey, setActiveBookKey] = useState<string>('');
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [activeDocId, setActiveDocId] = useState<string>('');
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [bookPageOffset, setBookPageOffset] = useState(0);
  const [pageInput, setPageInput] = useState('1');
  const [showCalibrate, setShowCalibrate] = useState(false);
  const [calibrateInput, setCalibrateInput] = useState('1');
  const [zoomLevel, setZoomLevel] = useState(100);
  const [availableWidth, setAvailableWidth] = useState(900);
  const [isLoading, setIsLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState<{
    loaded: number;
    total: number;
    label: string;
  }>({ loaded: 0, total: 0, label: 'Opening book…' });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [isAnnotating, setIsAnnotating] = useState(false);
  const [annotTool, setAnnotTool] = useState<PDFAnnotTool>('pen');
  const [autoLine, setAutoLine] = useState(true);
  const [penColor, setPenColor] = useState('#dc2626');
  const [annotationVersion, setAnnotationVersion] = useState(0);
  const [autoSaveAnnots, setAutoSaveAnnots] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_SAVE_ANNOT_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [confirmClearBook, setConfirmClearBook] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ label: string; run: () => void } | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const pageElsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const loadingTaskRef = useRef<pdfjsLib.PDFDocumentLoadingTask | null>(null);
  const savedAnnotationsRef = useRef<Record<number, string>>({});
  const dirtyPagesRef = useRef<Set<number>>(new Set());
  const loadTokenRef = useRef(0);
  const saveTimerRef = useRef<number | null>(null);
  const clearConfirmTimerRef = useRef<number | null>(null);
  const activeBookKeyRef = useRef<string>('');
  const autoSaveRef = useRef<boolean>(autoSaveAnnots);
  const dragCounterRef = useRef(0);

  useEffect(() => {
    activeBookKeyRef.current = activeBookKey;
  }, [activeBookKey]);

  useEffect(() => {
    autoSaveRef.current = autoSaveAnnots;
  }, [autoSaveAnnots]);

  const flashSaved = useCallback(() => {
    setSaveStatus('saved');
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      setSaveStatus('idle');
      saveTimerRef.current = null;
    }, 1800);
  }, []);

  const hydrateAnnotationsForBook = useCallback(async (bookKey: string, token: number) => {
    savedAnnotationsRef.current = {};
    dirtyPagesRef.current.clear();
    setHasUnsavedChanges(false);
    setConfirmClearBook(false);
    setSaveStatus('idle');
    setSavedCount(0);
    setAnnotationVersion((v) => v + 1);

    if (!bookKey) return;
    const stored = await offlineLibrary.getPdfAnnotations(bookKey);
    if (loadTokenRef.current !== token) return;
    savedAnnotationsRef.current = stored;
    setSavedCount(Object.keys(stored).length);
    setAnnotationVersion((v) => v + 1);
  }, []);

  const savePendingAnnotations = useCallback(async (): Promise<boolean> => {
    const bookKey = activeBookKeyRef.current;
    if (!bookKey) return false;
    const dirty = Array.from(dirtyPagesRef.current);
    if (dirty.length === 0) {
      setHasUnsavedChanges(false);
      flashSaved();
      return true;
    }

    const updates: Array<{ pageNumber: number; dataUrl: string }> = [];
    const deletes: number[] = [];
    for (const pageNum of dirty) {
      const dataUrl = savedAnnotationsRef.current[pageNum];
      if (dataUrl) updates.push({ pageNumber: pageNum, dataUrl });
      else deletes.push(pageNum);
    }

    setSaveStatus('saving');
    await offlineLibrary.savePdfAnnotationsBatch(bookKey, updates, deletes);
    dirtyPagesRef.current.clear();
    setHasUnsavedChanges(false);
    setSavedCount(Object.keys(savedAnnotationsRef.current).length);
    soundEffects.playWinnerChime();
    flashSaved();
    return true;
  }, [flashSaved]);

  const handleAnnotationChange = useCallback(
    (pageNumber: number, dataUrl: string) => {
      setSavedCount(Object.keys(savedAnnotationsRef.current).length);
      setConfirmClearBook(false);
      const bookKey = activeBookKeyRef.current;
      if (autoSaveRef.current && bookKey) {
        setSaveStatus('saving');
        offlineLibrary.savePdfAnnotation(bookKey, pageNumber, dataUrl).then(() => {
          if (activeBookKeyRef.current === bookKey) {
            dirtyPagesRef.current.delete(pageNumber);
            setHasUnsavedChanges(dirtyPagesRef.current.size > 0);
            flashSaved();
          }
        });
      } else {
        dirtyPagesRef.current.add(pageNumber);
        setHasUnsavedChanges(true);
      }
    },
    [flashSaved]
  );

  const toggleAutoSave = useCallback(() => {
    const next = !autoSaveRef.current;
    autoSaveRef.current = next;
    setAutoSaveAnnots(next);
    soundEffects.playToggle(next);
    try {
      localStorage.setItem(AUTO_SAVE_ANNOT_KEY, next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (next && dirtyPagesRef.current.size > 0 && activeBookKeyRef.current) {
      void savePendingAnnotations();
    }
  }, [savePendingAnnotations]);

  const runWithUnsavedGuard = useCallback((label: string, action: () => void) => {
    if (!autoSaveRef.current && dirtyPagesRef.current.size > 0 && activeBookKeyRef.current) {
      setPendingAction({ label, run: action });
      return;
    }
    action();
  }, []);

  const registerEl = useCallback((pageNum: number, el: HTMLDivElement | null) => {
    if (el) pageElsRef.current.set(pageNum, el);
    else pageElsRef.current.delete(pageNum);
  }, []);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const syncWidth = () => {
      if (vp.clientWidth > 0) setAvailableWidth(vp.clientWidth);
    };
    syncWidth();
    const ro = new ResizeObserver(syncWidth);
    ro.observe(vp);
    return () => ro.disconnect();
  }, [pdfDoc]);

  const [pendingUrl, setPendingUrl] = useState<StreamedBookSource | null>(null);

  const loadPDFUrl = useCallback(async (source: StreamedBookSource, password?: string) => {
    setIsLoading(true);
    setLoadProgress({ loaded: 0, total: source.fileSize || 0, label: 'Opening book…' });
    setErrorMessage(null);
    setNeedsPassword(false);
    setPendingFile(null);
    setActiveFileName(source.fileName);

    try {
      const prevTask = loadingTaskRef.current;
      if (prevTask) {
        prevTask.destroy().catch(() => {});
      }

      const absoluteUrl = new URL(source.url, window.location.origin).href;
      const loadingTask = pdfjsLib.getDocument({
        url: absoluteUrl,
        password: password || undefined,
        rangeChunkSize: 65536,
        disableAutoFetch: true,
        disableStream: false,
      });
      let lastReported = 0;
      loadingTask.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
        const effTotal = total > 0 ? total : source.fileSize || 0;
        if (loaded - lastReported >= 131072 || (effTotal > 0 && loaded >= effTotal) || lastReported === 0) {
          lastReported = loaded;
          setLoadProgress({
            loaded,
            total: effTotal,
            label: effTotal > 0 && loaded >= effTotal ? 'Preparing pages…' : 'Loading book…',
          });
        }
      };
      loadingTaskRef.current = loadingTask;

      const doc = await loadingTask.promise;

      setPdfDoc((prev) => {
        prev?.cleanup().catch(() => {});
        return doc;
      });

      const bookKey = `${source.fileName}_${source.fileSize}`;
      const savedOffset = storageService.getBookPageOffset(bookKey);
      const token = ++loadTokenRef.current;
      activeBookKeyRef.current = bookKey;

      setActiveFileName(source.fileName);
      setActiveBookKey(bookKey);
      setActiveBookId(source.id);
      setBookPageOffset(savedOffset);
      setActiveDocId(`${bookKey}_${Date.now()}`);
      setTotalPages(doc.numPages);
      setCurrentPage(1);
      setPageInput(String(1 + savedOffset));
      setPendingUrl(null);
      setPasswordInput('');
      setShowCalibrate(false);
      setPendingAction(null);
      void hydrateAnnotationsForBook(bookKey, token);
      soundEffects.playWinnerChime();
    } catch (err: any) {
      const name = err?.name || '';
      if (name === 'PasswordException') {
        soundEffects.playError();
        setPendingUrl(source);
        setNeedsPassword(true);
        setErrorMessage(
          err?.code === 2
            ? 'Incorrect password. Please try again.'
            : 'This PDF is password-protected.'
        );
      } else {
        // Fallback: try direct full fetch if HTTP Range streaming hit an edge case
        try {
          console.warn('[PDFReader] Range stream failed, retrying direct fetch:', source.url, err);
          setLoadProgress({ loaded: 0, total: source.fileSize || 0, label: 'Loading full book…' });
          const absoluteUrl = new URL(source.url, window.location.origin).href;
          const res = await fetch(absoluteUrl);
          if (!res.ok) {
            throw new Error(`HTTP ${res.status} while reading ${source.fileName}`);
          }
          const headerLen = Number(res.headers.get('content-length') || '0');
          const totalBytes = headerLen > 0 ? headerLen : source.fileSize || 0;
          let pdfBytes: Uint8Array;
          if (res.body && typeof res.body.getReader === 'function') {
            const reader = res.body.getReader();
            const chunks: Uint8Array[] = [];
            let received = 0;
            let lastUpdate = 0;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) {
                chunks.push(value);
                received += value.byteLength;
                if (received - lastUpdate >= 262144 || (totalBytes > 0 && received >= totalBytes)) {
                  lastUpdate = received;
                  setLoadProgress({ loaded: received, total: totalBytes, label: 'Loading full book…' });
                }
              }
            }
            pdfBytes = new Uint8Array(received);
            let offset = 0;
            for (const c of chunks) {
              pdfBytes.set(c, offset);
              offset += c.byteLength;
            }
          } else {
            const buf = await res.arrayBuffer();
            pdfBytes = new Uint8Array(buf);
          }
          setLoadProgress({ loaded: pdfBytes.byteLength, total: pdfBytes.byteLength, label: 'Preparing pages…' });
          const prevTask = loadingTaskRef.current;
          if (prevTask) prevTask.destroy().catch(() => {});
          const fallbackTask = pdfjsLib.getDocument({
            data: pdfBytes,
            password: password || undefined,
          });
          loadingTaskRef.current = fallbackTask;
          const doc = await fallbackTask.promise;
          setPdfDoc((prev) => {
            prev?.cleanup().catch(() => {});
            return doc;
          });
          const bookKey = `${source.fileName}_${source.fileSize}`;
          const savedOffset = storageService.getBookPageOffset(bookKey);
          const token = ++loadTokenRef.current;
          activeBookKeyRef.current = bookKey;
          setActiveFileName(source.fileName);
          setActiveBookKey(bookKey);
          setActiveBookId(source.id);
          setBookPageOffset(savedOffset);
          setActiveDocId(`${bookKey}_${Date.now()}`);
          setTotalPages(doc.numPages);
          setCurrentPage(1);
          setPageInput(String(1 + savedOffset));
          setPendingUrl(null);
          setPasswordInput('');
          setShowCalibrate(false);
          setPendingAction(null);
          void hydrateAnnotationsForBook(bookKey, token);
          soundEffects.playWinnerChime();
        } catch (fallbackErr: any) {
          soundEffects.playError();
          console.error('[PDFReader] Failed to open built-in book:', source, fallbackErr);
          setErrorMessage(
            `Could not open "${source.fileName}": ${
              fallbackErr?.message || err?.message || 'Unknown PDF error.'
            }`
          );
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [hydrateAnnotationsForBook]);

  const loadPDFFile = useCallback(async (file: File, password?: string) => {
    setIsLoading(true);
    setActiveFileName(file.name);
    setLoadProgress({ loaded: 0, total: file.size, label: 'Opening book…' });
    setErrorMessage(null);
    setNeedsPassword(false);
    setPendingUrl(null);

    try {
      const buffer = await file.arrayBuffer();
      setLoadProgress({ loaded: file.size, total: file.size, label: 'Preparing pages…' });
      const prevTask = loadingTaskRef.current;
      if (prevTask) {
        prevTask.destroy().catch(() => {});
      }

      const loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(buffer),
        password: password || undefined,
      });
      loadingTaskRef.current = loadingTask;

      const doc = await loadingTask.promise;

      setPdfDoc((prev) => {
        prev?.cleanup().catch(() => {});
        return doc;
      });

      const bookKey = `${file.name}_${file.size}`;
      const savedOffset = storageService.getBookPageOffset(bookKey);
      const token = ++loadTokenRef.current;
      activeBookKeyRef.current = bookKey;

      setActiveFileName(file.name);
      setActiveBookKey(bookKey);
      setActiveBookId(null);
      setBookPageOffset(savedOffset);
      setActiveDocId(`${bookKey}_${Date.now()}`);
      setTotalPages(doc.numPages);
      setCurrentPage(1);
      setPageInput(String(1 + savedOffset));
      setPendingFile(null);
      setPasswordInput('');
      setShowCalibrate(false);
      setPendingAction(null);
      void hydrateAnnotationsForBook(bookKey, token);
      soundEffects.playWinnerChime();
    } catch (err: any) {
      soundEffects.playError();
      const name = err?.name || '';
      if (name === 'PasswordException') {
        setPendingFile(file);
        setNeedsPassword(true);
        setErrorMessage(
          err?.code === 2
            ? 'Incorrect password. Please try again.'
            : 'This PDF is password-protected.'
        );
      } else {
        console.error('[PDFReader] Failed to open PDF file:', file.name, err);
        setErrorMessage(
          err?.message || 'Unable to open this PDF file. Please make sure it is a valid PDF.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [hydrateAnnotationsForBook]);

  useEffect(() => {
    if (initialBookUrl) {
      loadPDFUrl(initialBookUrl);
    } else if (initialFile) {
      loadPDFFile(initialFile);
    }
  }, [initialBookUrl, initialFile, loadPDFUrl, loadPDFFile]);

  useEffect(() => {
    return () => {
      loadingTaskRef.current?.destroy().catch(() => {});
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      if (clearConfirmTimerRef.current !== null) window.clearTimeout(clearConfirmTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setPageInput(String(currentPage + bookPageOffset));
  }, [currentPage, bookPageOffset]);

  const performCloseDoc = useCallback(() => {
    soundEffects.playClick(500);
    loadTokenRef.current += 1;
    activeBookKeyRef.current = '';
    loadingTaskRef.current?.destroy().catch(() => {});
    loadingTaskRef.current = null;
    pdfDoc?.cleanup().catch(() => {});
    savedAnnotationsRef.current = {};
    dirtyPagesRef.current.clear();
    setPdfDoc(null);
    setActiveFileName(null);
    setActiveBookKey('');
    setActiveBookId(null);
    setActiveDocId('');
    setTotalPages(0);
    setCurrentPage(1);
    setBookPageOffset(0);
    setShowCalibrate(false);
    setErrorMessage(null);
    setNeedsPassword(false);
    setPendingFile(null);
    setPendingUrl(null);
    setHasUnsavedChanges(false);
    setSavedCount(0);
    setSaveStatus('idle');
    setConfirmClearBook(false);
    setPendingAction(null);
  }, [pdfDoc]);

  const handleCloseDoc = () => {
    runWithUnsavedGuard('closing this book', performCloseDoc);
  };

  const applyBookPageCalibration = (printedPage: number) => {
    const newOffset = printedPage - currentPage;
    setBookPageOffset(newOffset);
    if (activeBookKey) {
      storageService.saveBookPageOffset(activeBookKey, newOffset);
    }
    setPageInput(String(printedPage));
    setShowCalibrate(false);
    soundEffects.playToggle(true);
  };

  const scrollToPage = (target: number) => {
    if (!pdfDoc) return;
    const clamped = Math.max(1, Math.min(totalPages, target));
    const el = pageElsRef.current.get(clamped);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setCurrentPage(clamped);
    soundEffects.playPageFlip();
  };

  const clearCurrentAnnotations = () => {
    delete savedAnnotationsRef.current[currentPage];
    setSavedCount(Object.keys(savedAnnotationsRef.current).length);
    setAnnotationVersion((v) => v + 1);
    soundEffects.playDeleteConfirm();
    const bookKey = activeBookKeyRef.current;
    if (autoSaveRef.current && bookKey) {
      setSaveStatus('saving');
      offlineLibrary.deletePdfAnnotation(bookKey, currentPage).then(() => {
        if (activeBookKeyRef.current === bookKey) {
          dirtyPagesRef.current.delete(currentPage);
          setHasUnsavedChanges(dirtyPagesRef.current.size > 0);
          flashSaved();
        }
      });
    } else {
      dirtyPagesRef.current.add(currentPage);
      setHasUnsavedChanges(true);
    }
  };

  const handleClearBookAnnotations = () => {
    if (!confirmClearBook) {
      setConfirmClearBook(true);
      soundEffects.playClick(520);
      if (clearConfirmTimerRef.current !== null) {
        window.clearTimeout(clearConfirmTimerRef.current);
      }
      clearConfirmTimerRef.current = window.setTimeout(() => {
        setConfirmClearBook(false);
        clearConfirmTimerRef.current = null;
      }, 3000);
      return;
    }

    if (clearConfirmTimerRef.current !== null) {
      window.clearTimeout(clearConfirmTimerRef.current);
      clearConfirmTimerRef.current = null;
    }
    const bookKey = activeBookKeyRef.current;
    savedAnnotationsRef.current = {};
    dirtyPagesRef.current.clear();
    setHasUnsavedChanges(false);
    setSavedCount(0);
    setConfirmClearBook(false);
    setSaveStatus('idle');
    setAnnotationVersion((v) => v + 1);
    soundEffects.playDeleteConfirm();
    if (bookKey) {
      void offlineLibrary.clearPdfAnnotationsForBook(bookKey);
    }
  };

  const handleSendCurrentPage = async () => {
    if (!pdfDoc) return;
    soundEffects.playWinnerChime();
    try {
      const page = await pdfDoc.getPage(currentPage);
      const textContent = await page.getTextContent();
      const extracted = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      onSendToWhiteboard(
        `${activeFileName || 'PDF'} · Page ${currentPage}`,
        extracted || `Scanned page ${currentPage} from ${activeFileName || 'PDF'}.`
      );
    } catch {
      onSendToWhiteboard(
        `${activeFileName || 'PDF'} · Page ${currentPage}`,
        `Referenced from ${activeFileName || 'PDF'}, page ${currentPage}.`
      );
    }
  };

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
        if (f) runWithUnsavedGuard('opening another PDF', () => void loadPDFFile(f));
      }}
      className="w-full h-full bg-neutral-100 text-neutral-900 flex flex-col overflow-hidden relative"
    >
      {/* Drag-and-Drop Overlay */}
      {isDraggingFile && (
        <div className="absolute inset-0 z-40 bg-white/95 border-2 border-dashed border-neutral-900 flex flex-col items-center justify-center pointer-events-none">
          <Upload className="w-8 h-8 text-neutral-900 mb-2" />
          <p className="text-sm font-semibold text-neutral-900">Drop PDF file here</p>
          <p className="text-xs text-neutral-500 mt-1">
            Opens locally offline with continuous scrolling and stylus markup
          </p>
        </div>
      )}

      {/* Toolbar (hidden cleanly when split view controls are collapsed) */}
      {!hideToolbar && (
      <div className="px-4 py-2 bg-white border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-neutral-700 shrink-0" />
            <h2 className="text-xs font-semibold text-neutral-900 truncate max-w-[200px] md:max-w-xs">
              {activeFileName || 'PDF Reader'}
            </h2>
          </div>

          <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer transition whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" />
            <span>Open PDF</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) runWithUnsavedGuard('opening another PDF', () => void loadPDFFile(f));
                e.target.value = '';
              }}
            />
          </label>

          {uploadedBooks.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                const nextId = e.target.value;
                if (nextId) {
                  runWithUnsavedGuard('switching books', () => {
                    soundEffects.playPageFlip();
                    onOpenUploadedBook(nextId);
                  });
                }
              }}
              className="bg-white border border-neutral-200 text-xs text-neutral-800 rounded-md px-2 py-1 focus:outline-none focus:border-neutral-400 max-w-44"
            >
              <option value="" disabled>
                Saved books...
              </option>
              {uploadedBooks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.grade}: {b.title}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => {
              soundEffects.playClick(600);
              onOpenSettings();
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-neutral-100 border border-neutral-200 text-xs text-neutral-700 transition whitespace-nowrap cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-neutral-500" />
            <span>Settings</span>
          </button>

          {pdfDoc && (
            <button
              type="button"
              onClick={handleCloseDoc}
              className="p-1 rounded-md bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-500 hover:text-neutral-900 transition cursor-pointer"
              title="Close PDF"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {pdfDoc && (
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Printed Book Page Number + Calibration + Jump */}
            <div className="relative flex items-center gap-1.5 bg-neutral-50 px-2 py-0.5 rounded-md border border-neutral-200 text-xs">
              <span className="text-[11px] text-neutral-500">
                {bookPageOffset !== 0 ? 'Book p.' : 'Page'}
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value.replace(/[^\d-]/g, ''))}
                onBlur={() => {
                  const num = parseInt(pageInput, 10);
                  if (!Number.isNaN(num)) scrollToPage(num - bookPageOffset);
                  else setPageInput(String(currentPage + bookPageOffset));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const num = parseInt(pageInput, 10);
                    if (!Number.isNaN(num)) scrollToPage(num - bookPageOffset);
                    else setPageInput(String(currentPage + bookPageOffset));
                  }
                }}
                className="w-10 text-center bg-white border border-neutral-200 rounded px-1 py-0.5 text-xs font-medium text-neutral-900 tabular-nums focus:outline-none focus:border-neutral-900"
                title={
                  bookPageOffset !== 0
                    ? `Jump by printed book page (PDF ${currentPage}/${totalPages})`
                    : 'Jump to page'
                }
              />
              <span className="text-neutral-500 tabular-nums text-[11px]">
                {bookPageOffset !== 0
                  ? `· PDF ${currentPage}/${totalPages}`
                  : `/ ${totalPages}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(640);
                  setCalibrateInput(String(currentPage + bookPageOffset));
                  setShowCalibrate((v) => !v);
                }}
                className={`p-0.5 rounded transition cursor-pointer ${
                  showCalibrate
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900'
                }`}
                title="Match printed book page number"
              >
                <Hash className="w-3 h-3" />
              </button>

              <AnimatePresence>
                {showCalibrate && (
                  <motion.form
                    initial={{ opacity: 0, y: -4, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.96 }}
                    transition={{ duration: 0.16 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = parseInt(calibrateInput, 10);
                      if (!Number.isNaN(val)) applyBookPageCalibration(val);
                    }}
                    className="absolute top-full right-0 mt-1.5 z-40 bg-white border border-neutral-200 rounded-lg shadow-lg p-3 w-56 space-y-2"
                  >
                    <p className="text-[11px] font-medium text-neutral-800">
                      PDF page {currentPage} is printed Book page:
                    </p>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoFocus
                        value={calibrateInput}
                        onChange={(e) => setCalibrateInput(e.target.value.replace(/[^\d-]/g, ''))}
                        className="flex-1 bg-neutral-50 border border-neutral-300 rounded px-2 py-1 text-xs font-mono text-neutral-900 focus:outline-none focus:border-neutral-900"
                        placeholder="e.g. 1"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded bg-neutral-900 text-white text-[11px] font-medium hover:bg-neutral-800 cursor-pointer"
                      >
                        Set
                      </button>
                    </div>
                    {bookPageOffset !== 0 && (
                      <button
                        type="button"
                        onClick={() => applyBookPageCalibration(currentPage)}
                        className="w-full text-center text-[10px] text-neutral-500 hover:text-neutral-900 cursor-pointer"
                      >
                        Reset to PDF numbering
                      </button>
                    )}
                  </motion.form>
                )}
              </AnimatePresence>
            </div>

            {/* Zoom with 09. Velocity Tilt Slider */}
            <div className="flex items-center gap-1.5 bg-neutral-50 px-2 py-0.5 rounded-md border border-neutral-200">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(520);
                  setZoomLevel((z) => Math.max(50, z - 20));
                }}
                className="p-0.5 rounded hover:bg-neutral-200 text-neutral-700 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <VelocitySlider
                value={zoomLevel}
                min={50}
                max={220}
                step={5}
                onChange={setZoomLevel}
                formatValue={(v) => `${v}%`}
                label="PDF Zoom"
                widthClass="w-20"
              />
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(680);
                  setZoomLevel((z) => Math.min(220, z + 20));
                }}
                className="p-0.5 rounded hover:bg-neutral-200 text-neutral-700 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono text-neutral-700 tabular-nums w-9 text-right">
                {zoomLevel}%
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(620);
                  setZoomLevel(100);
                }}
                className="p-0.5 rounded hover:bg-neutral-200 text-neutral-700 cursor-pointer"
                title="Fit Width"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            </div>

            {/* Annotate */}
            <button
              type="button"
              onClick={() => {
                soundEffects.playToggle(!isAnnotating);
                setIsAnnotating(!isAnnotating);
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition whitespace-nowrap cursor-pointer ${
                isAnnotating
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{isAnnotating ? 'Pen On' : 'Annotate'}</span>
            </button>

            {isAnnotating && (
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playToolSelect();
                    setAnnotTool('pen');
                  }}
                  className={`p-1 rounded border cursor-pointer transition ${
                    annotTool === 'pen'
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                  }`}
                  title="Pen"
                >
                  <PenTool className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playToolSelect();
                    setAnnotTool('highlighter');
                    if (penColor === '#171717') setPenColor('#fde047');
                  }}
                  className={`p-1 rounded border cursor-pointer transition ${
                    annotTool === 'highlighter'
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                  }`}
                  title="Highlighter"
                >
                  <Highlighter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playToolSelect();
                    setAnnotTool('eraser');
                  }}
                  className={`p-1 rounded border cursor-pointer transition ${
                    annotTool === 'eraser'
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                  }`}
                  title="Eraser"
                >
                  <Eraser className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playToggle(!autoLine);
                    setAutoLine((v) => !v);
                  }}
                  className={`px-1.5 py-0.5 rounded border text-[10px] font-medium flex items-center gap-0.5 cursor-pointer transition ${
                    autoLine
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                  }`}
                  title="Auto-Line (straightens underlines in the book)"
                >
                  <Minus className="w-3 h-3" />
                  <span>Line</span>
                </button>
                {(annotTool === 'highlighter'
                  ? ['#fde047', '#86efac', '#7dd3fc', '#fda4af']
                  : ['#dc2626', '#171717', '#2563eb', '#16a34a']
                ).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      soundEffects.playClick(700);
                      setPenColor(c);
                    }}
                    className={`w-4 h-4 rounded-full border border-neutral-300 cursor-pointer ${
                      penColor === c ? 'ring-2 ring-neutral-900 ring-offset-1' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <button
                  type="button"
                  onClick={clearCurrentAnnotations}
                  className="px-2 py-0.5 rounded text-[11px] border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                  title="Clear annotations on this page"
                >
                  Clear p.{currentPage}
                </button>
                <div className="h-4 w-px bg-neutral-200 mx-0.5" />
                <button
                  type="button"
                  onClick={() => void savePendingAnnotations()}
                  disabled={saveStatus === 'saving' || (!hasUnsavedChanges && saveStatus === 'idle')}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border transition whitespace-nowrap ${
                    hasUnsavedChanges
                      ? 'bg-neutral-900 text-white border-neutral-900 hover:bg-neutral-800 cursor-pointer'
                      : saveStatus === 'saved'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 cursor-default'
                      : 'bg-white text-neutral-400 border-neutral-200 cursor-default'
                  }`}
                  title={
                    hasUnsavedChanges
                      ? 'Save your annotations for this book offline'
                      : savedCount > 0
                      ? `${savedCount} annotated page${savedCount === 1 ? '' : 's'} saved`
                      : 'No annotations to save'
                  }
                >
                  {saveStatus === 'saved' ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Save className="w-3 h-3" />
                  )}
                  <span>
                    {saveStatus === 'saving'
                      ? 'Saving…'
                      : saveStatus === 'saved'
                      ? 'Saved'
                      : hasUnsavedChanges
                      ? 'Save'
                      : 'Saved'}
                  </span>
                </button>
                <div
                  className="inline-flex items-center gap-1.5 pl-1"
                  title={
                    autoSaveAnnots
                      ? 'Auto-save is ON — every stroke saves offline automatically'
                      : 'Auto-save is OFF — toggle to save annotations automatically'
                  }
                >
                  <span className="text-[10px] font-medium text-neutral-600 whitespace-nowrap">
                    Auto
                  </span>
                  <InkToggle
                    checked={autoSaveAnnots}
                    onChange={() => toggleAutoSave()}
                    label="Auto-save annotations"
                    size="sm"
                  />
                </div>
                {savedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearBookAnnotations}
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium transition whitespace-nowrap cursor-pointer ${
                      confirmClearBook
                        ? 'bg-red-600 text-white border-red-600 hover:bg-red-700'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                    }`}
                    title="Clear all saved annotations in this book"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{confirmClearBook ? 'Confirm?' : `All (${savedCount})`}</span>
                  </button>
                )}
              </div>
            )}

            {!isAnnotating && (hasUnsavedChanges || saveStatus === 'saved') && (
              <button
                type="button"
                onClick={() => {
                  if (hasUnsavedChanges) void savePendingAnnotations();
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition whitespace-nowrap ${
                  hasUnsavedChanges
                    ? 'bg-neutral-900 text-white border-neutral-900 hover:bg-neutral-800 cursor-pointer'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 cursor-default'
                }`}
                title="Save your book annotations offline"
              >
                {saveStatus === 'saved' && !hasUnsavedChanges ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{hasUnsavedChanges ? 'Save Notes' : 'Notes Saved'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSendCurrentPage}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition whitespace-nowrap cursor-pointer"
              title="Extract current page text and send to board"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>

            {onQuizFromPdf && (
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(660);
                  onQuizFromPdf(
                    pendingFile || initialFile || null,
                    currentPage,
                    activeBookId || initialBookUrl?.id || null
                  );
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-800 text-xs font-medium transition whitespace-nowrap cursor-pointer"
                title="Generate offline AI quiz starting from this page"
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                <span>Quiz</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEffects.playClick(600);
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

      {/* Unsaved Annotations Prompt */}
      {pendingAction && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-neutral-900 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Save className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Save your annotations for this book before {pendingAction.label}?
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={async () => {
                const action = pendingAction.run;
                await savePendingAnnotations();
                setPendingAction(null);
                action();
              }}
              className="px-2.5 py-1 rounded bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer"
            >
              Save &amp; Continue
            </button>
            <button
              type="button"
              onClick={() => {
                const action = pendingAction.run;
                dirtyPagesRef.current.clear();
                setHasUnsavedChanges(false);
                setPendingAction(null);
                action();
              }}
              className="px-2.5 py-1 rounded border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-medium cursor-pointer"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => setPendingAction(null)}
              className="px-2 py-1 rounded text-neutral-600 hover:text-neutral-900 text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && !needsPassword && (
        <div className="px-4 py-2 bg-neutral-100 border-b border-neutral-300 text-neutral-900 text-xs flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-neutral-700 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-neutral-600 hover:text-neutral-900 text-xs font-medium cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Continuous Vertical Scroll Viewport */}
      <div
        ref={viewportRef}
        className="flex-1 overflow-y-auto overflow-x-auto p-6 flex flex-col items-center gap-6 bg-neutral-100 relative"
      >
        {isLoading ? (
          <div className="m-auto w-full max-w-sm bg-white border border-neutral-200 rounded-2xl shadow-sm">
            <BookLoadingAnimation
              title={activeFileName}
              statusLabel={loadProgress.label}
              loadedBytes={loadProgress.loaded}
              totalBytes={loadProgress.total}
            />
          </div>
        ) : needsPassword && (pendingFile || pendingUrl) ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (pendingUrl) loadPDFUrl(pendingUrl, passwordInput);
              else if (pendingFile) loadPDFFile(pendingFile, passwordInput);
            }}
            className="m-auto bg-white border border-neutral-200 rounded-lg p-6 w-full max-w-sm space-y-4 shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-neutral-700 shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-neutral-900">Password Required</h3>
                <p className="text-xs text-neutral-500 mt-0.5 truncate max-w-[240px]">
                  {pendingUrl?.fileName || pendingFile?.name}
                </p>
              </div>
            </div>

            {errorMessage && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
                {errorMessage}
              </p>
            )}

            <input
              type="password"
              autoFocus
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Enter PDF password"
              className="w-full bg-white border border-neutral-300 rounded-md px-3 py-2 text-xs text-neutral-900 focus:outline-none focus:border-neutral-900"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setNeedsPassword(false);
                  setPendingFile(null);
                  setPendingUrl(null);
                  setErrorMessage(null);
                }}
                className="px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-xs text-neutral-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer"
              >
                Unlock PDF
              </button>
            </div>
          </form>
        ) : !pdfDoc ? (
          <div className="m-auto w-full max-w-md bg-white border border-dashed border-neutral-300 rounded-xl p-10 text-center space-y-4">
            <FileText className="w-8 h-8 text-neutral-400 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-neutral-900">No PDF open</h3>
              <p className="text-xs text-neutral-500">
                Drop any PDF file here to read by scrolling smoothly through every page offline.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer transition whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                <span>Open PDF File</span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) loadPDFFile(f);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(600);
                  onOpenSettings();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-800 text-xs font-medium transition whitespace-nowrap cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Upload in Settings</span>
              </button>
            </div>
          </div>
        ) : (
          Array.from({ length: totalPages }, (_, idx) => (
            <ScrollablePDFPage
              key={`${activeDocId}_${idx + 1}`}
              pdfDoc={pdfDoc}
              pageNumber={idx + 1}
              bookPageOffset={bookPageOffset}
              zoomLevel={zoomLevel}
              availableWidth={availableWidth}
              isAnnotating={isAnnotating}
              annotTool={annotTool}
              autoLine={autoLine}
              penColor={penColor}
              savedAnnotationsRef={savedAnnotationsRef}
              annotationVersion={annotationVersion}
              onAnnotationChange={handleAnnotationChange}
              onBecomeVisible={setCurrentPage}
              registerEl={registerEl}
            />
          ))
        )}
      </div>
    </div>
  );
};
