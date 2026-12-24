import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  BrainCircuit,
  BookOpen,
  FileText,
  AlignLeft,
  Upload,
  Sparkles,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Send,
  Lightbulb,
  BookMarked,
  AlertCircle,
  Settings,
  Cpu,
  ScanText,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  QuizDifficulty,
  QuizQuestion,
  QuizQuestionType,
  SavedQuiz,
  UploadedBook,
} from '../types';
import { offlineLibrary } from '../services/offlineLibrary';
import { storageService } from '../services/storage';
import { soundEffects } from '../services/audio';
import { SpringToggle } from './ui/SpringToggle';
import { InkToggle } from './ui/SignatureToggles';
import {
  BANGLA_OPTION_LABELS,
  ENGLISH_OPTION_LABELS,
  toBanglaDigits,
} from '../services/banglaDecoder';
import {
  detectOnDeviceAI,
  extractPdfPagesText,
  formatQuizForWhiteboard,
  generateQuizFromPages,
  getPdfPageCount,
  OnDeviceAIStatus,
  QuizGenerationProgress,
  renderPdfPagePreview,
} from '../services/localQuizAI';
import { SlidingTabs } from './ui/SlidingTabs';
import { VelocitySlider } from './ui/VelocitySlider';
import { HoldToDeleteButton } from './ui/HoldToDeleteButton';
import { PdfOcrConverter } from './PdfOcrConverter';
import { makeBookKey, OcrConvertedPage, PdfSource } from '../services/pdfOcrConverter';

async function resolveBookPdfSource(book: UploadedBook): Promise<PdfSource | null> {
  if (book.id.startsWith('bundled::')) {
    const relPath = book.id.slice('bundled::'.length);
    const url = book.bundledUrl || `/__bundled-books__/file/${encodeURIComponent(relPath)}`;
    return {
      url,
      fileName: book.fileName || relPath.split('/').pop() || 'book.pdf',
      fileSize: book.fileSize || 0,
    };
  }
  return offlineLibrary.getUploadedBookFile(book.id);
}

type QuizTab = 'create' | 'convert' | 'practice' | 'saved';
type SourceKind = 'book' | 'pdf' | 'text';
type ExamPattern = 'nctb' | 'general';

interface QuizViewProps {
  uploadedBooks: UploadedBook[];
  initialBookId?: string | null;
  initialFile?: File | null;
  initialPage?: number | null;
  onConsumeInitial?: () => void;
  onOpenSettings: () => void;
  onSendToWhiteboard: (title: string, content: string) => void;
}

const MODE_TABS: { id: QuizTab; label: string }[] = [
  { id: 'create', label: 'Create' },
  { id: 'convert', label: 'Convert' },
  { id: 'practice', label: 'Practice' },
  { id: 'saved', label: 'Saved' },
];

const SOURCE_TABS: { id: SourceKind; label: string; icon: React.ReactNode }[] = [
  { id: 'book', label: 'Books', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'pdf', label: 'Local PDF', icon: <FileText className="w-3.5 h-3.5" /> },
  { id: 'text', label: 'Paste Text', icon: <AlignLeft className="w-3.5 h-3.5" /> },
];

const PATTERN_TABS: { id: ExamPattern; label: string }[] = [
  { id: 'nctb', label: 'NCTB Style' },
  { id: 'general', label: 'General' },
];

