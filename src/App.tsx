/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';
import { motion } from 'motion/react';
import {
  ViewMode,
  ToolType,
  ShapeType,
  BackgroundType,
  UITheme,
  WhiteboardPage,
  StickyNote,
  NCTBGrade,
  UploadedBook,
} from './types';
import { storageService, createDefaultPage, RollRange, DEFAULT_ROLL_RANGE } from './services/storage';
import { offlineLibrary } from './services/offlineLibrary';
import { soundEffects, SoundMode } from './services/audio';

import { StartupSplash } from './components/StartupSplash';
import { WindowsTitleBar } from './components/WindowsTitleBar';
import { HomePage } from './components/HomePage';
import { WhiteboardCanvas } from './components/WhiteboardCanvas';
import { WhiteboardToolbar } from './components/WhiteboardToolbar';
import {
  WhiteboardPagesSidebar,
  WhiteboardPagesGridModal,
} from './components/WhiteboardPagesPanel';
import { NCTBReader } from './components/NCTBReader';
import { PDFReader, StreamedBookSource } from './components/PDFReader';
import { PPTXPlayer } from './components/PPTXPlayer';
import { Lab3DView } from './components/Lab3DView';
import { QuizView } from './components/QuizView';
import { SplitViewContainer } from './components/SplitViewContainer';
import { SettingsView } from './components/SettingsView';
import { ClassroomTools } from './components/ClassroomTools';
import { SpotlightOverlay } from './components/SpotlightOverlay';
import { CurtainOverlay } from './components/CurtainOverlay';
import { ScreenRuler } from './components/ScreenRuler';
import { CompassOverlay } from './components/CompassOverlay';
import { ProtractorOverlay } from './components/ProtractorOverlay';
import { HiddenMediaPlayer } from './components/HiddenMediaPlayer';
import { BookLoadingAnimation } from './components/ui/BookLoadingAnimation';

// One-time reset requested earlier: clears prior saved pages, books, and slide decks once.
const DID_CLEAR_ON_BOOT = storageService.runOneTimeClearIfNeeded('clear_all_saves_2026_12_21');

