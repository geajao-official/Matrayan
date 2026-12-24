import React, { useState, useRef } from 'react';
import {
  Settings,
  Upload,
  Trash2,
  FileText,
  ExternalLink,
  Hand,
  Layers,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Volume1,
  VolumeX,
  Users,
  Music,
  Palette,
  Image as ImageIcon,
  Sparkles,
  RefreshCw,
  FolderOpen,
  Download,
} from 'lucide-react';
import { BackgroundType, NCTBGrade, UITheme, UploadedBook } from '../types';
import { offlineLibrary } from '../services/offlineLibrary';
import { soundEffects, SoundMode } from '../services/audio';
import { RollRange } from '../services/storage';
import { classroomMusic, MUSIC_TRACKS, MusicSettings, MusicTrackId } from '../services/classroomMusic';
import {
  generateOfflineBoardBackground,
  loadLocalBackgroundImage,
  OFFLINE_BG_STYLES,
} from '../services/boardBackgroundAI';
import { EclipseToggle } from './ui/EclipseToggle';
import { AuroraToggle, InkToggle } from './ui/SignatureToggles';
import { HoldToDeleteButton } from './ui/HoldToDeleteButton';
import { SlidingTabs } from './ui/SlidingTabs';
import { UploadMorphButton, UploadMorphPhase } from './ui/UploadMorphButton';
import { ExpandingSearch } from './ui/ExpandingSearch';
import { LiquidHeartButton } from './ui/LiquidHeartButton';

interface SettingsViewProps {
  uploadedBooks: UploadedBook[];
  onBookUploaded: (book: UploadedBook) => void;
  onDeleteBook: (id: string) => void;
  onOpenUploadedBook: (id: string) => void;
  onRefreshBooks?: () => void | Promise<void>;
  palmRejection: boolean;
  onTogglePalmRejection: () => void;
  defaultBackground: BackgroundType;
  onChangeDefaultBackground: (bg: BackgroundType) => void;
  hasCustomBackground?: boolean;
  onApplyCustomBackground?: (dataUrl: string, isDark: boolean) => void;
  onClearCustomBackground?: () => void;
  uiTheme: UITheme;
  onChangeUITheme: (theme: UITheme, origin?: { x: number; y: number }) => void;
  onClearAllSaves: () => void | Promise<void>;
  savedPagesCount: number;
  soundMode: SoundMode;
  onSoundModeChange: (mode: SoundMode) => void;
  favoriteIds: string[];
  onToggleFavorite: (id: string) => void;
  rollRange: RollRange;
  onRollRangeChange: (range: RollRange) => void;
}

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const SOUND_TABS: { id: SoundMode; label: string; icon: React.ReactNode }[] = [
  { id: 'on', label: 'On (100%)', icon: <Volume2 className="w-3.5 h-3.5" /> },
  { id: 'half', label: 'Half (50%)', icon: <Volume1 className="w-3.5 h-3.5" /> },
  { id: 'off', label: 'Off', icon: <VolumeX className="w-3.5 h-3.5" /> },
];

