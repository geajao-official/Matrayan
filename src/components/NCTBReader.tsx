import React, { useState, useEffect } from 'react';
import { NCTBGrade, UploadedBook } from '../types';
import { BookOpen, ChevronRight, Settings, FileText, BrainCircuit, RefreshCw } from 'lucide-react';
import { SlidingTabs } from './ui/SlidingTabs';
import { ExpandingSearch } from './ui/ExpandingSearch';
import { ShimmerRevealCard } from './ui/ShimmerRevealCard';
import { LiquidHeartButton } from './ui/LiquidHeartButton';
import { soundEffects } from '../services/audio';

interface NCTBReaderProps {
  onSendToWhiteboard: (title: string, content: string, formulas?: string[]) => void;
  onOpenSplitScreen: () => void;
  onOpenSettings: () => void;
  uploadedBooks: UploadedBook[];
  onOpenUploadedBook: (id: string) => void;
  initialGrade?: NCTBGrade;
  favoriteIds: string[];
  onToggleFavorite: (id: string) => void;
  hideToolbar?: boolean;
  onQuizBook?: (id: string) => void;
  onRefreshBooks?: () => void | Promise<void>;
}

const GRADE_TABS: { id: 'all' | NCTBGrade; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'Class 7', label: 'Class 7' },
  { id: 'Class 8', label: 'Class 8' },
  { id: 'Class 9-10', label: 'Class 9-10' },
];

export const NCTBReader: React.FC<NCTBReaderProps> = ({
  onOpenSettings,
  uploadedBooks,
  onOpenUploadedBook,
  initialGrade,
  favoriteIds,
  onToggleFavorite,
  hideToolbar = false,
  onQuizBook,
  onRefreshBooks,
}) => {
  const [selectedGrade, setSelectedGrade] = useState<'all' | NCTBGrade>(initialGrade || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (initialGrade) {
      setSelectedGrade(initialGrade);
    }
  }, [initialGrade]);

  const filteredBooks = uploadedBooks.filter((b) => {
    const matchGrade = selectedGrade === 'all' || b.grade === selectedGrade;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      b.title.toLowerCase().includes(q) ||
      b.subject.toLowerCase().includes(q) ||
      b.fileName.toLowerCase().includes(q);
    return matchGrade && matchSearch;
  });

  return (
    <div className="w-full h-full bg-neutral-50 text-neutral-900 flex flex-col overflow-hidden">
      {/* Header Bar */}
      {!hideToolbar && (
      <div className="px-4 py-2.5 bg-white border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-neutral-700 shrink-0" />
          <h2 className="text-sm font-semibold text-neutral-900 truncate">Books</h2>
        </div>

        {/* 04. Tab Pill Glide Grade Selector */}
        <SlidingTabs
          items={GRADE_TABS}
          value={selectedGrade}
          onChange={setSelectedGrade}
        />

        {/* 08. Search Expand & Settings */}
        <div className="flex items-center gap-2">
          <ExpandingSearch
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search books..."
            shortcutLabel="Ctrl K"
            expandedWidth={220}
          />

          {onRefreshBooks && typeof window !== 'undefined' && window.desktopApp?.isDesktop && (
            <button
              type="button"
              onClick={async () => {
                setIsRefreshing(true);
                try {
                  await onRefreshBooks();
                  soundEffects.playClick(660);
                } finally {
                  setIsRefreshing(false);
                }
              }}
              className="w-8 h-8 flex items-center justify-center rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 transition cursor-pointer"
              title="Refresh built-in books"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEffects.playClick(640);
              onOpenSettings();
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition whitespace-nowrap cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Upload in Settings</span>
          </button>
        </div>
      </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto">
          {filteredBooks.length === 0 ? (
            <div className="max-w-md mx-auto mt-16 bg-white border border-dashed border-neutral-300 rounded-xl p-10 text-center space-y-4">
              <BookOpen className="w-8 h-8 text-neutral-400 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-neutral-900">
                  {uploadedBooks.length === 0 ? 'No books uploaded' : 'No matching books'}
                </h3>
                <p className="text-xs text-neutral-500">
                  {uploadedBooks.length === 0
                    ? 'Upload your PDF books from Settings to read and annotate them offline.'
                    : 'Try switching class tabs or clearing your search.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(640);
                  onOpenSettings();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition whitespace-nowrap cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Upload Books in Settings</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-neutral-500 tabular-nums">
                {filteredBooks.length} {filteredBooks.length === 1 ? 'book' : 'books'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredBooks.map((ub, idx) => {
                  const isFav = favoriteIds.includes(ub.id);
                  return (
                    <ShimmerRevealCard
                      key={ub.id}
                      delayMs={idx * 55}
                      durationMs={560}
                      className="rounded-lg"
                    >
                      <div
                        onClick={() => {
                          soundEffects.playPageFlip();
                          onOpenUploadedBook(ub.id);
                        }}
                        className="group h-full text-left bg-white border border-neutral-200 hover:border-neutral-400 rounded-lg p-4 transition flex flex-col justify-between gap-4 cursor-pointer"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-neutral-500">
                            <span className="flex items-center gap-1.5">
                              <span>{ub.grade} · PDF</span>
                              {ub.isBundled && (
                                <span className="text-teal-700 font-semibold">· Built-in</span>
                              )}
                            </span>
                            <div className="flex items-center gap-1">
                              <LiquidHeartButton
                                filled={isFav}
                                onToggle={() => onToggleFavorite(ub.id)}
                                size={15}
                                label={`Favorite ${ub.title}`}
                              />
                              <FileText className="w-3.5 h-3.5 text-neutral-400" />
                            </div>
                          </div>
                          <h4 className="font-semibold text-sm text-neutral-900 leading-snug line-clamp-2 font-['Hind_Siliguri']">
                            {ub.title}
                          </h4>
                          <p className="text-xs text-neutral-500 tabular-nums">
                            {ub.subject} · {(ub.fileSize / (1024 * 1024)).toFixed(1)} MB
                          </p>
                        </div>

                        <div className="pt-3 border-t border-neutral-100 flex items-center justify-between w-full text-xs gap-2">
                          {onQuizBook ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundEffects.playClick(660);
                                onQuizBook(ub.id);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-neutral-200 bg-neutral-50 hover:bg-neutral-900 hover:text-white hover:border-neutral-900 text-neutral-700 text-[11px] font-medium transition cursor-pointer"
                              title="Generate offline AI quiz from this book"
                            >
                              <BrainCircuit className="w-3 h-3" />
                              <span>Quiz</span>
                            </button>
                          ) : (
                            <span className="text-neutral-500">
                              {isFav ? 'Favorited' : 'Saved offline'}
                            </span>
                          )}
                          <span className="flex items-center gap-0.5 font-medium text-neutral-900 group-hover:translate-x-0.5 transition">
                            Open
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </ShimmerRevealCard>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