export default function App() {
  // Startup Splash with MATRAYAN BOARD logo animation & sound
  const [showSplash, setShowSplash] = useState(true);

  // Sound Effects Mode ('on' | 'half' | 'off')
  const [soundMode, setSoundMode] = useState<SoundMode>(() => soundEffects.getMode());

  // App / Whiteboard UI Theme ('light' | 'semi-dark' | 'dark' | 'future')
  const [uiTheme, setUiTheme] = useState<UITheme>(() => storageService.getUITheme());

  useEffect(() => {
    document.documentElement.setAttribute('data-ui-theme', uiTheme);
    document.documentElement.classList.toggle('dark', uiTheme === 'dark' || uiTheme === 'future');
    storageService.saveUITheme(uiTheme);
  }, [uiTheme]);

  // Liquid spreading ripple transition when switching UI theme
  const handleChangeUITheme = useCallback(
    (nextTheme: UITheme, origin?: { x: number; y: number }) => {
      if (nextTheme === uiTheme) return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      const applyTheme = () => {
        document.documentElement.setAttribute('data-ui-theme', nextTheme);
        document.documentElement.classList.toggle(
          'dark',
          nextTheme === 'dark' || nextTheme === 'future'
        );
        storageService.saveUITheme(nextTheme);
        flushSync(() => {
          setUiTheme(nextTheme);
        });
      };

      if (prefersReduced) {
        applyTheme();
        return;
      }

      const x = origin?.x ?? window.innerWidth / 2;
      const y = origin?.y ?? window.innerHeight / 2;
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const themeAccent: Record<UITheme, { fill: string; ring: string }> = {
        light: { fill: '#fafafa', ring: 'rgba(15, 118, 110, 0.42)' },
        'semi-dark': { fill: '#20242d', ring: 'rgba(148, 163, 184, 0.5)' },
        dark: { fill: '#0b0e14', ring: 'rgba(99, 102, 241, 0.48)' },
        future: { fill: '#050a14', ring: 'rgba(34, 211, 238, 0.62)' },
      };

      // Glossy liquid rim wave ring spreading from the click origin
      const spawnRing = () => {
        const ring = document.createElement('div');
        ring.className = 'theme-liquid-ring';
        const diameter = maxRadius * 2.15;
        ring.style.left = `${x}px`;
        ring.style.top = `${y}px`;
        ring.style.width = `${diameter}px`;
        ring.style.height = `${diameter}px`;
        ring.style.borderColor = themeAccent[nextTheme].ring;
        ring.style.boxShadow = `0 0 28px ${themeAccent[nextTheme].ring}, inset 0 0 18px ${themeAccent[nextTheme].ring}`;
        document.body.appendChild(ring);
        ring.addEventListener('animationend', () => ring.remove(), { once: true });
        setTimeout(() => ring.remove(), 900);
      };

      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      };

      if (typeof doc.startViewTransition === 'function') {
        const transition = doc.startViewTransition(() => {
          applyTheme();
        });
        spawnRing();
        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${maxRadius * 1.06}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 720,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {
            // Silently ignore aborted view transitions
          });
      } else {
        // Fallback liquid fill wave for browsers without View Transitions API
        const fill = document.createElement('div');
        fill.className = 'theme-liquid-fill';
        const diameter = maxRadius * 2.2;
        fill.style.left = `${x}px`;
        fill.style.top = `${y}px`;
        fill.style.width = `${diameter}px`;
        fill.style.height = `${diameter}px`;
        fill.style.background = `radial-gradient(circle, ${themeAccent[nextTheme].fill} 62%, ${themeAccent[nextTheme].ring} 100%)`;
        document.body.appendChild(fill);
        spawnRing();
        setTimeout(() => applyTheme(), 180);
        setTimeout(() => fill.remove(), 800);
      }
    },
    [uiTheme]
  );

  // App View State (starts at Home Page first)
  const [viewMode, setViewMode] = useState<ViewMode>('home');
  const secretReturnViewRef = useRef<ViewMode>('home');
  const [splitLeftType, setSplitLeftType] = useState<'nctb' | 'pdf' | 'pptx'>('nctb');
  const [splitControlsOpen, setSplitControlsOpen] = useState(false);
  const [selectedNCTBGrade, setSelectedNCTBGrade] = useState<NCTBGrade>('Class 9-10');
  const [quizHandoff, setQuizHandoff] = useState<{
    bookId?: string | null;
    file?: File | null;
    page?: number | null;
  } | null>(null);

  // Whiteboard Pages State
  const [pages, setPages] = useState<WhiteboardPage[]>(() => storageService.getPages());
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(() =>
    storageService.getCurrentPageIndex()
  );

  // Favorites (10. Liquid Heart persistence)
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    DID_CLEAR_ON_BOOT ? [] : storageService.getBookmarks()
  );

  // Student Picker Roll Range (configurable in Settings)
  const [rollRange, setRollRange] = useState<RollRange>(() =>
    DID_CLEAR_ON_BOOT ? DEFAULT_ROLL_RANGE : storageService.getRollRange()
  );

  // Page Thumbnail Sidebar & Grid Pop-up State (sidebar starts hidden on open)
  const [isPagesSidebarOpen, setIsPagesSidebarOpen] = useState<boolean>(false);
  const [isPagesGridOpen, setIsPagesGridOpen] = useState<boolean>(false);

  // Uploaded Books (managed in Settings)
  const [uploadedBooks, setUploadedBooks] = useState<UploadedBook[]>([]);
  const [activePdfFile, setActivePdfFile] = useState<File | null>(null);
  const [activePdfStream, setActivePdfStream] = useState<StreamedBookSource | null>(null);
  const [openingBookTitle, setOpeningBookTitle] = useState<string | null>(null);

  // History for Undo / Redo
  const [history, setHistory] = useState<WhiteboardPage[]>([]);
  const [redoStack, setRedoStack] = useState<WhiteboardPage[]>([]);

  // Whiteboard Stylus Tools State (default white chalk for blackboard preset)
  const [currentTool, setCurrentTool] = useState<ToolType>('pen');
  const [currentColor, setCurrentColor] = useState<string>(() => {
    const initialPages = storageService.getPages();
    const initialIdx = Math.min(
      storageService.getCurrentPageIndex(),
      Math.max(0, initialPages.length - 1)
    );
    const bg = initialPages[initialIdx]?.background || 'blackboard';
    return bg === 'blackboard' || bg === 'green-chalkboard' ? '#ffffff' : '#171717';
  });
  const [currentSize, setCurrentSize] = useState<number>(4);
  const [currentShape, setCurrentShape] = useState<ShapeType>('line');
  const [palmRejection, setPalmRejection] = useState<boolean>(false);
  const [autoLine, setAutoLine] = useState<boolean>(true);
  const [autoShape, setAutoShape] = useState<boolean>(false);

  // Classroom Smartboard Tools State
  const [isClassroomToolsOpen, setIsClassroomToolsOpen] = useState(false);
  const [spotlightActive, setSpotlightActive] = useState(false);
  const [curtainActive, setCurtainActive] = useState(false);
  const [rulerActive, setRulerActive] = useState(false);
  const [compassActive, setCompassActive] = useState(false);
  const [protractorActive, setProtractorActive] = useState(false);

  // Refs for continuously scrolled whiteboard pages
  const boardScrollRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const prevViewModeRef = useRef<ViewMode>(viewMode);
  useEffect(() => {
    if (viewMode === 'whiteboard' && prevViewModeRef.current !== 'whiteboard') {
      soundEffects.playBoardOpen();
    }
    prevViewModeRef.current = viewMode;
  }, [viewMode]);

  const handleSoundModeChange = useCallback((mode: SoundMode) => {
    soundEffects.setMode(mode);
    setSoundMode(mode);
  }, []);

  const handleRollRangeChange = useCallback((range: RollRange) => {
    storageService.saveRollRange(range);
    setRollRange(range);
  }, []);

  const handleToggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      storageService.saveBookmarks(next);
      return next;
    });
  }, []);

  const handleRefreshBooks = useCallback(async () => {
    const list = await offlineLibrary.getAllUploadedBooks();
    setUploadedBooks(list);
  }, []);

  // Load bundled EXE books + uploaded books metadata from IndexedDB on startup
  useEffect(() => {
    if (DID_CLEAR_ON_BOOT) {
      offlineLibrary.clearAll().then(async () => {
        const list = await offlineLibrary.getAllUploadedBooks();
        setUploadedBooks(list);
      });
      return;
    }
    offlineLibrary.getAllUploadedBooks().then((list) => {
      setUploadedBooks(list);
    });
  }, []);

  // Active page
  const safePageIndex = Math.min(currentPageIndex, Math.max(0, pages.length - 1));
  const currentPage = pages[safePageIndex] || pages[0] || createDefaultPage(1);

  // Save pages to local storage on changes
  useEffect(() => {
    storageService.savePages(pages);
    storageService.saveCurrentPageIndex(safePageIndex);
  }, [pages, safePageIndex]);

  // Observe scrolled board pages so currentPageIndex updates smoothly as you scroll
  useEffect(() => {
    if (viewMode !== 'whiteboard' && viewMode !== 'split') return;
    const scroller = boardScrollRef.current;
    if (!scroller) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx = -1;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            const idxAttr = entry.target.getAttribute('data-page-index');
            if (idxAttr !== null) {
              bestRatio = entry.intersectionRatio;
              bestIdx = parseInt(idxAttr, 10);
            }
          }
        }
        if (bestIdx >= 0 && bestIdx !== safePageIndex) {
          setCurrentPageIndex(bestIdx);
        }
      },
      {
        root: scroller,
        threshold: [0.35, 0.55, 0.75],
      }
    );

    pages.forEach((p) => {
      const el = pageRefs.current.get(p.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [pages, viewMode, safePageIndex]);

  const scrollToBoardPage = useCallback(
    (index: number) => {
      const target = pages[index];
      if (!target) return;
      const el = pageRefs.current.get(target.id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [pages]
  );

  // Open a built-in EXE book via instant HTTP Range streaming, or an uploaded PDF from IndexedDB
  const handleOpenUploadedBook = useCallback(
    async (id: string, targetSplit: boolean = false) => {
      if (id.startsWith('bundled::')) {
        const meta = uploadedBooks.find((b) => b.id === id);
        const relPath = id.slice('bundled::'.length);
        const url =
          meta?.bundledUrl || `/__bundled-books__/file/${encodeURIComponent(relPath)}`;
        soundEffects.playPageFlip();
        setActivePdfFile(null);
        setActivePdfStream({
          id,
          url,
          fileName: meta?.fileName || relPath.split('/').pop() || 'book.pdf',
          fileSize: meta?.fileSize || 0,
        });
        if (targetSplit || viewMode === 'split') {
          setSplitLeftType('pdf');
          setViewMode('split');
        } else {
          setViewMode('pdf');
        }
        return;
      }

      const meta = uploadedBooks.find((b) => b.id === id);
      setOpeningBookTitle(meta?.title || meta?.fileName || 'Book');
      try {
        const file = await offlineLibrary.getUploadedBookFile(id);
        if (file) {
          soundEffects.playPageFlip();
          setActivePdfStream(null);
          setActivePdfFile(file);
          if (targetSplit || viewMode === 'split') {
            setSplitLeftType('pdf');
            setViewMode('split');
          } else {
            setViewMode('pdf');
          }
        }
      } finally {
        setOpeningBookTitle(null);
      }
    },
    [uploadedBooks, viewMode]
  );

  const handleDeleteUploadedBook = useCallback(async (id: string) => {
    await offlineLibrary.deleteUploadedBook(id);
    setUploadedBooks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const handleClearAllSaves = useCallback(async () => {
    storageService.clearAll();
    await offlineLibrary.clearAll();
    const remainingBooks = await offlineLibrary.getAllUploadedBooks();
    const freshPage = createDefaultPage(1);
    setPages([freshPage]);
    setCurrentPageIndex(0);
    setHistory([]);
    setRedoStack([]);
    setUploadedBooks(remainingBooks);
    setFavoriteIds([]);
    setRollRange(DEFAULT_ROLL_RANGE);
    setActivePdfFile(null);
    setActivePdfStream(null);
  }, []);

  // Push Page state to History for Undo
  const pushHistory = useCallback((pageToSave: WhiteboardPage) => {
    setHistory((prev) => [...prev.slice(-30), JSON.parse(JSON.stringify(pageToSave))]);
    setRedoStack([]);
  }, []);

  // Update a specific board page by id
  const handleUpdatePageById = useCallback((pageId: string, updated: WhiteboardPage) => {
    setPages((prev) => prev.map((p) => (p.id === pageId ? updated : p)));
  }, []);

  // Update current page
  const handleUpdatePage = useCallback(
    (updated: WhiteboardPage) => {
      setPages((prev) => prev.map((p, idx) => (idx === safePageIndex ? updated : p)));
    },
    [safePageIndex]
  );

  // Undo Handler
  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setRedoStack((r) => [...r, JSON.parse(JSON.stringify(currentPage))]);
    setHistory((h) => h.slice(0, -1));
    handleUpdatePageById(prev.id, prev);
  }, [history, currentPage, handleUpdatePageById]);

  // Redo Handler
  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, JSON.parse(JSON.stringify(currentPage))]);
    setRedoStack((r) => r.slice(0, -1));
    handleUpdatePageById(next.id, next);
  }, [redoStack, currentPage, handleUpdatePageById]);

  // Clear current page (undoable via Ctrl+Z)
  const handleClearPage = useCallback(() => {
    if (currentPage.strokes.length === 0 && currentPage.stickyNotes.length === 0) {
      return;
    }
    pushHistory(currentPage);
    handleUpdatePage({
      ...currentPage,
      strokes: [],
      stickyNotes: [],
    });
  }, [currentPage, pushHistory, handleUpdatePage]);

  // Page Navigation & Management Handlers
  const handleSelectPage = useCallback(
    (index: number) => {
      if (index < 0 || index >= pages.length) return;
      soundEffects.playPageFlip();
      setCurrentPageIndex(index);
      scrollToBoardPage(index);
    },
    [pages.length, scrollToBoardPage]
  );

  const handleAddPage = useCallback(() => {
    soundEffects.playPageFlip();
    const newPage = createDefaultPage(pages.length + 1);
    const updated = [...pages, newPage];
    const nextIdx = updated.length - 1;
    setPages(updated);
    setCurrentPageIndex(nextIdx);
    window.setTimeout(() => {
      const el = pageRefs.current.get(newPage.id);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, [pages]);

  const handleDuplicatePage = useCallback(
    (index: number) => {
      const target = pages[index];
      if (!target) return;
      soundEffects.playPageFlip();
      const copy: WhiteboardPage = {
        ...JSON.parse(JSON.stringify(target)),
        id: `page_${Date.now()}_copy`,
        title: `${target.title} (Copy)`,
        createdAt: Date.now(),
      };
      const updated = [...pages.slice(0, index + 1), copy, ...pages.slice(index + 1)];
      setPages(updated);
      setCurrentPageIndex(index + 1);
      window.setTimeout(() => {
        const el = pageRefs.current.get(copy.id);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    },
    [pages]
  );

  const handleRenamePage = useCallback((index: number, newTitle: string) => {
    setPages((prev) => prev.map((p, idx) => (idx === index ? { ...p, title: newTitle } : p)));
  }, []);

  const handleDeletePageByIndex = useCallback(
    (index: number) => {
      if (pages.length <= 1) return;
      const updated = pages.filter((_, idx) => idx !== index);
      setPages(updated);
      setHistory([]);
      setRedoStack([]);
      if (safePageIndex >= updated.length) {
        setCurrentPageIndex(updated.length - 1);
      } else if (index < safePageIndex) {
        setCurrentPageIndex(safePageIndex - 1);
      }
    },
    [pages, safePageIndex]
  );

  const handleDeleteCurrentPage = useCallback(() => {
    handleDeletePageByIndex(safePageIndex);
  }, [handleDeletePageByIndex, safePageIndex]);

  // Change Background (auto-switches ink: whiteboard -> black, blackboard -> white)
  const handleSelectBackground = useCallback(
    (bg: BackgroundType) => {
      pushHistory(currentPage);
      const isLightBg =
        bg === 'plain-white' ||
        bg === 'ruled-notebook' ||
        bg === 'math-grid' ||
        bg === 'dot-grid';
      if (isLightBg) {
        setCurrentColor('#171717');
      } else {
        setCurrentColor('#ffffff');
      }
      handleUpdatePage({
        ...currentPage,
        background: bg,
        customBackground: undefined,
        customBackgroundIsDark: undefined,
      });
    },
    [currentPage, pushHistory, handleUpdatePage]
  );

  const handleApplyCustomBackground = useCallback(
    (dataUrl: string, isDark: boolean) => {
      pushHistory(currentPage);
      setCurrentColor(isDark ? '#ffffff' : '#171717');
      handleUpdatePage({
        ...currentPage,
        customBackground: dataUrl,
        customBackgroundIsDark: isDark,
      });
    },
    [currentPage, pushHistory, handleUpdatePage]
  );

  const handleClearCustomBackground = useCallback(() => {
    pushHistory(currentPage);
    handleUpdatePage({
      ...currentPage,
      customBackground: undefined,
      customBackgroundIsDark: undefined,
    });
  }, [currentPage, pushHistory, handleUpdatePage]);

  // Export Active Page as PNG
  const handleExportPNG = useCallback(() => {
    soundEffects.playWinnerChime();
    const canvas = document.querySelector(
      'canvas[data-whiteboard-canvas="main"]'
    ) as HTMLCanvasElement | null;
    if (!canvas) return;

    const link = document.createElement('a');
    link.download = `MATRAYAN_BOARD_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, []);

  // Send content / questions from Books, PDF, or Slides to Whiteboard
  const handleSendToWhiteboard = useCallback(
    (title: string, text: string, formulas?: string[]) => {
      const formatted = `${title}\n\n${text}${
        formulas && formulas.length > 0 ? '\n\nসূত্র: ' + formulas.join(', ') : ''
      }`;
      const newSticky: StickyNote = {
        id: `sticky_${Date.now()}`,
        x: 60,
        y: 80,
        width: 320,
        height: 240,
        text: formatted,
        color: 'yellow',
      };

      pushHistory(currentPage);
      handleUpdatePage({
        ...currentPage,
        stickyNotes: [...currentPage.stickyNotes, newSticky],
      });

      if (viewMode !== 'split') {
        setViewMode('whiteboard');
      }
    },
    [currentPage, viewMode, pushHistory, handleUpdatePage]
  );

  // Insert formula from formula bank to active board page
  const handleInsertFormula = useCallback(
    (formula: string, title: string) => {
      const newSticky: StickyNote = {
        id: `sticky_formula_${Date.now()}`,
        x: 100,
        y: 120,
        width: 280,
        height: 120,
        text: `${title}:\n${formula}`,
        color: 'blue',
      };

      pushHistory(currentPage);
      handleUpdatePage({
        ...currentPage,
        stickyNotes: [...currentPage.stickyNotes, newSticky],
      });
    },
    [currentPage, pushHistory, handleUpdatePage]
  );

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setViewMode((prev) => {
          if (prev === 'secret-player') {
            return secretReturnViewRef.current || 'home';
          }
          secretReturnViewRef.current = prev;
          return 'secret-player';
        });
        return;
      }

      if (viewMode === 'secret-player') {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        soundEffects.playUndoRedo(false);
        handleUndo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        e.preventDefault();
        soundEffects.playUndoRedo(true);
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleExportPNG();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo, handleExportPNG, viewMode]);

  const activeDocName =
    viewMode === 'home'
      ? 'Home Dashboard'
      : viewMode === 'settings'
      ? 'Settings & Book Library'
      : viewMode === 'whiteboard'
      ? `Canvas: ${currentPage.title}`
      : viewMode === 'nctb'
      ? 'Books'
      : viewMode === 'pdf'
      ? activePdfStream
        ? activePdfStream.fileName
        : activePdfFile
        ? activePdfFile.name
        : 'PDF Reader'
      : viewMode === 'pptx'
      ? 'Slideshow'
      : viewMode === 'lab'
      ? '3D Lab (Physics & Chemistry)'
      : 'Split Screen';

  // Render Continuous Vertically Scrollable Whiteboard with smooth opening choreography
  const renderWhiteboard = (allowSidebar: boolean = true) => (
    <div className="relative w-full h-full flex overflow-hidden">
      {allowSidebar && isPagesSidebarOpen && (
        <motion.div
          key="wb-sidebar-enter"
          initial={{ opacity: 0, x: -28 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="h-full flex shrink-0"
        >
          <WhiteboardPagesSidebar
            pages={pages}
            currentPageIndex={safePageIndex}
            isOpen={isPagesSidebarOpen}
            onToggleOpen={() => setIsPagesSidebarOpen(!isPagesSidebarOpen)}
            onSelectPage={handleSelectPage}
            onAddPage={handleAddPage}
            onDuplicatePage={handleDuplicatePage}
            onDeletePage={handleDeletePageByIndex}
            onRenamePage={handleRenamePage}
            onOpenGridModal={() => setIsPagesGridOpen(true)}
          />
        </motion.div>
      )}

      <div className="relative flex-1 h-full flex flex-col overflow-hidden bg-white">
        <motion.div
          ref={boardScrollRef}
          key="wb-stage-enter"
          initial={{ opacity: 0, scale: 0.975, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 w-full overflow-y-auto bg-neutral-100 scroll-smooth flex flex-col gap-3 p-0"
        >
          {pages.map((p, idx) => (
            <div
              key={p.id}
              ref={(el) => {
                if (el) pageRefs.current.set(p.id, el);
                else pageRefs.current.delete(p.id);
              }}
              data-page-index={idx}
              className="relative w-full h-full min-h-full shrink-0 bg-white overflow-hidden"
            >
              <WhiteboardCanvas
                page={p}
                onUpdatePage={(updated) => handleUpdatePageById(p.id, updated)}
                currentTool={currentTool}
                currentColor={currentColor}
                currentSize={currentSize}
                currentShape={currentShape}
                palmRejection={palmRejection}
                autoLine={autoLine}
                autoShape={autoShape}
                canUndo={history.length > 0}
                canRedo={redoStack.length > 0}
                onPushHistory={pushHistory}
                isActiveCanvas={idx === safePageIndex}
              />
            </div>
          ))}
        </motion.div>

        <WhiteboardToolbar
          currentTool={currentTool}
          onSelectTool={setCurrentTool}
          currentColor={currentColor}
          onSelectColor={setCurrentColor}
          currentSize={currentSize}
          onSelectSize={setCurrentSize}
          currentShape={currentShape}
          onSelectShape={setCurrentShape}
          currentBackground={currentPage.background}
          onSelectBackground={handleSelectBackground}
          hasCustomBackground={Boolean(currentPage.customBackground)}
          onApplyCustomBackground={handleApplyCustomBackground}
          onClearCustomBackground={handleClearCustomBackground}
          uiTheme={uiTheme}
          onSelectUITheme={handleChangeUITheme}
          palmRejection={palmRejection}
          onTogglePalmRejection={() => setPalmRejection(!palmRejection)}
          autoLine={autoLine}
          onToggleAutoLine={() => setAutoLine((v) => !v)}
          autoShape={autoShape}
          onToggleAutoShape={() => setAutoShape((v) => !v)}
          canUndo={history.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClear={handleClearPage}
          onExportPNG={handleExportPNG}
          currentPageIndex={safePageIndex}
          totalPages={pages.length}
          onPrevPage={() => handleSelectPage(Math.max(0, safePageIndex - 1))}
          onNextPage={() => handleSelectPage(Math.min(pages.length - 1, safePageIndex + 1))}
          onAddPage={handleAddPage}
          onDeletePage={handleDeleteCurrentPage}
          onOpenPagesGrid={() => setIsPagesGridOpen(true)}
          isPagesSidebarOpen={isPagesSidebarOpen}
          onTogglePagesSidebar={() => setIsPagesSidebarOpen(!isPagesSidebarOpen)}
          onOpenSplitBook={() => {
            setSplitLeftType(activePdfFile ? 'pdf' : 'nctb');
            setViewMode('split');
          }}
        />
      </div>
    </div>
  );

  return (
    <div className="w-screen h-screen flex flex-col bg-neutral-50 text-neutral-900 overflow-hidden select-none font-['Plus_Jakarta_Sans','Hind_Siliguri',sans-serif]">
      {/* Animated Startup Splash with Sound & MATRAYAN BOARD Logo */}
      {showSplash && <StartupSplash onComplete={() => setShowSplash(false)} />}

      {/* 1. Title Bar */}
      <WindowsTitleBar
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onToggleClassroomTools={() => setIsClassroomToolsOpen(!isClassroomToolsOpen)}
        isClassroomToolsOpen={isClassroomToolsOpen}
        activeDocName={activeDocName}
        soundMode={soundMode}
        onSoundModeChange={handleSoundModeChange}
        pages={pages}
        currentPageIndex={safePageIndex}
        onSelectPage={handleSelectPage}
        onAddPage={handleAddPage}
        onOpenPagesGrid={() => setIsPagesGridOpen(true)}
        onTogglePagesSidebar={() => setIsPagesSidebarOpen((open) => !open)}
        isPagesSidebarOpen={isPagesSidebarOpen}
        onSecretUnlock={() => {
          setViewMode((prev) => {
            if (prev === 'secret-player') return prev;
            secretReturnViewRef.current = prev;
            return 'secret-player';
          });
        }}
      />

      {/* 2. Main App Body */}
      <main className="flex-1 relative overflow-hidden">
        {viewMode === 'home' && (
          <HomePage
            pages={pages}
            currentPageIndex={safePageIndex}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            uploadedBooksCount={uploadedBooks.length}
            onNavigate={setViewMode}
            onOpenNCTBGrade={(grade) => {
              setSelectedNCTBGrade(grade);
              setViewMode('nctb');
            }}
            onSelectBoardPage={(idx) => {
              setViewMode('whiteboard');
              window.setTimeout(() => handleSelectPage(idx), 60);
            }}
            onAddNewBoardPage={() => {
              handleAddPage();
              setViewMode('whiteboard');
            }}
            onOpenPagesGrid={() => setIsPagesGridOpen(true)}
            onOpenSettings={() => setViewMode('settings')}
            onOpenClassroomTools={() => setIsClassroomToolsOpen(true)}
            onToggleSpotlight={() => setSpotlightActive((s) => !s)}
            onToggleCurtain={() => setCurtainActive((c) => !c)}
            onToggleRuler={() => setRulerActive((r) => !r)}
          />
        )}

        {viewMode === 'whiteboard' && renderWhiteboard(true)}

        {viewMode === 'nctb' && (
          <NCTBReader
            initialGrade={selectedNCTBGrade}
            uploadedBooks={uploadedBooks}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            onOpenUploadedBook={(id) => handleOpenUploadedBook(id, false)}
            onRefreshBooks={handleRefreshBooks}
            onQuizBook={(id) => {
              setQuizHandoff({ bookId: id, page: 1 });
              setViewMode('quiz');
            }}
            onOpenSettings={() => setViewMode('settings')}
            onSendToWhiteboard={handleSendToWhiteboard}
            onOpenSplitScreen={() => {
              setSplitLeftType('nctb');
              setViewMode('split');
            }}
          />
        )}

        {viewMode === 'pdf' && (
          <PDFReader
            initialFile={activePdfFile}
            initialBookUrl={activePdfStream}
            uploadedBooks={uploadedBooks}
            onOpenUploadedBook={(id) => handleOpenUploadedBook(id, false)}
            onOpenSettings={() => setViewMode('settings')}
            onSendToWhiteboard={handleSendToWhiteboard}
            onQuizFromPdf={(file, page, bookId) => {
              setQuizHandoff({
                file: bookId ? null : file || activePdfFile,
                bookId: bookId || activePdfStream?.id || null,
                page,
              });
              setViewMode('quiz');
            }}
            onOpenSplitScreen={() => {
              setSplitLeftType('pdf');
              setViewMode('split');
            }}
          />
        )}

        {viewMode === 'pptx' && (
          <PPTXPlayer
            onSendToWhiteboard={handleSendToWhiteboard}
            onOpenSplitScreen={() => {
              setSplitLeftType('pptx');
              setViewMode('split');
            }}
          />
        )}

        {viewMode === 'lab' && <Lab3DView />}

        {viewMode === 'quiz' && (
          <QuizView
            uploadedBooks={uploadedBooks}
            initialBookId={quizHandoff?.bookId}
            initialFile={quizHandoff?.file}
            initialPage={quizHandoff?.page}
            onConsumeInitial={() => setQuizHandoff(null)}
            onOpenSettings={() => setViewMode('settings')}
            onSendToWhiteboard={handleSendToWhiteboard}
          />
        )}

        {viewMode === 'settings' && (
          <SettingsView
            uploadedBooks={uploadedBooks}
            onBookUploaded={(book) => setUploadedBooks((prev) => [book, ...prev])}
            onDeleteBook={handleDeleteUploadedBook}
            onOpenUploadedBook={(id) => handleOpenUploadedBook(id, false)}
            onRefreshBooks={handleRefreshBooks}
            palmRejection={palmRejection}
            onTogglePalmRejection={() => setPalmRejection((p) => !p)}
            defaultBackground={currentPage.background}
            onChangeDefaultBackground={handleSelectBackground}
            hasCustomBackground={Boolean(currentPage.customBackground)}
            onApplyCustomBackground={handleApplyCustomBackground}
            onClearCustomBackground={handleClearCustomBackground}
            uiTheme={uiTheme}
            onChangeUITheme={handleChangeUITheme}
            onClearAllSaves={handleClearAllSaves}
            savedPagesCount={pages.length}
            soundMode={soundMode}
            onSoundModeChange={handleSoundModeChange}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            rollRange={rollRange}
            onRollRangeChange={handleRollRangeChange}
          />
        )}

        {viewMode === 'split' && (
          <SplitViewContainer
            activeLeftType={splitLeftType}
            onSelectLeftType={setSplitLeftType}
            showControls={splitControlsOpen}
            onToggleControls={() => setSplitControlsOpen((s) => !s)}
            leftContent={
              splitLeftType === 'nctb' ? (
                <NCTBReader
                  initialGrade={selectedNCTBGrade}
                  uploadedBooks={uploadedBooks}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={handleToggleFavorite}
                  onOpenUploadedBook={(id) => handleOpenUploadedBook(id, true)}
                  onOpenSettings={() => setViewMode('settings')}
                  onSendToWhiteboard={handleSendToWhiteboard}
                  onOpenSplitScreen={() => {}}
                  hideToolbar={!splitControlsOpen}
                />
              ) : splitLeftType === 'pdf' ? (
                <PDFReader
                  initialFile={activePdfFile}
                  initialBookUrl={activePdfStream}
                  uploadedBooks={uploadedBooks}
                  onOpenUploadedBook={(id) => handleOpenUploadedBook(id, true)}
                  onOpenSettings={() => setViewMode('settings')}
                  onSendToWhiteboard={handleSendToWhiteboard}
                  onOpenSplitScreen={() => {}}
                  hideToolbar={!splitControlsOpen}
                />
              ) : (
                <PPTXPlayer
                  onSendToWhiteboard={handleSendToWhiteboard}
                  onOpenSplitScreen={() => {}}
                  hideToolbar={!splitControlsOpen}
                />
              )
            }
            rightContent={renderWhiteboard(false)}
          />
        )}
      </main>

      {/* 3. Whiteboard Pages Grid-View Pop-up */}
      <WhiteboardPagesGridModal
        isOpen={isPagesGridOpen}
        pages={pages}
        currentPageIndex={safePageIndex}
        onClose={() => setIsPagesGridOpen(false)}
        onSelectPage={(idx) => {
          if (viewMode === 'home') {
            setViewMode('whiteboard');
            window.setTimeout(() => handleSelectPage(idx), 60);
          } else {
            handleSelectPage(idx);
          }
        }}
        onAddPage={() => {
          handleAddPage();
          if (viewMode === 'home') {
            setViewMode('whiteboard');
          }
        }}
        onDuplicatePage={handleDuplicatePage}
        onDeletePage={handleDeletePageByIndex}
        onRenamePage={handleRenamePage}
      />

      {/* 4. Floating Smartboard Classroom Tools Dock */}
      <ClassroomTools
        isOpen={isClassroomToolsOpen}
        onClose={() => setIsClassroomToolsOpen(false)}
        onInsertFormula={handleInsertFormula}
        spotlightActive={spotlightActive}
        onToggleSpotlight={() => setSpotlightActive(!spotlightActive)}
        curtainActive={curtainActive}
        onToggleCurtain={() => setCurtainActive(!curtainActive)}
        rulerActive={rulerActive}
        onToggleRuler={() => setRulerActive(!rulerActive)}
        compassActive={compassActive}
        onToggleCompass={() => setCompassActive(!compassActive)}
        protractorActive={protractorActive}
        onToggleProtractor={() => setProtractorActive(!protractorActive)}
        rollRange={rollRange}
      />

      {/* 5. Interactive Smartboard Overlays */}
      {spotlightActive && (
        <SpotlightOverlay onClose={() => setSpotlightActive(false)} />
      )}

      {curtainActive && (
        <CurtainOverlay onClose={() => setCurtainActive(false)} />
      )}

      {rulerActive && (
        <ScreenRuler onClose={() => setRulerActive(false)} />
      )}

      {compassActive && (
        <CompassOverlay
          inkColor={currentColor}
          onClose={() => setCompassActive(false)}
          onDrawPoints={(pts) => {
            if (viewMode !== 'whiteboard' && viewMode !== 'split') {
              setViewMode('whiteboard');
            }
            pushHistory(currentPage);
            const stroke = {
              id: `compass_${Date.now()}`,
              tool: 'pen' as const,
              color: currentColor,
              size: currentSize,
              opacity: 1,
              points: pts,
            };
            setPages((prev) =>
              prev.map((p) =>
                p.id === currentPage.id ? { ...p, strokes: [...p.strokes, stroke] } : p
              )
            );
          }}
        />
      )}

      {protractorActive && (
        <ProtractorOverlay
          onClose={() => setProtractorActive(false)}
          onStampAngle={(polylines) => {
            if (viewMode !== 'whiteboard' && viewMode !== 'split') {
              setViewMode('whiteboard');
            }
            pushHistory(currentPage);
            const now = Date.now();
            const newStrokes = polylines.map((pts, idx) => ({
              id: `angle_${now}_${idx}`,
              tool: 'pen' as const,
              color: idx === 1 ? '#2563eb' : currentColor,
              size: Math.max(2, idx === 2 ? Math.round(currentSize * 0.7) : currentSize),
              opacity: 1,
              points: pts,
            }));
            setPages((prev) =>
              prev.map((p) =>
                p.id === currentPage.id ? { ...p, strokes: [...p.strokes, ...newStrokes] } : p
              )
            );
          }}
        />
      )}
      {viewMode === 'secret-player' && (
        <HiddenMediaPlayer
          onExit={() => setViewMode(secretReturnViewRef.current || 'home')}
        />
      )}
      {openingBookTitle && (
        <div className="fixed inset-0 z-50 bg-neutral-900/35 backdrop-blur-xs flex items-center justify-center p-6">
          <div className="w-full max-w-sm bg-white border border-neutral-200 rounded-2xl shadow-xl">
            <BookLoadingAnimation
              title={openingBookTitle}
              statusLabel="Opening book…"
            />
          </div>
        </div>
      )}
    </div>
  );
}