const GRADE_TABS: { id: 'all' | NCTBGrade; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'Class 7', label: 'Class 7' },
  { id: 'Class 8', label: 'Class 8' },
  { id: 'Class 9-10', label: 'Class 9-10' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  uploadedBooks,
  onBookUploaded,
  onDeleteBook,
  onOpenUploadedBook,
  onRefreshBooks,
  palmRejection,
  onTogglePalmRejection,
  defaultBackground,
  onChangeDefaultBackground,
  hasCustomBackground = false,
  onApplyCustomBackground,
  onClearCustomBackground,
  uiTheme,
  onChangeUITheme,
  onClearAllSaves,
  savedPagesCount,
  soundMode,
  onSoundModeChange,
  favoriteIds,
  onToggleFavorite,
  rollRange,
  onRollRangeChange,
}) => {
  const [rollInput, setRollInput] = useState(`${rollRange.start}-${rollRange.end}`);
  const [rollError, setRollError] = useState<string | null>(null);
  const [rollSavedNotice, setRollSavedNotice] = useState(false);
  const [musicState, setMusicState] = useState<MusicSettings>(() => classroomMusic.getSettings());
  const [aiBgPrompt, setAiBgPrompt] = useState('');

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [bookTitle, setBookTitle] = useState('');
  const [bookGrade, setBookGrade] = useState<NCTBGrade>('Class 9-10');
  const [bookSubject, setBookSubject] = useState('');
  const [uploadPhase, setUploadPhase] = useState<UploadMorphPhase>('idle');
  const [uploadProgress, setUploadProgress] = useState(0);
  const lastUploadedBookIdRef = useRef<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [filterGrade, setFilterGrade] = useState<'all' | NCTBGrade>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshingBooks, setIsRefreshingBooks] = useState(false);

  const handleRefreshBundledBooks = async () => {
    if (!onRefreshBooks) return;
    setIsRefreshingBooks(true);
    try {
      await onRefreshBooks();
      soundEffects.playClick(680);
    } finally {
      setIsRefreshingBooks(false);
    }
  };

  const handleExportClass910Manifest = () => {
    const class910Books = uploadedBooks
      .filter((b) => b.grade === 'Class 9-10')
      .map((b) => ({
        file: b.fileName,
        title: b.title,
        grade: b.grade,
        subject: b.subject,
      }));
    const blob = new Blob([JSON.stringify(class910Books, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'books.json';
    link.click();
    URL.revokeObjectURL(url);
    soundEffects.playWinnerChime();
    setStatusMessage({
      type: 'success',
      text: `Downloaded books.json (${class910Books.length} Class 9-10 ${
        class910Books.length === 1 ? 'entry' : 'entries'
      }). Place it with your PDFs inside books/class-9-10/.`,
    });
  };

  React.useEffect(() => {
    setRollInput(`${rollRange.start}-${rollRange.end}`);
  }, [rollRange.start, rollRange.end]);

  const handleSaveRollRange = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = rollInput.trim().replace(/\s+/g, '').replace(/[–—]/g, '-');
    const match = cleaned.match(/^(\d+)-(\d+)$/);
    if (!match) {
      soundEffects.playError();
      setRollError('Enter a valid range like 2481-2535.');
      setRollSavedNotice(false);
      return;
    }
    const start = parseInt(match[1], 10);
    const end = parseInt(match[2], 10);
    if (end < start) {
      soundEffects.playError();
      setRollError('End roll must be greater than or equal to start roll.');
      setRollSavedNotice(false);
      return;
    }
    if (end - start + 1 > 5000) {
      soundEffects.playError();
      setRollError('Please keep the range within 5,000 roll numbers.');
      setRollSavedNotice(false);
      return;
    }
    setRollError(null);
    onRollRangeChange({ start, end });
    soundEffects.playWinnerChime();
    setRollSavedNotice(true);
    window.setTimeout(() => setRollSavedNotice(false), 2000);
  };

  const rollCount = Math.max(0, rollRange.end - rollRange.start + 1);

  const handleFilePick = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const pdfs = Array.from(files).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );

    if (pdfs.length === 0) {
      soundEffects.playError();
      setStatusMessage({
        type: 'error',
        text: 'Please select valid PDF textbook files (.pdf).',
      });
      return;
    }

    soundEffects.playClick(680);
    setSelectedFiles(pdfs);
    setUploadPhase('idle');
    setUploadProgress(0);
    setStatusMessage(null);
    if (pdfs.length === 1) {
      setBookTitle(pdfs[0].name.replace(/\.pdf$/i, ''));
    } else {
      setBookTitle('');
    }
  };

  const handleUploadBooks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadPhase === 'uploading') return;

    if (selectedFiles.length === 0) {
      soundEffects.playError();
      setStatusMessage({
        type: 'error',
        text: 'Choose one or more PDF book files first.',
      });
      return;
    }

    setUploadPhase('uploading');
    setUploadProgress(8);
    setStatusMessage(null);

    let lastId: string | null = null;
    try {
      const total = selectedFiles.length;
      for (let i = 0; i < total; i++) {
        const file = selectedFiles[i];
        const titleToSave =
          total === 1 && bookTitle.trim()
            ? bookTitle.trim()
            : file.name.replace(/\.pdf$/i, '');

        // Smooth visual progress stepping while saving into IndexedDB
        const basePct = (i / total) * 85;
        setUploadProgress(Math.round(basePct + 25 / total));
        await new Promise((r) => window.setTimeout(r, 180));

        const saved = await offlineLibrary.saveUploadedBook(
          {
            title: titleToSave,
            grade: bookGrade,
            subject: bookSubject,
          },
          file
        );
        onBookUploaded(saved);
        lastId = saved.id;
        setUploadProgress(Math.round(((i + 1) / total) * 92));
        await new Promise((r) => window.setTimeout(r, 160));
      }

      setUploadProgress(100);
      await new Promise((r) => window.setTimeout(r, 220));
      lastUploadedBookIdRef.current = lastId;
      setUploadPhase('done');
      soundEffects.playWinnerChime();
      setStatusMessage({
        type: 'success',
        text: `${selectedFiles.length} ${
          selectedFiles.length === 1 ? 'book' : 'books'
        } saved offline to ${bookGrade}.`,
      });
      setSelectedFiles([]);
      setBookTitle('');
    } catch {
      soundEffects.playError();
      setUploadPhase('idle');
      setUploadProgress(0);
      setStatusMessage({
        type: 'error',
        text: 'Failed to store book offline. Check available browser storage.',
      });
    }
  };

  const visibleBooks = uploadedBooks.filter((b) => {
    const matchGrade = filterGrade === 'all' || b.grade === filterGrade;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      b.title.toLowerCase().includes(q) ||
      b.subject.toLowerCase().includes(q);
    return matchGrade && matchSearch;
  });

  return (
    <div className="w-full h-full overflow-y-auto bg-neutral-50 text-neutral-900">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Header */}
        <header className="pb-5 border-b border-neutral-200 flex items-center gap-2.5">
          <Settings className="w-5 h-5 text-neutral-700 shrink-0" />
          <div>
            <h1 className="text-xl font-semibold text-neutral-900">Settings</h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              Upload PDF textbooks, configure sound effects, and manage MATRAYAN BOARD defaults.
            </p>
          </div>
        </header>

        {/* Sound Effects Controls */}
        <section className="bg-white border border-neutral-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {soundMode === 'on' ? (
                <Volume2 className="w-4 h-4 text-neutral-700 shrink-0" />
              ) : soundMode === 'half' ? (
                <Volume1 className="w-4 h-4 text-neutral-700 shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 text-neutral-400 shrink-0" />
              )}
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">Sound Effects</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Choose full audio, half volume, or turn all UI and startup sounds off.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* 04. Tab Pill Glide Sound Selector */}
              <SlidingTabs
                items={SOUND_TABS}
                value={soundMode}
                onChange={(next) => {
                  onSoundModeChange(next);
                  if (next !== 'off') {
                    soundEffects.playToggle(next === 'on');
                  }
                }}
                size="sm"
              />
              <button
                type="button"
                onClick={() => soundEffects.playStartupChime()}
                disabled={soundMode === 'off'}
                className="px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 text-xs font-medium text-neutral-800 transition whitespace-nowrap cursor-pointer"
              >
                Test chime
              </button>
            </div>
          </div>
        </section>

        {/* Classroom Background Music (Offline Web Audio) */}
        <section className="bg-white border border-neutral-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Music className="w-4 h-4 text-neutral-700 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">Classroom Background Music</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Soft offline ambient music generated directly in your browser for focus time.
                </p>
              </div>
            </div>
            <AuroraToggle
              checked={musicState.enabled}
              onChange={(enabled) => setMusicState(classroomMusic.setEnabled(enabled))}
              label="Toggle classroom background music"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {MUSIC_TRACKS.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => {
                  soundEffects.playClick(640);
                  setMusicState(classroomMusic.setTrack(tr.id as MusicTrackId));
                }}
                className={`p-2.5 rounded-md border text-left transition cursor-pointer ${
                  musicState.track === tr.id
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:bg-neutral-100'
                }`}
              >
                <p className="text-xs font-semibold">{tr.label}</p>
                <p className={`text-[10px] mt-0.5 ${musicState.track === tr.id ? 'opacity-80' : 'text-neutral-500'}`}>
                  {tr.description}
                </p>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-neutral-600">Volume</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(musicState.volume * 100)}
              onChange={(e) => setMusicState(classroomMusic.setVolume(Number(e.target.value) / 100))}
              className="flex-1 accent-neutral-900"
            />
            <span className="text-xs font-mono tabular-nums w-10 text-right">
              {Math.round(musicState.volume * 100)}%
            </span>
          </div>
        </section>

        {/* Student Picker Roll Range */}
        <section className="bg-white border border-neutral-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Users className="w-4 h-4 text-neutral-700 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">Student Picker Roll Range</h2>
                <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                  Current range: {rollRange.start}–{rollRange.end} ({rollCount} {rollCount === 1 ? 'roll' : 'rolls'})
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveRollRange} className="flex items-center gap-2">
              <input
                type="text"
                value={rollInput}
                onChange={(e) => {
                  setRollInput(e.target.value);
                  setRollError(null);
                  setRollSavedNotice(false);
                }}
                placeholder="e.g. 2481-2535"
                aria-label="Roll number range"
                className="w-40 bg-white border border-neutral-200 rounded-md px-3 py-1.5 text-xs font-mono text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-neutral-900 tabular-nums"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition whitespace-nowrap cursor-pointer"
              >
                {rollSavedNotice ? 'Saved' : 'Save Range'}
              </button>
            </form>
          </div>

          {rollError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-1.5">
              {rollError}
            </p>
          )}
        </section>

        {/* Upload Books (06. Button to Progress morph) */}
        <section className="bg-white border border-neutral-200 rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">Upload Books (PDF)</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Saved locally on this device and shown in Books and the PDF Reader.
            </p>
          </div>

          <form onSubmit={handleUploadBooks} className="space-y-4">
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilePick(e.dataTransfer.files);
              }}
              className="flex flex-col items-center justify-center border border-dashed border-neutral-300 hover:border-neutral-500 bg-neutral-50 rounded-md p-6 cursor-pointer transition text-center"
            >
              <Upload className="w-5 h-5 text-neutral-500 mb-2" />
              {selectedFiles.length > 0 ? (
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-neutral-900">
                    {selectedFiles.length === 1
                      ? selectedFiles[0].name
                      : `${selectedFiles.length} PDF files selected`}
                  </p>
                  <p className="text-xs text-neutral-500 tabular-nums">
                    {formatFileSize(selectedFiles.reduce((acc, f) => acc + f.size, 0))} total ·
                    Click to change
                  </p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-neutral-800">
                    Click to select PDF books or drag and drop here
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Class 7, Class 8, and Class 9-10 textbooks
                  </p>
                </div>
              )}
              <input
                type="file"
                accept=".pdf,application/pdf"
                multiple
                className="hidden"
                onChange={(e) => handleFilePick(e.target.files)}
              />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Class
                </label>
                <select
                  value={bookGrade}
                  onChange={(e) => setBookGrade(e.target.value as NCTBGrade)}
                  className="w-full bg-white border border-neutral-200 rounded-md px-3 py-2 text-xs text-neutral-900 focus:outline-none focus:border-neutral-400"
                >
                  <option value="Class 7">Class 7</option>
                  <option value="Class 8">Class 8</option>
                  <option value="Class 9-10">Class 9-10</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  value={bookSubject}
                  onChange={(e) => setBookSubject(e.target.value)}
                  placeholder="e.g. Physics, Bangla, History"
                  className="w-full bg-white border border-neutral-200 rounded-md px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-neutral-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Title {selectedFiles.length > 1 ? '(from filenames)' : ''}
                </label>
                <input
                  type="text"
                  disabled={selectedFiles.length > 1}
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  placeholder="Book title"
                  className="w-full bg-white border border-neutral-200 rounded-md px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-neutral-400 disabled:bg-neutral-100 disabled:text-neutral-400"
                />
              </div>
            </div>

            {statusMessage && (
              <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-md border border-neutral-200 bg-neutral-50 text-neutral-800">
                {statusMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-neutral-700 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-neutral-700 shrink-0" />
                )}
                <span>{statusMessage.text}</span>
              </div>
            )}

            <div className="flex justify-end">
              {/* 06. Morphing Upload -> Progress 0-100% -> Open file pill */}
              <UploadMorphButton
                type="submit"
                phase={uploadPhase}
                progress={uploadProgress}
                idleLabel="Upload"
                doneLabel="Open file"
                disabled={selectedFiles.length === 0}
                onOpenFile={() => {
                  const id = lastUploadedBookIdRef.current;
                  if (id) onOpenUploadedBook(id);
                }}
              />
            </div>
          </form>
        </section>

        {/* Uploaded Books List */}
        <section className="bg-white border border-neutral-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-neutral-900">
              Saved Books{' '}
              <span className="text-neutral-400 font-normal tabular-nums">
                ({uploadedBooks.length})
              </span>
            </h2>

            <div className="flex items-center gap-2 flex-wrap">
              <ExpandingSearch
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Filter saved..."
                shortcutLabel="Ctrl K"
                expandedWidth={185}
              />
              <SlidingTabs
                items={GRADE_TABS}
                value={filterGrade}
                onChange={setFilterGrade}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-md bg-neutral-50 border border-neutral-200 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 max-w-xl">
              <p className="text-xs font-semibold text-neutral-900">
                Built-in Class 9–10 Books (Fixed Inside EXE)
              </p>
              <p className="text-[11px] text-neutral-600 leading-relaxed">
                {typeof window !== 'undefined' && window.desktopApp?.isDesktop ? (
                  <>
                    Built-in PDFs live inside{' '}
                    <span className="font-mono font-semibold text-neutral-900">
                      resources/books/class-9-10
                    </span>
                    . For large 25–102 MB PDFs when building on GitHub, attach them to a Release tagged{' '}
                    <span className="font-mono font-semibold text-neutral-900">books-pack</span>.
                  </>
                ) : (
                  <>
                    Upload PDFs over 25 MB (up to 2 GB each) to a GitHub Release tagged{' '}
                    <span className="font-mono font-semibold text-neutral-900">books-pack</span>{' '}
                    (or place smaller PDFs in{' '}
                    <span className="font-mono font-semibold text-neutral-900">
                      books/class-9-10/
                    </span>
                    ) — the Windows EXE build packs them automatically.
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {uploadedBooks.some((b) => b.grade === 'Class 9-10') && (
                <button
                  type="button"
                  onClick={handleExportClass910Manifest}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-800 transition cursor-pointer whitespace-nowrap"
                  title="Export books.json manifest for books/class-9-10/"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>books.json</span>
                </button>
              )}
              {typeof window !== 'undefined' && window.desktopApp?.isDesktop && (
                <>
                  {onRefreshBooks && (
                    <button
                      type="button"
                      onClick={handleRefreshBundledBooks}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-800 transition cursor-pointer whitespace-nowrap"
                      title="Refresh built-in books list"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingBooks ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.playClick(640);
                      window.desktopApp?.openBooksFolder?.();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-800 transition cursor-pointer whitespace-nowrap"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Open Books Folder</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {visibleBooks.length === 0 ? (
            <div className="py-10 text-center border border-neutral-200 rounded-md bg-neutral-50">
              <FileText className="w-6 h-6 text-neutral-400 mx-auto mb-2" />
              <p className="text-xs text-neutral-500">No uploaded PDF books yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-md overflow-hidden">
              {visibleBooks.map((book) => (
                <div
                  key={book.id}
                  className="p-3 flex flex-wrap items-center justify-between gap-3 hover:bg-neutral-50 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="w-4 h-4 text-neutral-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-neutral-900 truncate font-['Hind_Siliguri']">
                        {book.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                        <span>{book.grade}</span>
                        <span aria-hidden="true">·</span>
                        <span>{book.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatFileSize(book.fileSize)}</span>
                        {book.isBundled && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-teal-700 font-semibold">Built-in</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <LiquidHeartButton
                      filled={favoriteIds.includes(book.id)}
                      onToggle={() => onToggleFavorite(book.id)}
                      size={16}
                      label={`Favorite ${book.title}`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playPageFlip();
                        onOpenUploadedBook(book.id);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-medium transition whitespace-nowrap cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open</span>
                    </button>
                    {!book.isBundled && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEffects.playDeleteConfirm();
                          onDeleteBook(book.id);
                        }}
                        className="p-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-500 hover:text-neutral-900 transition cursor-pointer"
                        title="Delete Book"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Whiteboard Preferences */}
        <section className="bg-white border border-neutral-200 rounded-lg p-6 space-y-4">
          <h2 className="text-sm font-semibold text-neutral-900">Whiteboard Preferences</h2>

          <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-md">
            <div className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Hand className="w-4 h-4 text-neutral-500 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-neutral-900">Stylus Palm Rejection</p>
                  <p className="text-[11px] text-neutral-500">
                    Ignore finger or palm touch while writing with a stylus.
                  </p>
                </div>
              </div>
              <InkToggle
                checked={palmRejection}
                onChange={() => onTogglePalmRejection()}
                label="Stylus Palm Rejection"
              />
            </div>

            <div className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Layers className="w-4 h-4 text-neutral-500 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-neutral-900">Board Surface</p>
                  <p className="text-[11px] text-neutral-500">
                    Switch the current whiteboard background.
                  </p>
                </div>
              </div>
              <select
                value={defaultBackground}
                onChange={(e) => {
                  soundEffects.playClick(640);
                  onChangeDefaultBackground(e.target.value as BackgroundType);
                }}
                className="bg-white border border-neutral-200 rounded-md px-2.5 py-1.5 text-xs text-neutral-900 focus:outline-none focus:border-neutral-400"
              >
                <option value="plain-white">Whiteboard</option>
                <option value="ruled-notebook">Ruled Notebook</option>
                <option value="math-grid">Math Graph</option>
                <option value="dot-grid">Dot Grid</option>
                <option value="green-chalkboard">Green Chalkboard</option>
                <option value="blackboard">Blackboard</option>
              </select>
            </div>

            {/* UI & Whiteboard Theme */}
            <div className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Palette className="w-4 h-4 text-neutral-500 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-neutral-900">Whiteboard Theme</p>
                  <p className="text-[11px] text-neutral-500">
                    Choose Light, Semi-Dark, Dark, or Future mode.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <EclipseToggle
                  checked={uiTheme !== 'light'}
                  onChange={(isDark, origin) =>
                    onChangeUITheme(isDark ? 'dark' : 'light', origin)
                  }
                  label="Switch between Light and Dark theme"
                />
                <div className="flex flex-wrap gap-1.5">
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
                        soundEffects.playClick(660);
                        const rect = e.currentTarget.getBoundingClientRect();
                        onChangeUITheme(t.id, {
                          x: rect.left + rect.width / 2,
                          y: rect.top + rect.height / 2,
                        });
                      }}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium border transition cursor-pointer ${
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
            </div>

            {/* Custom Local Image or Offline AI Board Background */}
            {onApplyCustomBackground && (
              <div className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <ImageIcon className="w-4 h-4 text-neutral-500 shrink-0" />
                    <div>
                      <p className="text-xs font-medium text-neutral-900">
                        Custom Background (Local File or Offline AI)
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        Upload any image from your device or generate a clean background offline.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-800 cursor-pointer">
                      Upload Image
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
                        className="px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-700 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={aiBgPrompt}
                    onChange={(e) => setAiBgPrompt(e.target.value)}
                    placeholder="Describe background (e.g. blueprint, deep space, coordinate graph, warm paper)"
                    className="flex-1 min-w-[200px] bg-white border border-neutral-200 rounded-md px-3 py-1.5 text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-neutral-900"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const pick = OFFLINE_BG_STYLES[Math.floor(Math.random() * OFFLINE_BG_STYLES.length)].id;
                      const res = generateOfflineBoardBackground(pick, aiBgPrompt);
                      soundEffects.playWinnerChime();
                      onApplyCustomBackground(res.dataUrl, res.isDark);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-neutral-900 text-white text-xs font-medium cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Offline</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {OFFLINE_BG_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        const res = generateOfflineBoardBackground(st.id);
                        soundEffects.playClick(660);
                        onApplyCustomBackground(res.dataUrl, res.isDark);
                      }}
                      className="px-2.5 py-1 rounded-md border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-[11px] font-medium text-neutral-700 cursor-pointer"
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Saved Data & Reset (02. Hold to Confirm) */}
        <section className="bg-white border border-neutral-200 rounded-lg p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">Clear All Saves</h2>
              <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                {savedPagesCount} board {savedPagesCount === 1 ? 'page' : 'pages'} ·{' '}
                {uploadedBooks.filter((b) => !b.isBundled).length} uploaded{' '}
                {uploadedBooks.filter((b) => !b.isBundled).length === 1 ? 'book' : 'books'} stored locally
                {uploadedBooks.some((b) => b.isBundled) &&
                  ` (${uploadedBooks.filter((b) => b.isBundled).length} built-in kept safe)`}
              </p>
            </div>
            <HoldToDeleteButton
              label="Hold to delete all saves"
              holdingLabel="Keep holding…"
              confirmedLabel="All saves cleared"
              onConfirm={onClearAllSaves}
            />
          </div>
        </section>
      </div>
    </div>
  );
};