const DIFFICULTY_TABS: { id: QuizDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

const QUESTION_TYPE_META: { id: QuizQuestionType; label: string }[] = [
  { id: 'mcq', label: 'MCQ' },
  { id: 'multi_mcq', label: 'i, ii, iii MCQ' },
  { id: 'cq', label: 'CQ (সৃজনশীল)' },
  { id: 'fill', label: 'Fill Blank' },
  { id: 'truefalse', label: 'True / False' },
  { id: 'short', label: 'Short Answer' },
];

function normalizeAnswer(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[.,;:!?'"“”‘’()[\]{}।॥\-—–]/g, '')
    .replace(/\s+/g, ' ');
}

function isFillMatch(userInput: string, expected: string): boolean {
  const u = normalizeAnswer(userInput);
  const e = normalizeAnswer(expected);
  if (!u || !e) return false;
  if (u === e) return true;
  if (e.length >= 4 && (e.includes(u) || u.includes(e)) && Math.abs(u.length - e.length) <= 2) {
    return true;
  }
  return false;
}

function getTypeBadge(q: QuizQuestion): string {
  if (q.type === 'mcq') return q.isBangla ? 'বহুনির্বাচনি' : 'MCQ';
  if (q.type === 'multi_mcq') return q.isBangla ? 'বহুপদী (i,ii,iii)' : 'Multi-Statement';
  if (q.type === 'cq') return q.isBangla ? 'সৃজনশীল (CQ)' : 'Creative (CQ)';
  if (q.type === 'fill') return q.isBangla ? 'শূন্যস্থান' : 'Fill Blank';
  if (q.type === 'truefalse') return q.isBangla ? 'সত্য/মিথ্যা' : 'True / False';
  return q.isBangla ? 'সংক্ষিপ্ত' : 'Short Answer';
}

export const QuizView: React.FC<QuizViewProps> = ({
  uploadedBooks,
  initialBookId,
  initialFile,
  initialPage,
  onConsumeInitial,
  onOpenSettings,
  onSendToWhiteboard,
}) => {
  const [activeTab, setActiveTab] = useState<QuizTab>('create');
  const [sourceKind, setSourceKind] = useState<SourceKind>(() =>
    uploadedBooks.length > 0 ? 'book' : 'text'
  );
  const [selectedBookId, setSelectedBookId] = useState<string>(uploadedBooks[0]?.id || '');
  const [localPdfFile, setLocalPdfFile] = useState<File | null>(null);
  const [pastedTitle, setPastedTitle] = useState('');
  const [pastedText, setPastedText] = useState('');

  const [pdfPageCount, setPdfPageCount] = useState<number>(0);
  const [fromPage, setFromPage] = useState<number>(1);
  const [toPage, setToPage] = useState<number>(10);
  const [bookPageOffset, setBookPageOffset] = useState<number>(0);

  const [examPattern, setExamPattern] = useState<ExamPattern>('nctb');
  const [questionCount, setQuestionCount] = useState<number>(8);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [selectedTypes, setSelectedTypes] = useState<QuizQuestionType[]>([
    'mcq',
    'multi_mcq',
    'cq',
  ]);
  const [onDeviceAI, setOnDeviceAI] = useState<OnDeviceAIStatus>({
    available: false,
    label: 'Offline NCTB NLP',
  });
  const [useOnDeviceModel, setUseOnDeviceModel] = useState<boolean>(true);

  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<QuizGenerationProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scannedPreviewUrl, setScannedPreviewUrl] = useState<string | null>(null);
  const [bijoyNotice, setBijoyNotice] = useState(false);
  const [converterHandoff, setConverterHandoff] = useState<{
    bookId?: string | null;
    file?: File | null;
    fromPage: number;
    toPage: number;
    autoStartSignal: number;
  } | null>(null);

  const [savedQuizzes, setSavedQuizzes] = useState<SavedQuiz[]>(() =>
    storageService.getSavedQuizzes()
  );
  const [activeQuiz, setActiveQuiz] = useState<SavedQuiz | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { value: string; isCorrect: boolean }>>({});
  const [fillDraft, setFillDraft] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [showShortAnswer, setShowShortAnswer] = useState(false);
  const [revealedCqParts, setRevealedCqParts] = useState<Record<string, boolean>>({});
  const [showResults, setShowResults] = useState(false);
  const [reviewMistakesOnly, setReviewMistakesOnly] = useState(false);
  const [includeAnswersOnSend, setIncludeAnswersOnSend] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const userPickedSourceRef = useRef<boolean>(false);

  useEffect(() => {
    detectOnDeviceAI().then((status) => {
      setOnDeviceAI(status);
    });
  }, []);

  useEffect(() => {
    if (uploadedBooks.length > 0) {
      if (!selectedBookId) {
        setSelectedBookId(uploadedBooks[0].id);
      }
      if (!userPickedSourceRef.current && !initialFile && sourceKind === 'text') {
        setSourceKind('book');
      }
    }
  }, [uploadedBooks, selectedBookId, initialFile, sourceKind]);

  useEffect(() => {
    if (initialFile) {
      userPickedSourceRef.current = true;
      setSourceKind('pdf');
      setLocalPdfFile(initialFile);
      setActiveTab('create');
      if (initialPage && initialPage >= 1) {
        setFromPage(initialPage);
        setToPage(initialPage + 7);
      }
      onConsumeInitial?.();
      return;
    }
    if (initialBookId) {
      userPickedSourceRef.current = true;
      setSourceKind('book');
      setSelectedBookId(initialBookId);
      setActiveTab('create');
      if (initialPage && initialPage >= 1) {
        setFromPage(initialPage);
        setToPage(initialPage + 7);
      }
      onConsumeInitial?.();
    }
  }, [initialBookId, initialFile, initialPage, onConsumeInitial]);

  useEffect(() => {
    let cancelled = false;
    const inspect = async () => {
      try {
        if (sourceKind === 'book' && selectedBookId) {
          const book = uploadedBooks.find((b) => b.id === selectedBookId);
          if (!book) return;
          const source = await resolveBookPdfSource(book);
          if (!source || cancelled) return;
          const count = await getPdfPageCount(source);
          if (cancelled) return;
          const offset = storageService.getBookPageOffset(makeBookKey(source));
          setPdfPageCount(count);
          setBookPageOffset(offset);
          setFromPage((prev) => Math.max(1, Math.min(prev, count)));
          setToPage((prev) => {
            if (prev < 1 || prev > count) return Math.min(count, 10);
            return prev;
          });
        } else if (sourceKind === 'pdf' && localPdfFile) {
          const count = await getPdfPageCount(localPdfFile);
          if (cancelled) return;
          const offset = storageService.getBookPageOffset(makeBookKey(localPdfFile));
          setPdfPageCount(count);
          setBookPageOffset(offset);
          setFromPage((prev) => Math.max(1, Math.min(prev, count)));
          setToPage((prev) => {
            if (prev < 1 || prev > count) return Math.min(count, 10);
            return prev;
          });
        } else {
          setPdfPageCount(0);
          setBookPageOffset(0);
        }
      } catch (err) {
        console.warn('[QuizView] Could not inspect PDF page count:', err);
        if (!cancelled) setPdfPageCount(0);
      }
    };
    inspect();
    return () => {
      cancelled = true;
    };
  }, [sourceKind, selectedBookId, localPdfFile, uploadedBooks]);

  const handlePatternChange = (next: ExamPattern) => {
    setExamPattern(next);
    if (next === 'nctb') {
      setSelectedTypes(['mcq', 'multi_mcq', 'cq']);
    } else {
      setSelectedTypes(['mcq', 'fill', 'truefalse']);
    }
  };

  const toggleQuestionType = (type: QuizQuestionType) => {
    soundEffects.playToggle(!selectedTypes.includes(type));
    setSelectedTypes((prev) => {
      if (prev.includes(type)) {
        if (prev.length === 1) return prev;
        return prev.filter((t) => t !== type);
      }
      return [...prev, type];
    });
  };

  const resetPracticeState = useCallback((quiz: SavedQuiz) => {
    setActiveQuiz(quiz);
    setCurrentIndex(0);
    setAnswers({});
    setFillDraft('');
    setShowHint(false);
    setShowShortAnswer(false);
    setRevealedCqParts({});
    setShowResults(false);
    setReviewMistakesOnly(false);
    setActiveTab('practice');
  }, []);

  const handleGenerate = async () => {
    setErrorMsg(null);
    setScannedPreviewUrl(null);
    setBijoyNotice(false);
    setIsGenerating(true);
    soundEffects.playClick(660);

    try {
      let sourceName = 'Notes';
      let pageRange: string | undefined;
      let pages: { pdfPage: number; bookPage?: number; text: string }[] = [];

      if (sourceKind === 'text') {
        const trimmed = pastedText.trim();
        if (trimmed.length < 40) {
          setErrorMsg('Paste at least a short Bangla or English paragraph (40+ characters).');
          setIsGenerating(false);
          soundEffects.playError();
          return;
        }
        sourceName = pastedTitle.trim() || 'Pasted Notes';
        pages = [{ pdfPage: 1, text: trimmed }];
      } else {
        let pdfSource: PdfSource | null = null;
        if (sourceKind === 'book') {
          const book = uploadedBooks.find((b) => b.id === selectedBookId);
          if (!book) {
            setErrorMsg('Upload a book in Settings first, or switch to Local PDF / Paste Text.');
            setIsGenerating(false);
            soundEffects.playError();
            return;
          }
          sourceName = book.title;
          pdfSource = await resolveBookPdfSource(book);
        } else {
          if (!localPdfFile) {
            setErrorMsg('Choose a local PDF file from your device first.');
            setIsGenerating(false);
            soundEffects.playError();
            return;
          }
          sourceName = localPdfFile.name.replace(/\.pdf$/i, '');
          pdfSource = localPdfFile;
        }

        if (!pdfSource) {
          setErrorMsg('Could not open the selected PDF file from offline storage.');
          setIsGenerating(false);
          soundEffects.playError();
          return;
        }

        const safeFrom = Math.max(1, Math.min(fromPage, pdfPageCount || fromPage));
        const safeTo = Math.max(
          safeFrom,
          Math.min(toPage, pdfPageCount ? Math.min(pdfPageCount, safeFrom + 39) : safeFrom + 39)
        );
        const offset = storageService.getBookPageOffset(makeBookKey(pdfSource));
        pageRange =
          offset !== 0
            ? `Book p.${safeFrom + offset}–${safeTo + offset} (PDF ${safeFrom}–${safeTo})`
            : `Pages ${safeFrom}–${safeTo}`;

        const extraction = await extractPdfPagesText(pdfSource, safeFrom, safeTo, offset, (p) => {
          setProgress(p);
        });

        pages = extraction.pages;
        if (extraction.diagnostics.detectedBijoy) {
          setBijoyNotice(true);
        }

        if (extraction.diagnostics.isScanned) {
          const preview = await renderPdfPagePreview(pdfSource, safeFrom);
          setScannedPreviewUrl(preview);
          setErrorMsg(
            `PDF pages ${safeFrom}–${safeTo} appear to be scanned images without a selectable text layer. Try a different page range or paste the page text directly to generate NCTB quizzes offline.`
          );
          setIsGenerating(false);
          setProgress(null);
          soundEffects.playError();
          return;
        }
      }

      const result = await generateQuizFromPages(pages, {
        count: questionCount,
        difficulty,
        types: selectedTypes,
        nctbMode: examPattern === 'nctb',
        useOnDeviceModel: onDeviceAI.available && useOnDeviceModel,
        onProgress: (p) => setProgress(p),
      });

      if (result.questions.length === 0) {
        setErrorMsg(
          'Not enough clear sentences were found in that range. Expand the page range (e.g. 10–15 pages) or paste the chapter text directly.'
        );
        setIsGenerating(false);
        setProgress(null);
        soundEffects.playError();
        return;
      }

      const quiz: SavedQuiz = {
        id: `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: pageRange ? `${sourceName} · ${pageRange}` : sourceName,
        sourceName,
        sourceType: sourceKind,
        pageRange,
        difficulty,
        engineLabel: result.engineLabel,
        questions: result.questions,
        keyConcepts: result.keyConcepts,
        createdAt: Date.now(),
        attempts: 0,
      };

      storageService.saveQuiz(quiz);
      setSavedQuizzes(storageService.getSavedQuizzes());
      soundEffects.playWinnerChime();

      await new Promise((r) => setTimeout(r, 240));
      setIsGenerating(false);
      setProgress(null);
      resetPracticeState(quiz);
    } catch (err) {
      console.error('Local quiz generation failed:', err);
      setErrorMsg('Could not read that PDF offline. Verify the file is not corrupted or password-locked.');
      setIsGenerating(false);
      setProgress(null);
      soundEffects.playError();
    }
  };

  const practiceQuestions: QuizQuestion[] = activeQuiz
    ? reviewMistakesOnly
      ? activeQuiz.questions.filter((q) => answers[q.id] && !answers[q.id].isCorrect)
      : activeQuiz.questions
    : [];

  const currentQ = practiceQuestions[currentIndex] || null;
  const currentAns = currentQ ? answers[currentQ.id] : undefined;

  const answeredCount = activeQuiz
    ? activeQuiz.questions.filter((q) => answers[q.id] !== undefined).length
    : 0;
  const correctCount = activeQuiz
    ? activeQuiz.questions.filter((q) => answers[q.id]?.isCorrect).length
    : 0;
  const scorePercent =
    activeQuiz && activeQuiz.questions.length > 0
      ? Math.round((correctCount / activeQuiz.questions.length) * 100)
      : 0;

  const recordAnswer = useCallback(
    (question: QuizQuestion, value: string, isCorrect: boolean) => {
      setAnswers((prev) => ({ ...prev, [question.id]: { value, isCorrect } }));
      if (isCorrect) {
        soundEffects.playHeartFill(true);
      } else {
        soundEffects.playError();
      }
    },
    []
  );

  const handleFinishQuiz = useCallback(() => {
    if (!activeQuiz) return;
    setShowResults(true);
    const total = activeQuiz.questions.length;
    const correct = activeQuiz.questions.filter((q) => answers[q.id]?.isCorrect).length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    storageService.updateQuizScore(activeQuiz.id, pct);
    setSavedQuizzes(storageService.getSavedQuizzes());
    setActiveQuiz((prev) =>
      prev
        ? {
            ...prev,
            attempts: (prev.attempts || 0) + 1,
            bestScore: prev.bestScore === undefined ? pct : Math.max(prev.bestScore, pct),
          }
        : prev
    );
    if (pct >= 80) {
      soundEffects.playWinnerChime();
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
    } else {
      soundEffects.playClick(580);
    }
  }, [activeQuiz, answers]);

  const goNext = useCallback(() => {
    if (!practiceQuestions.length) return;
    if (currentIndex + 1 < practiceQuestions.length) {
      soundEffects.playPageFlip();
      setCurrentIndex((i) => i + 1);
      setFillDraft('');
      setShowHint(false);
      setShowShortAnswer(false);
      setRevealedCqParts({});
    } else if (!reviewMistakesOnly) {
      handleFinishQuiz();
    } else {
      setReviewMistakesOnly(false);
      setShowResults(true);
    }
  }, [practiceQuestions.length, currentIndex, reviewMistakesOnly, handleFinishQuiz]);

  const goPrev = useCallback(() => {
    if (currentIndex > 0) {
      soundEffects.playPageFlip();
      setCurrentIndex((i) => i - 1);
      setFillDraft('');
      setShowHint(false);
      setShowShortAnswer(false);
      setRevealedCqParts({});
    }
  }, [currentIndex]);

  useEffect(() => {
    if (activeTab !== 'practice' || showResults || !currentQ) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (!inInput && !currentAns && currentQ.options && currentQ.options.length > 0) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx >= 0 && idx < currentQ.options.length) {
          e.preventDefault();
          const chosen = currentQ.options[idx];
          recordAnswer(currentQ, chosen, idx === currentQ.correctIndex);
          return;
        }
      }
      if (!inInput && e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (!inInput && e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (!inInput && e.key === 'Enter' && currentAns) {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab, showResults, currentQ, currentAns, recordAnswer, goNext, goPrev]);

  const handleSendQuizToBoard = (quiz: SavedQuiz, singleQuestion?: QuizQuestion) => {
    soundEffects.playWinnerChime();
    if (singleQuestion) {
      const body = formatQuizForWhiteboard(
        `${quiz.sourceName} — Question`,
        [singleQuestion],
        includeAnswersOnSend
      );
      onSendToWhiteboard('Quiz Question', body);
    } else {
      const body = formatQuizForWhiteboard(quiz.title, quiz.questions, includeAnswersOnSend);
      onSendToWhiteboard('Offline Quiz', body);
    }
  };

  return (
    <div className="w-full h-full bg-neutral-50 text-neutral-900 flex flex-col overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 py-2.5 bg-white border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrainCircuit className="w-4 h-4 text-neutral-900 shrink-0" />
          <h2 className="text-sm font-semibold text-neutral-900 truncate">Local AI Quiz</h2>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[10px] font-medium text-neutral-600">
            <Cpu className="w-3 h-3" />
            {onDeviceAI.label}
          </span>
        </div>

        <SlidingTabs items={MODE_TABS} value={activeTab} onChange={setActiveTab} />

        <div className="flex items-center gap-2">
          {activeQuiz && (
            <button
              type="button"
              onClick={() => handleSendQuizToBoard(activeQuiz)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-medium transition whitespace-nowrap cursor-pointer"
              title="Send quiz questions to Whiteboard"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Send to Board</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <AnimatePresence mode="wait">
          {/* ==================== CREATE TAB ==================== */}
          {activeTab === 'create' && (
            <motion.div
              key="quiz-create"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="max-w-3xl mx-auto space-y-5"
            >
              {isGenerating && progress ? (
                <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-5 overflow-hidden relative">
                  <div
                    className="pointer-events-none absolute inset-0 opacity-40"
                    style={{
                      background:
                        'linear-gradient(105deg, transparent 35%, rgba(23,23,23,0.06) 50%, transparent 65%)',
                      backgroundSize: '200% 100%',
                      animation: 'quiz-shimmer-sweep 1.5s linear infinite',
                    }}
                  />
                  <style>{`@keyframes quiz-shimmer-sweep { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }`}</style>

                  <div className="flex items-center justify-between gap-3 relative z-10">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                        Running Locally Offline
                      </p>
                      <h3 className="text-base font-bold text-neutral-900 mt-0.5 font-['Hind_Siliguri',sans-serif]">
                        {progress.message}
                      </h3>
                    </div>
                    <span className="text-xl font-bold font-mono tabular-nums text-neutral-900">
                      {progress.percent}%
                    </span>
                  </div>

                  <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden relative z-10">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(6, progress.percent)}%` }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full bg-neutral-900 rounded-full"
                    />
                  </div>

                  {progress.conceptsPreview.length > 0 && (
                    <div className="space-y-2 relative z-10">
                      <p className="text-[11px] text-neutral-500">
                        Top concepts detected from your pages:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {progress.conceptsPreview.map((term, i) => (
                          <motion.span
                            key={term}
                            initial={{ opacity: 0, scale: 0.88 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: i * 0.04 }}
                            className="px-2.5 py-1 rounded-md bg-neutral-100 border border-neutral-200 text-xs font-medium text-neutral-800 font-['Hind_Siliguri',sans-serif]"
                          >
                            {term}
                          </motion.span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Source Card */}
                  <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-neutral-900">1. Choose Source</h3>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          Reads English &amp; বাংলা Unicode + Bijoy/SutonnyMJ PDFs offline.
                        </p>
                      </div>
                      <SlidingTabs
                        items={SOURCE_TABS}
                        value={sourceKind}
                        onChange={(next) => {
                          userPickedSourceRef.current = true;
                          setSourceKind(next);
                          setErrorMsg(null);
                          setScannedPreviewUrl(null);
                        }}
                      />
                    </div>

                    {sourceKind === 'book' && (
                      <div className="space-y-3">
                        {uploadedBooks.length === 0 ? (
                          <div className="border border-dashed border-neutral-300 rounded-xl p-6 text-center space-y-3 bg-neutral-50">
                            <BookOpen className="w-7 h-7 text-neutral-400 mx-auto" />
                            <div className="space-y-1">
                              <p className="text-xs font-semibold text-neutral-900">
                                No uploaded books yet
                              </p>
                              <p className="text-xs text-neutral-500">
                                Upload your PDF books in Settings, or use Local PDF / Paste Text.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                soundEffects.playClick(620);
                                onOpenSettings();
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition cursor-pointer"
                            >
                              <Settings className="w-3.5 h-3.5" />
                              <span>Upload in Settings</span>
                            </button>
                          </div>
                        ) : (
                          <select
                            value={selectedBookId}
                            onChange={(e) => {
                              soundEffects.playClick(600);
                              setSelectedBookId(e.target.value);
                              setErrorMsg(null);
                              setScannedPreviewUrl(null);
                            }}
                            className="w-full px-3 py-2.5 rounded-lg bg-neutral-50 border border-neutral-200 text-xs font-medium text-neutral-900 focus:outline-none focus:border-neutral-900 cursor-pointer font-['Hind_Siliguri',sans-serif]"
                          >
                            {uploadedBooks.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.isBundled ? '[Built-in] ' : ''}
                                {b.title} ({b.grade}{b.subject ? ` · ${b.subject}` : ''})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}

                    {sourceKind === 'pdf' && (
                      <div className="space-y-3">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              soundEffects.playPageFlip();
                              setLocalPdfFile(f);
                              setErrorMsg(null);
                              setScannedPreviewUrl(null);
                            }
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full border border-dashed border-neutral-300 hover:border-neutral-900 rounded-xl p-6 text-center bg-neutral-50 hover:bg-neutral-100/70 transition cursor-pointer space-y-2"
                        >
                          <Upload className="w-6 h-6 text-neutral-600 mx-auto" />
                          {localPdfFile ? (
                            <div>
                              <p className="text-xs font-semibold text-neutral-900">
                                {localPdfFile.name}
                              </p>
                              <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                                {(localPdfFile.size / (1024 * 1024)).toFixed(1)} MB
                                {pdfPageCount > 0 ? ` · ${pdfPageCount} PDF pages` : ''} — Click to
                                change
                              </p>
                            </div>
                          ) : (
                            <div>
                              <p className="text-xs font-semibold text-neutral-900">
                                Choose a PDF book from this device
                              </p>
                              <p className="text-[11px] text-neutral-500 mt-0.5">
                                Stays 100% local in your browser memory
                              </p>
                            </div>
                          )}
                        </button>
                      </div>
                    )}

                    {sourceKind === 'text' && (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={pastedTitle}
                          onChange={(e) => setPastedTitle(e.target.value)}
                          placeholder="Chapter or topic title (optional)"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-neutral-900 focus:outline-none focus:border-neutral-900 font-['Hind_Siliguri',sans-serif]"
                        />
                        <textarea
                          value={pastedText}
                          onChange={(e) => setPastedText(e.target.value)}
                          rows={6}
                          placeholder="বাংলা (ইউনিকোড বা বিজয়) অথবা ইংরেজি পাঠ্যবইয়ের অংশ এখানে পেস্ট করুন…"
                          className="w-full px-3 py-2.5 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-neutral-900 leading-relaxed focus:outline-none focus:border-neutral-900 resize-y font-['Hind_Siliguri',sans-serif]"
                        />
                        <div className="flex items-center justify-between text-[11px] text-neutral-500 tabular-nums">
                          <span>Supports NCTB বাংলা &amp; English</span>
                          <span>{pastedText.trim().length} characters</span>
                        </div>
                      </div>
                    )}

                    {sourceKind !== 'text' && pdfPageCount > 0 && (
                      <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-neutral-600 font-medium">PDF Pages</span>
                          <input
                            type="number"
                            min={1}
                            max={pdfPageCount}
                            value={fromPage}
                            onChange={(e) => {
                              const v = Math.max(
                                1,
                                Math.min(pdfPageCount, Number(e.target.value) || 1)
                              );
                              setFromPage(v);
                              if (toPage < v) setToPage(Math.min(pdfPageCount, v + 5));
                            }}
                            className="w-16 px-2 py-1 rounded border border-neutral-200 bg-neutral-50 text-center tabular-nums font-medium"
                          />
                          <span className="text-neutral-400">to</span>
                          <input
                            type="number"
                            min={fromPage}
                            max={pdfPageCount}
                            value={toPage}
                            onChange={(e) => {
                              const v = Math.max(
                                fromPage,
                                Math.min(pdfPageCount, Number(e.target.value) || fromPage)
                              );
                              setToPage(v);
                            }}
                            className="w-16 px-2 py-1 rounded border border-neutral-200 bg-neutral-50 text-center tabular-nums font-medium"
                          />
                          <span className="text-[11px] text-neutral-500 tabular-nums">
                            of {pdfPageCount}
                          </span>
                          {bookPageOffset !== 0 && (
                            <span className="text-[11px] text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded tabular-nums">
                              Book p. {fromPage + bookPageOffset}–{toPage + bookPageOffset}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              soundEffects.playClick(620);
                              setFromPage(1);
                              setToPage(Math.min(pdfPageCount, 10));
                            }}
                            className="px-2 py-1 rounded border border-neutral-200 bg-white hover:bg-neutral-100 text-[11px] text-neutral-700 cursor-pointer"
                          >
                            1–10
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEffects.playClick(620);
                              setFromPage(Math.min(pdfPageCount, 11));
                              setToPage(Math.min(pdfPageCount, 25));
                            }}
                            className="px-2 py-1 rounded border border-neutral-200 bg-white hover:bg-neutral-100 text-[11px] text-neutral-700 cursor-pointer"
                          >
                            11–25
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEffects.playClick(620);
                              setToPage(Math.min(pdfPageCount, fromPage + 24));
                            }}
                            className="px-2 py-1 rounded border border-neutral-200 bg-white hover:bg-neutral-100 text-[11px] text-neutral-700 cursor-pointer"
                          >
                            +25 pages
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Quiz Settings Card */}
                  <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-neutral-900">2. Exam Pattern &amp; Options</h3>
                      <SlidingTabs
                        items={PATTERN_TABS}
                        value={examPattern}
                        onChange={handlePatternChange}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-neutral-700">Questions</span>
                          <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                            {questionCount}
                          </span>
                        </div>
                        <VelocitySlider
                          value={questionCount}
                          min={3}
                          max={25}
                          step={1}
                          onChange={setQuestionCount}
                          formatValue={(v) => `${v} Q`}
                          widthClass="w-full"
                        />
                      </div>

                      <div className="space-y-2">
                        <span className="block text-xs font-medium text-neutral-700">
                          Difficulty
                        </span>
                        <SlidingTabs
                          items={DIFFICULTY_TABS}
                          value={difficulty}
                          onChange={setDifficulty}
                          fullWidth
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="block text-xs font-medium text-neutral-700">
                        Question Types
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {QUESTION_TYPE_META.map((item) => {
                          const active = selectedTypes.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => toggleQuestionType(item.id)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer flex items-center gap-1.5 font-['Hind_Siliguri',sans-serif] ${
                                active
                                  ? 'bg-neutral-900 text-white border-neutral-900'
                                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                              }`}
                            >
                              {active && <Check className="w-3 h-3" />}
                              <span>{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {onDeviceAI.available && (
                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-neutral-100">
                        <div>
                          <span className="text-xs font-medium text-neutral-900 block">
                            Enhance prompts with on-device browser AI
                          </span>
                          <span className="text-[11px] text-neutral-500">
                            Runs locally on your machine with zero cloud calls.
                          </span>
                        </div>
                        <SpringToggle
                          checked={useOnDeviceModel}
                          onChange={setUseOnDeviceModel}
                          label="Enhance prompts with on-device browser AI"
                        />
                      </div>
                    )}

                    {errorMsg && (
                      <div className="p-3.5 rounded-xl bg-neutral-100 border border-neutral-300 space-y-3">
                        <div className="flex items-start gap-2 text-xs text-neutral-800">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-neutral-700" />
                          <span className="leading-relaxed">{errorMsg}</span>
                        </div>
                        {scannedPreviewUrl && (
                          <div className="flex flex-col sm:flex-row gap-3 items-start pt-1">
                            <img
                              src={scannedPreviewUrl}
                              alt="Scanned PDF page preview"
                              className="w-36 rounded-lg border border-neutral-300 shadow-sm shrink-0 bg-white"
                            />
                            <div className="space-y-2 text-[11px] text-neutral-600">
                              <p>
                                This page is stored as a picture inside the PDF (common in scanned NCTB books). Convert it to searchable Unicode Bangla/English text with our built-in OCR converter — converted pages save offline forever.
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEffects.playClick(680);
                                    const endCap = Math.min(toPage, fromPage + 4);
                                    setConverterHandoff({
                                      bookId: sourceKind === 'book' ? selectedBookId : null,
                                      file: sourceKind === 'pdf' ? localPdfFile : null,
                                      fromPage,
                                      toPage: endCap,
                                      autoStartSignal: Date.now(),
                                    });
                                    setErrorMsg(null);
                                    setScannedPreviewUrl(null);
                                    setActiveTab('convert');
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer"
                                >
                                  <ScanText className="w-3.5 h-3.5" />
                                  <span>Convert Scanned Pages (OCR)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEffects.playTabGlide();
                                    setSourceKind('text');
                                    setErrorMsg(null);
                                    setScannedPreviewUrl(null);
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-medium cursor-pointer"
                                >
                                  Paste Text
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {bijoyNotice && (
                      <p className="text-[11px] text-neutral-600 bg-neutral-50 border border-neutral-200 rounded-lg px-3 py-2">
                        Detected legacy Bangla (Bijoy/SutonnyMJ) PDF encoding — automatically decoded to Unicode offline.
                      </p>
                    )}

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[11px] text-neutral-500">
                        {examPattern === 'nctb'
                          ? 'NCTB format: উদ্দীপক + ক–ঘ (CQ) and বহুপদী (i, ii, iii) MCQs.'
                          : 'General format: MCQ, Fill in the Blank & True / False.'}
                      </span>
                      <button
                        type="button"
                        onClick={handleGenerate}
                        className="btn-arrow text-sm"
                      >
                        <Sparkles className="w-4 h-4" />
                        Generate Quiz Offline <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          )}

          {/* ==================== CONVERT TAB (SCANNED PDF OCR) ==================== */}
          {activeTab === 'convert' && (
            <motion.div
              key="quiz-convert"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              <PdfOcrConverter
                uploadedBooks={uploadedBooks}
                initialBookId={
                  converterHandoff?.bookId ?? (sourceKind === 'book' ? selectedBookId : null)
                }
                initialFile={
                  converterHandoff?.file ?? (sourceKind === 'pdf' ? localPdfFile : null)
                }
                initialFromPage={converterHandoff?.fromPage ?? fromPage}
                initialToPage={
                  converterHandoff?.toPage ?? Math.min(toPage, fromPage + 4)
                }
                autoStartSignal={converterHandoff?.autoStartSignal ?? 0}
                onSendToWhiteboard={onSendToWhiteboard}
                onUseConvertedForQuiz={async (title, text, convertedPages: OcrConvertedPage[]) => {
                  setPastedTitle(title);
                  setPastedText(text);
                  setSourceKind('text');
                  setErrorMsg(null);
                  setIsGenerating(true);
                  setActiveTab('create');
                  try {
                    const sourcePages =
                      convertedPages.length > 0 && convertedPages.some((p) => p.text.trim())
                        ? convertedPages.map((p) => ({
                            pdfPage: p.pdfPage,
                            bookPage: p.bookPage,
                            text: p.text,
                          }))
                        : [{ pdfPage: 1, text }];

                    const result = await generateQuizFromPages(sourcePages, {
                      count: questionCount,
                      difficulty,
                      types: selectedTypes,
                      nctbMode: examPattern === 'nctb',
                      useOnDeviceModel: onDeviceAI.available && useOnDeviceModel,
                      onProgress: (p) => setProgress(p),
                    });

                    if (result.questions.length === 0) {
                      setErrorMsg(
                        'Converted text had too few full sentences to build a quiz. Try converting 2–3 more pages or edit the text directly.'
                      );
                      setIsGenerating(false);
                      setProgress(null);
                      soundEffects.playError();
                      return;
                    }

                    const quiz: SavedQuiz = {
                      id: `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                      title: `${title} (OCR)`,
                      sourceName: title,
                      sourceType: 'book',
                      pageRange:
                        convertedPages.length > 0
                          ? `OCR Pages ${convertedPages[0].pdfPage}–${convertedPages[convertedPages.length - 1].pdfPage}`
                          : undefined,
                      difficulty,
                      engineLabel: `${result.engineLabel} · OCR`,
                      questions: result.questions,
                      keyConcepts: result.keyConcepts,
                      createdAt: Date.now(),
                      attempts: 0,
                    };

                    storageService.saveQuiz(quiz);
                    setSavedQuizzes(storageService.getSavedQuizzes());
                    soundEffects.playWinnerChime();
                    setIsGenerating(false);
                    setProgress(null);
                    resetPracticeState(quiz);
                  } catch {
                    setIsGenerating(false);
                    setProgress(null);
                    setErrorMsg('Could not generate a quiz from the converted text.');
                    soundEffects.playError();
                  }
                }}
              />
            </motion.div>
          )}

          {/* ==================== PRACTICE TAB ==================== */}
          {activeTab === 'practice' && (
            <motion.div
              key="quiz-practice"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="max-w-3xl mx-auto space-y-5"
            >
              {!activeQuiz ? (
                <div className="bg-white border border-dashed border-neutral-300 rounded-2xl p-10 text-center space-y-3">
                  <BrainCircuit className="w-8 h-8 text-neutral-400 mx-auto" />
                  <p className="text-sm font-semibold text-neutral-900">No active quiz yet</p>
                  <p className="text-xs text-neutral-500">
                    Generate an NCTB quiz from any book or open a saved quiz.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.playTabGlide();
                      setActiveTab('create');
                    }}
                    className="px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer"
                  >
                    Create Quiz
                  </button>
                </div>
              ) : showResults ? (
                <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider">
                        Quiz Complete
                      </p>
                      <h3 className="text-lg font-bold text-neutral-900 mt-1 font-['Hind_Siliguri',sans-serif]">
                        {activeQuiz.sourceName}
                      </h3>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {activeQuiz.pageRange || 'From Notes'} · {activeQuiz.engineLabel}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-4xl font-extrabold font-mono tabular-nums text-neutral-900">
                        {scorePercent}%
                      </div>
                      <p className="text-xs text-neutral-500 tabular-nums mt-0.5">
                        {correctCount} / {activeQuiz.questions.length} correct
                      </p>
                    </div>
                  </div>

                  {activeQuiz.keyConcepts.length > 0 && (
                    <div className="pt-4 border-t border-neutral-100 space-y-2">
                      <p className="text-xs font-semibold text-neutral-700">Key Concepts Covered</p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeQuiz.keyConcepts.slice(0, 12).map((c) => (
                          <span
                            key={c}
                            className="px-2.5 py-1 rounded-md bg-neutral-100 text-neutral-700 text-[11px] font-medium font-['Hind_Siliguri',sans-serif]"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-neutral-100 space-y-2 max-h-72 overflow-y-auto pr-1">
                    {activeQuiz.questions.map((q, idx) => {
                      const ans = answers[q.id];
                      const ok = ans?.isCorrect;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => {
                            soundEffects.playClick(600);
                            setReviewMistakesOnly(false);
                            setCurrentIndex(idx);
                            setShowResults(false);
                          }}
                          className="w-full text-left px-3 py-2.5 rounded-lg border border-neutral-200 hover:bg-neutral-50 flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0 flex items-center gap-2.5">
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                ok
                                  ? 'bg-neutral-900 text-white'
                                  : 'bg-neutral-100 border border-neutral-300 text-neutral-600'
                              }`}
                            >
                              {ok ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                            </span>
                            <span className="text-xs text-neutral-800 truncate font-['Hind_Siliguri',sans-serif]">
                              {idx + 1}. {q.prompt.replace(/\n/g, ' ')}
                            </span>
                          </div>
                          <span className="text-[11px] text-neutral-500 shrink-0 font-medium">
                            {getTypeBadge(q)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2.5 text-xs text-neutral-600">
                      <InkToggle
                        checked={includeAnswersOnSend}
                        onChange={setIncludeAnswersOnSend}
                        label="Include answer key on board"
                        size="sm"
                      />
                      <span>Include answer key on board</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {activeQuiz.questions.some(
                        (q) => answers[q.id] && !answers[q.id].isCorrect
                      ) && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEffects.playClick(620);
                            setReviewMistakesOnly(true);
                            setCurrentIndex(0);
                            setShowResults(false);
                          }}
                          className="px-3.5 py-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-800 cursor-pointer"
                        >
                          Review Mistakes
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          soundEffects.playPageFlip();
                          resetPracticeState(activeQuiz);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-800 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Retake</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendQuizToBoard(activeQuiz)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Quiz to Board</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                currentQ && (
                  <div className="space-y-4">
                    {/* Top Progress Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-neutral-900 tabular-nums">
                          {reviewMistakesOnly ? 'Mistake ' : 'Question '}
                          {currentIndex + 1} / {practiceQuestions.length}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-neutral-200/70 text-neutral-700 text-[10px] font-medium font-['Hind_Siliguri',sans-serif]">
                          {getTypeBadge(currentQ)}
                        </span>
                        {currentQ.pdfPage !== undefined && activeQuiz.sourceType !== 'text' && (
                          <span className="px-2 py-0.5 rounded border border-neutral-200 bg-white text-neutral-600 text-[10px] font-medium tabular-nums inline-flex items-center gap-1">
                            <BookMarked className="w-3 h-3" />
                            {currentQ.bookPage !== undefined &&
                            currentQ.bookPage !== currentQ.pdfPage
                              ? `Book p.${currentQ.bookPage} · PDF ${currentQ.pdfPage}`
                              : `Page ${currentQ.pdfPage}`}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-neutral-600 tabular-nums">
                        <span>
                          Score: <strong className="text-neutral-900">{correctCount}</strong>/
                          {answeredCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSendQuizToBoard(activeQuiz, currentQ)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 bg-white hover:bg-neutral-100 text-[11px] text-neutral-700 cursor-pointer"
                          title="Send this question to Whiteboard"
                        >
                          <Send className="w-3 h-3" />
                          <span>Board</span>
                        </button>
                      </div>
                    </div>

                    <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                      <motion.div
                        animate={{
                          width: `${((currentIndex + 1) / practiceQuestions.length) * 100}%`,
                        }}
                        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full bg-neutral-900 rounded-full"
                      />
                    </div>

                    {/* Active Question Card */}
                    <motion.div
                      key={currentQ.id}
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.18 }}
                      className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-5"
                    >
                      {/* NCTB Creative Question (CQ / উদ্দীপক + ক, খ, গ, ঘ) */}
                      {currentQ.type === 'cq' && currentQ.cqParts ? (
                        <div className="space-y-4">
                          <div className="p-4 rounded-xl bg-neutral-50 border-l-4 border-neutral-900 border-y border-r border-neutral-200 space-y-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                              {currentQ.isBangla ? 'উদ্দীপক' : 'Stem'}
                            </span>
                            <p className="text-sm text-neutral-900 leading-relaxed font-['Hind_Siliguri',sans-serif]">
                              {currentQ.stem}
                            </p>
                          </div>

                          <div className="space-y-2.5">
                            {currentQ.cqParts.map((pt) => {
                              const open = !!revealedCqParts[pt.label];
                              return (
                                <div
                                  key={pt.label}
                                  className="rounded-xl border border-neutral-200 bg-white overflow-hidden"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      soundEffects.playClick(640);
                                      setRevealedCqParts((prev) => ({
                                        ...prev,
                                        [pt.label]: !prev[pt.label],
                                      }));
                                    }}
                                    className="w-full px-4 py-3 text-left flex items-start justify-between gap-3 hover:bg-neutral-50 transition cursor-pointer"
                                  >
                                    <div className="space-y-0.5 min-w-0">
                                      <div className="flex items-center gap-2 text-[11px] text-neutral-500 font-medium">
                                        <span className="px-1.5 py-0.5 rounded bg-neutral-900 text-white font-semibold">
                                          {pt.label}
                                        </span>
                                        <span>{pt.level}</span>
                                        <span className="tabular-nums">
                                          ({currentQ.isBangla ? toBanglaDigits(pt.marks) : pt.marks})
                                        </span>
                                      </div>
                                      <p className="text-sm font-medium text-neutral-900 leading-snug font-['Hind_Siliguri',sans-serif] pt-1">
                                        {pt.question}
                                      </p>
                                    </div>
                                    {open ? (
                                      <ChevronUp className="w-4 h-4 text-neutral-500 shrink-0 mt-1" />
                                    ) : (
                                      <ChevronDown className="w-4 h-4 text-neutral-500 shrink-0 mt-1" />
                                    )}
                                  </button>
                                  {open && (
                                    <div className="px-4 py-3 bg-neutral-50 border-t border-neutral-100 text-xs text-neutral-700 leading-relaxed font-['Hind_Siliguri',sans-serif]">
                                      <span className="font-semibold text-neutral-900">
                                        {currentQ.isBangla ? 'নমুনা উত্তর: ' : 'Model Answer: '}
                                      </span>
                                      {pt.answer}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {!currentAns && (
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => recordAnswer(currentQ, 'CQ: Mastered', true)}
                                className="px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{currentQ.isBangla ? 'পেরেছি' : 'Got it'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => recordAnswer(currentQ, 'CQ: Review', false)}
                                className="px-4 py-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>{currentQ.isBangla ? 'পুনরায় দেখব' : 'Need review'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          <p className="text-base sm:text-lg font-semibold text-neutral-900 leading-relaxed whitespace-pre-line font-['Hind_Siliguri',sans-serif]">
                            {currentQ.prompt}
                          </p>

                          {/* NCTB Multi-Statement Block (i, ii, iii) */}
                          {currentQ.type === 'multi_mcq' && currentQ.statements && (
                            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2">
                              {['i', 'ii', 'iii'].map((roman, i) => (
                                <p
                                  key={roman}
                                  className="text-sm text-neutral-800 leading-snug font-['Hind_Siliguri',sans-serif]"
                                >
                                  <span className="font-mono font-semibold mr-2">{roman}.</span>
                                  {currentQ.statements?.[i]}
                                </p>
                              ))}
                              <p className="text-xs font-semibold text-neutral-600 pt-1">
                                {currentQ.isBangla
                                  ? 'নিচের কোনটি সঠিক?'
                                  : 'Which of the following is correct?'}
                              </p>
                            </div>
                          )}

                          {currentQ.hint && !currentAns && (
                            <div>
                              {showHint ? (
                                <p className="text-xs text-neutral-600 bg-neutral-50 border border-neutral-200 rounded-lg px-3 py-2 inline-flex items-center gap-1.5 font-['Hind_Siliguri',sans-serif]">
                                  <Lightbulb className="w-3.5 h-3.5 text-neutral-700 shrink-0" />
                                  <span>{currentQ.hint}</span>
                                </p>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEffects.playClick(700);
                                    setShowHint(true);
                                  }}
                                  className="text-xs text-neutral-500 hover:text-neutral-900 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Lightbulb className="w-3.5 h-3.5" />
                                  <span>Show hint</span>
                                </button>
                              )}
                            </div>
                          )}

                          {/* Options Grid (MCQ, Multi-MCQ, True/False) */}
                          {(currentQ.type === 'mcq' ||
                            currentQ.type === 'multi_mcq' ||
                            currentQ.type === 'truefalse') &&
                            currentQ.options && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {currentQ.options.map((opt, idx) => {
                                  const picked = currentAns?.value === opt;
                                  const isCorrectOpt = idx === currentQ.correctIndex;
                                  let cls =
                                    'bg-neutral-50 border-neutral-200 hover:border-neutral-900 text-neutral-800';
                                  if (currentAns) {
                                    if (isCorrectOpt) {
                                      cls = 'bg-neutral-900 border-neutral-900 text-white';
                                    } else if (picked && !isCorrectOpt) {
                                      cls =
                                        'bg-neutral-100 border-red-400 text-red-800 line-through';
                                    } else {
                                      cls = 'bg-neutral-50 border-neutral-200 text-neutral-400';
                                    }
                                  }
                                  const labels = currentQ.isBangla
                                    ? BANGLA_OPTION_LABELS
                                    : ENGLISH_OPTION_LABELS;
                                  return (
                                    <button
                                      key={`${opt}_${idx}`}
                                      type="button"
                                      disabled={!!currentAns}
                                      onClick={() => recordAnswer(currentQ, opt, isCorrectOpt)}
                                      className={`text-left px-4 py-3 rounded-xl border text-sm font-medium transition flex items-center justify-between gap-2.5 ${cls} ${
                                        currentAns ? 'cursor-default' : 'cursor-pointer'
                                      } font-['Hind_Siliguri',sans-serif]`}
                                    >
                                      <span className="flex items-center gap-2.5 min-w-0">
                                        {currentQ.type !== 'truefalse' && (
                                          <span className="text-xs font-semibold opacity-75 shrink-0">
                                            {labels[idx]})
                                          </span>
                                        )}
                                        <span className="break-words">{opt}</span>
                                      </span>
                                      {currentAns && isCorrectOpt && (
                                        <Check className="w-4 h-4 shrink-0" />
                                      )}
                                      {currentAns && picked && !isCorrectOpt && (
                                        <X className="w-4 h-4 shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                          {currentQ.type === 'fill' && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (currentAns || !fillDraft.trim()) return;
                                const ok = isFillMatch(fillDraft, currentQ.answer);
                                recordAnswer(currentQ, fillDraft.trim(), ok);
                              }}
                              className="flex flex-col sm:flex-row gap-2.5"
                            >
                              <input
                                type="text"
                                value={currentAns ? currentAns.value : fillDraft}
                                onChange={(e) => setFillDraft(e.target.value)}
                                disabled={!!currentAns}
                                placeholder={
                                  currentQ.isBangla
                                    ? 'সঠিক শব্দটি লিখুন…'
                                    : 'Type the missing word or value…'
                                }
                                className="flex-1 px-4 py-2.5 rounded-xl border border-neutral-300 bg-neutral-50 text-sm text-neutral-900 focus:outline-none focus:border-neutral-900 font-['Hind_Siliguri',sans-serif]"
                              />
                              {!currentAns && (
                                <button
                                  type="submit"
                                  className="px-5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium cursor-pointer"
                                >
                                  Check
                                </button>
                              )}
                            </form>
                          )}

                          {currentQ.type === 'short' && (
                            <div className="space-y-3">
                              {!showShortAnswer && !currentAns ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEffects.playClick(640);
                                    setShowShortAnswer(true);
                                  }}
                                  className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer"
                                >
                                  {currentQ.isBangla ? 'বইয়ের উত্তর দেখো' : 'Reveal Book Answer'}
                                </button>
                              ) : (
                                <div className="space-y-3">
                                  <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-sm text-neutral-900 leading-relaxed font-['Hind_Siliguri',sans-serif]">
                                    <span className="text-[11px] font-semibold uppercase text-neutral-500 block mb-1">
                                      {currentQ.isBangla ? 'নমুনা উত্তর' : 'Expected Answer'}
                                    </span>
                                    {currentQ.answer}
                                  </div>
                                  {!currentAns && (
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          recordAnswer(currentQ, 'Self: Correct', true)
                                        }
                                        className="px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        <span>Got it</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          recordAnswer(currentQ, 'Self: Review', false)
                                        }
                                        className="px-4 py-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        <span>Need review</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {currentAns && (
                            <div className="pt-4 border-t border-neutral-100 space-y-2">
                              <div className="flex items-center gap-2 text-xs font-semibold font-['Hind_Siliguri',sans-serif]">
                                {currentAns.isCorrect ? (
                                  <span className="text-neutral-900 inline-flex items-center gap-1">
                                    <Check className="w-4 h-4" />{' '}
                                    {currentQ.isBangla ? 'সঠিক!' : 'Correct'}
                                  </span>
                                ) : (
                                  <span className="text-red-700 inline-flex items-center gap-1">
                                    <X className="w-4 h-4" />{' '}
                                    {currentQ.isBangla ? 'সঠিক উত্তর: ' : 'Answer: '}
                                    {currentQ.answer}
                                  </span>
                                )}
                              </div>
                              {currentQ.type !== 'short' && (
                                <p className="text-xs text-neutral-600 leading-relaxed whitespace-pre-line font-['Hind_Siliguri',sans-serif]">
                                  {currentQ.explanation}
                                </p>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </motion.div>

                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={goPrev}
                        disabled={currentIndex === 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 text-xs font-medium text-neutral-800 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Previous</span>
                      </button>

                      <span className="text-[11px] text-neutral-400 hidden sm:inline">
                        Keys: 1–4 pick · Enter next
                      </span>

                      <button
                        type="button"
                        onClick={goNext}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer"
                      >
                        <span>
                          {currentIndex + 1 === practiceQuestions.length
                            ? reviewMistakesOnly
                              ? 'Back to Summary'
                              : 'Finish Quiz'
                            : 'Next'}
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )
              )}
            </motion.div>
          )}

          {/* ==================== SAVED TAB ==================== */}
          {activeTab === 'saved' && (
            <motion.div
              key="quiz-saved"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="max-w-4xl mx-auto space-y-4"
            >
              {savedQuizzes.length === 0 ? (
                <div className="bg-white border border-dashed border-neutral-300 rounded-2xl p-10 text-center space-y-3">
                  <BookOpen className="w-8 h-8 text-neutral-400 mx-auto" />
                  <p className="text-sm font-semibold text-neutral-900">No saved quizzes</p>
                  <p className="text-xs text-neutral-500">
                    Quizzes you generate offline are automatically saved right here on your device.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {savedQuizzes.map((q) => (
                    <div
                      key={q.id}
                      className="bg-white border border-neutral-200 rounded-xl p-4 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                          <span className="capitalize">
                            {q.difficulty} · {q.questions.length} Q · {q.engineLabel}
                          </span>
                          {q.bestScore !== undefined && (
                            <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                              Best {q.bestScore}%
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-semibold text-neutral-900 leading-snug line-clamp-2 font-['Hind_Siliguri',sans-serif]">
                          {q.title}
                        </h4>
                        <p className="text-[11px] text-neutral-500 tabular-nums">
                          {new Date(q.createdAt).toLocaleDateString()} · {q.attempts}{' '}
                          {q.attempts === 1 ? 'attempt' : 'attempts'}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-neutral-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              soundEffects.playPageFlip();
                              resetPracticeState(q);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer"
                          >
                            Practice
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendQuizToBoard(q)}
                            className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 text-xs font-medium cursor-pointer"
                            title="Send to Board"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <HoldToDeleteButton
                          label="Delete"
                          holdingLabel="Hold…"
                          confirmedLabel="Removed"
                          holdDurationMs={950}
                          className="px-2.5 py-1.5"
                          onConfirm={() => {
                            storageService.deleteQuiz(q.id);
                            setSavedQuizzes(storageService.getSavedQuizzes());
                            if (activeQuiz?.id === q.id) {
                              setActiveQuiz(null);
                            }
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
