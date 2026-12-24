import React, { useState, useRef, useEffect } from 'react';
import {
  ScanText,
  Upload,
  Copy,
  Check,
  Download,
  Sparkles,
  Send,
  Square,
  AlertCircle,
  BookOpen,
  FileText,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { UploadedBook } from '../types';
import { offlineLibrary } from '../services/offlineLibrary';
import { storageService } from '../services/storage';
import { soundEffects } from '../services/audio';
import { getPdfPageCount } from '../services/localQuizAI';
import {
  convertScannedPdfToText,
  downloadConvertedText,
  isFileSource,
  makeBookKey,
  OcrConvertedPage,
  OcrLang,
  OcrProgressUpdate,
  PdfSource,
} from '../services/pdfOcrConverter';
import { SlidingTabs } from './ui/SlidingTabs';
import { MagneticButton } from './ui/MagneticButton';

async function resolveBookSource(book: UploadedBook | undefined): Promise<PdfSource | null> {
  if (!book) return null;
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

interface PdfOcrConverterProps {
  uploadedBooks: UploadedBook[];
  initialBookId?: string | null;
  initialFile?: File | null;
  initialFromPage?: number;
  initialToPage?: number;
  autoStartSignal?: number;
  onUseConvertedForQuiz: (title: string, text: string, pages: OcrConvertedPage[]) => void;
  onSendToWhiteboard: (title: string, content: string) => void;
}

const LANG_TABS: { id: OcrLang; label: string }[] = [
  { id: 'ben+eng', label: 'বাংলা + EN' },
  { id: 'ben', label: 'বাংলা' },
  { id: 'eng', label: 'English' },
];

export const PdfOcrConverter: React.FC<PdfOcrConverterProps> = ({
  uploadedBooks,
  initialBookId,
  initialFile,
  initialFromPage = 1,
  initialToPage = 5,
  autoStartSignal = 0,
  onUseConvertedForQuiz,
  onSendToWhiteboard,
}) => {
  const [sourceKind, setSourceKind] = useState<'book' | 'file'>(() =>
    initialFile ? 'file' : uploadedBooks.length > 0 ? 'book' : 'file'
  );
  const [selectedBookId, setSelectedBookId] = useState<string>(
    initialBookId || uploadedBooks[0]?.id || ''
  );
  const [localFile, setLocalFile] = useState<File | null>(initialFile || null);
  const [activeFileRef, setActiveFileRef] = useState<PdfSource | null>(initialFile || null);
  const [pageCount, setPageCount] = useState(0);
  const [cachedCount, setCachedCount] = useState(0);
  const [fromPage, setFromPage] = useState(Math.max(1, initialFromPage));
  const [toPage, setToPage] = useState(Math.max(initialFromPage, initialToPage));
  const [lang, setLang] = useState<OcrLang>('ben+eng');

  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState<OcrProgressUpdate | null>(null);
  const [convertedPages, setConvertedPages] = useState<OcrConvertedPage[]>([]);
  const [editableText, setEditableText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastAutoStartRef = useRef<number>(0);

  // Sync external props when jumping from scanned PDF warning or PDF Reader
  useEffect(() => {
    if (initialFile) {
      setSourceKind('file');
      setLocalFile(initialFile);
    } else if (initialBookId) {
      setSourceKind('book');
      setSelectedBookId(initialBookId);
    }
    if (initialFromPage >= 1) setFromPage(initialFromPage);
    if (initialToPage >= initialFromPage) setToPage(initialToPage);
  }, [initialBookId, initialFile, initialFromPage, initialToPage]);

  // Resolve file/stream source, page count, and existing offline OCR cache count
  useEffect(() => {
    let cancelled = false;
    const inspect = async () => {
      let source: PdfSource | null = null;
      if (sourceKind === 'file') {
        source = localFile;
      } else if (selectedBookId) {
        const book = uploadedBooks.find((b) => b.id === selectedBookId);
        source = await resolveBookSource(book);
      }
      if (cancelled) return;
      setActiveFileRef(source);
      if (!source) {
        setPageCount(0);
        setCachedCount(0);
        return;
      }
      try {
        const [count, cached] = await Promise.all([
          getPdfPageCount(source),
          offlineLibrary.getOcrPageCountForBook(makeBookKey(source)),
        ]);
        if (cancelled) return;
        setPageCount(count);
        setCachedCount(cached);
        setFromPage((prev) => Math.max(1, Math.min(prev, count)));
        setToPage((prev) => Math.max(1, Math.min(prev, count)));
      } catch {
        if (!cancelled) {
          setPageCount(0);
          setCachedCount(0);
        }
      }
    };
    inspect();
    return () => {
      cancelled = true;
    };
  }, [sourceKind, selectedBookId, localFile, uploadedBooks]);

  // Clean abort on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const buildCombinedText = (pages: OcrConvertedPage[]) =>
    pages
      .map((p) => {
        const tag =
          p.bookPage !== undefined && p.bookPage !== p.pdfPage
            ? `[Book p.${p.bookPage} / PDF ${p.pdfPage}]`
            : `[Page ${p.pdfPage}]`;
        return `${tag}\n${p.text}`;
      })
      .join('\n\n')
      .trim();

  const handleStartConvert = async () => {
    setErrorMsg(null);
    let file = activeFileRef;
    if (!file && sourceKind === 'book' && selectedBookId) {
      const book = uploadedBooks.find((b) => b.id === selectedBookId);
      file = await resolveBookSource(book);
      setActiveFileRef(file);
    }
    if (!file) {
      setErrorMsg('Select a PDF book or choose a local PDF file first.');
      soundEffects.playError();
      return;
    }

    const maxPages = pageCount || toPage;
    const safeFrom = Math.max(1, Math.min(fromPage, maxPages));
    const safeTo = Math.max(safeFrom, Math.min(toPage, maxPages));
    const offset = storageService.getBookPageOffset(makeBookKey(file));

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setIsConverting(true);
    soundEffects.playClick(660);

    try {
      const results = await convertScannedPdfToText({
        file,
        fromPage: safeFrom,
        toPage: safeTo,
        lang,
        bookPageOffset: offset,
        skipCached: true,
        signal: ctrl.signal,
        onProgress: (upd) => {
          setProgress(upd);
          if (upd.partialPages.length > 0) {
            setConvertedPages(upd.partialPages);
            setEditableText(buildCombinedText(upd.partialPages));
          }
        },
      });

      setConvertedPages(results);
      setEditableText(buildCombinedText(results));
      const newCount = await offlineLibrary.getOcrPageCountForBook(makeBookKey(file));
      setCachedCount(newCount);

      if (results.some((r) => r.text.trim().length > 0)) {
        soundEffects.playWinnerChime();
      } else {
        setErrorMsg(
          'No clear text was detected on those pages. Try choosing "বাংলা" only or a single clean page.'
        );
        soundEffects.playError();
      }
    } catch (err) {
      console.error('OCR conversion failed:', err);
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      setErrorMsg(
        offline
          ? 'The OCR language model needs to cache once while online before running fully offline. Reconnect briefly, run once, and then it works offline forever.'
          : 'Could not run OCR conversion on this PDF. Try a smaller page range (1–5 pages) or a different language.'
      );
      soundEffects.playError();
    } finally {
      setIsConverting(false);
      abortRef.current = null;
    }
  };

  // Optional auto-start trigger when user clicks "Convert Scanned Pages" directly from the warning box
  useEffect(() => {
    if (
      autoStartSignal > 0 &&
      autoStartSignal !== lastAutoStartRef.current &&
      activeFileRef &&
      pageCount > 0 &&
      !isConverting
    ) {
      lastAutoStartRef.current = autoStartSignal;
      handleStartConvert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartSignal, activeFileRef, pageCount]);

  const handleStop = () => {
    soundEffects.playClick(480);
    abortRef.current?.abort();
  };

  const handleCopy = async () => {
    if (!editableText.trim()) return;
    try {
      await navigator.clipboard.writeText(editableText);
      soundEffects.playClick(760);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const activeTitle =
    sourceKind === 'book'
      ? uploadedBooks.find((b) => b.id === selectedBookId)?.title || 'Converted Book'
      : localFile?.name.replace(/\.pdf$/i, '') || 'Converted PDF';

  const handleClearCache = async () => {
    if (!activeFileRef) return;
    await offlineLibrary.clearOcrPagesForBook(makeBookKey(activeFileRef));
    setCachedCount(0);
    soundEffects.playDeleteConfirm();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header / Setup Card */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <ScanText className="w-4 h-4 text-neutral-900" />
              <h3 className="text-sm font-semibold text-neutral-900">
                Scanned PDF → Text Converter (Bangla &amp; English OCR)
              </h3>
            </div>
            <p className="text-xs text-neutral-500">
              Turns image-only NCTB books into searchable Unicode text and saves every page offline so Local AI Quiz can read it instantly.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {cachedCount > 0 && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-neutral-100 border border-neutral-200 text-[11px] font-medium text-neutral-700 tabular-nums">
                <span>{cachedCount} saved offline</span>
                <button
                  type="button"
                  onClick={handleClearCache}
                  className="text-neutral-400 hover:text-red-600 cursor-pointer"
                  title="Clear cached OCR text for this book"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Source Picker Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-600">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playTabGlide();
                  setSourceKind('book');
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer ${
                  sourceKind === 'book'
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                }`}
              >
                <BookOpen className="w-3 h-3" />
                <span>Uploaded Book</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playTabGlide();
                  setSourceKind('file');
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer ${
                  sourceKind === 'file'
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-100'
                }`}
              >
                <FileText className="w-3 h-3" />
                <span>Local PDF</span>
              </button>
            </div>

            {sourceKind === 'book' ? (
              <select
                value={selectedBookId}
                onChange={(e) => {
                  soundEffects.playClick(600);
                  setSelectedBookId(e.target.value);
                  setErrorMsg(null);
                }}
                className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-xs font-medium text-neutral-900 cursor-pointer font-['Hind_Siliguri',sans-serif]"
              >
                {uploadedBooks.length === 0 && <option value="">No books uploaded</option>}
                {uploadedBooks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.isBundled ? '[Built-in] ' : ''}
                    {b.title} ({b.grade})
                  </option>
                ))}
              </select>
            ) : (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      soundEffects.playPageFlip();
                      setLocalFile(f);
                      setErrorMsg(null);
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-50 hover:bg-neutral-100 border border-dashed border-neutral-300 text-xs font-medium text-neutral-800 flex items-center justify-center gap-2 cursor-pointer truncate"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {localFile ? localFile.name : 'Choose scanned PDF file…'}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <span className="block text-[11px] font-medium text-neutral-600">OCR Language</span>
            <SlidingTabs items={LANG_TABS} value={lang} onChange={setLang} fullWidth />
          </div>
        </div>

        {/* Page Range & Action Row */}
        <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-neutral-600 font-medium">Pages</span>
            <input
              type="number"
              min={1}
              max={pageCount || 999}
              value={fromPage}
              onChange={(e) => {
                const v = Math.max(1, Math.min(pageCount || 999, Number(e.target.value) || 1));
                setFromPage(v);
                if (toPage < v) setToPage(v);
              }}
              className="w-16 px-2 py-1 rounded border border-neutral-200 bg-neutral-50 text-center tabular-nums font-medium"
            />
            <span className="text-neutral-400">to</span>
            <input
              type="number"
              min={fromPage}
              max={pageCount || 999}
              value={toPage}
              onChange={(e) => {
                const v = Math.max(
                  fromPage,
                  Math.min(pageCount || 999, Number(e.target.value) || fromPage)
                );
                setToPage(v);
              }}
              className="w-16 px-2 py-1 rounded border border-neutral-200 bg-neutral-50 text-center tabular-nums font-medium"
            />
            {pageCount > 0 && (
              <span className="text-[11px] text-neutral-500 tabular-nums">of {pageCount}</span>
            )}
            <div className="flex items-center gap-1 ml-1">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(620);
                  setToPage(fromPage);
                }}
                className="px-2 py-0.5 rounded border border-neutral-200 bg-white hover:bg-neutral-100 text-[11px] text-neutral-600 cursor-pointer"
              >
                1 pg
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(620);
                  setToPage(Math.min(pageCount || fromPage + 2, fromPage + 2));
                }}
                className="px-2 py-0.5 rounded border border-neutral-200 bg-white hover:bg-neutral-100 text-[11px] text-neutral-600 cursor-pointer"
              >
                3 pgs
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(620);
                  setToPage(Math.min(pageCount || fromPage + 4, fromPage + 4));
                }}
                className="px-2 py-0.5 rounded border border-neutral-200 bg-white hover:bg-neutral-100 text-[11px] text-neutral-600 cursor-pointer"
              >
                5 pgs
              </button>
            </div>
          </div>

          {isConverting ? (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-semibold text-neutral-900 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop &amp; Keep Done</span>
            </button>
          ) : (
            <MagneticButton
              onClick={handleStartConvert}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer"
            >
              <ScanText className="w-4 h-4" />
              <span>Convert to Text</span>
            </MagneticButton>
          )}
        </div>
      </div>

      {/* Live Scanning Preview Card (no generic spinner!) */}
      {(isConverting || (progress && progress.stage !== 'done' && progress.stage !== 'cancelled')) &&
        progress && (
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 flex flex-col sm:flex-row gap-5 items-center">
            {progress.previewDataUrl && (
              <div className="relative w-32 sm:w-36 rounded-lg overflow-hidden border border-neutral-300 shrink-0 bg-white shadow-sm">
                <img
                  src={progress.previewDataUrl}
                  alt={`Scanning page ${progress.currentPage}`}
                  className="w-full h-auto block"
                />
                {/* Animated horizontal scanner beam */}
                <motion.div
                  initial={{ top: '0%' }}
                  animate={{ top: ['0%', '96%', '0%'] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="pointer-events-none absolute inset-x-0 h-0.5 bg-neutral-900 shadow-[0_0_12px_2px_rgba(23,23,23,0.45)]"
                />
              </div>
            )}

            <div className="flex-1 w-full space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    Converting Scanned Page {progress.currentPage}
                  </p>
                  <p className="text-sm font-semibold text-neutral-900 mt-0.5">
                    {progress.statusMessage}
                  </p>
                </div>
                <span className="text-2xl font-extrabold font-mono tabular-nums text-neutral-900">
                  {progress.percent}%
                </span>
              </div>

              <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
                <motion.div
                  animate={{ width: `${Math.max(4, progress.percent)}%` }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full bg-neutral-900 rounded-full"
                />
              </div>

              <p className="text-[11px] text-neutral-500">
                First run caches the Bangla/English OCR model in your browser so future conversions work offline. Each page is saved automatically to IndexedDB.
              </p>
            </div>
          </div>
        )}

      {/* Error Box */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-neutral-100 border border-neutral-300 flex items-start gap-2.5 text-xs text-neutral-800">
          <AlertCircle className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{errorMsg}</span>
        </div>
      )}

      {/* Converted Text Output & Direct Actions */}
      {editableText.trim().length > 0 && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-neutral-900">
                Converted Unicode Text ({convertedPages.length}{' '}
                {convertedPages.length === 1 ? 'page' : 'pages'})
              </h4>
              <p className="text-[11px] text-neutral-500">
                Review or fix any word below, then generate an NCTB quiz or export it.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-800 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(640);
                  const sourceName = activeFileRef
                    ? isFileSource(activeFileRef)
                      ? activeFileRef.name
                      : activeFileRef.fileName
                    : 'nctb_book.pdf';
                  downloadConvertedText(sourceName, editableText);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.TXT</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playWinnerChime();
                  onSendToWhiteboard(activeTitle, editableText);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-800 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Board</span>
              </button>
            </div>
          </div>

          <textarea
            value={editableText}
            onChange={(e) => setEditableText(e.target.value)}
            rows={10}
            className="w-full px-3.5 py-3 rounded-xl bg-neutral-50 border border-neutral-200 text-sm text-neutral-900 leading-relaxed focus:outline-none focus:border-neutral-900 font-['Hind_Siliguri',sans-serif] resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-neutral-500 tabular-nums">
              {editableText.trim().length} characters · Saved offline for this book
            </span>
            <MagneticButton
              onClick={() => {
                soundEffects.playClick(660);
                onUseConvertedForQuiz(activeTitle, editableText, convertedPages);
              }}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate NCTB Quiz from Text</span>
            </MagneticButton>
          </div>
        </div>
      )}
    </div>
  );
};
