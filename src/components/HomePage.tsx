import React, { useState } from 'react';
import {
  PenTool,
  BookOpen,
  FileText,
  Presentation,
  Columns,
  Plus,
  LayoutGrid,
  Settings,
  Timer,
  FlaskConical,
  BrainCircuit,
} from 'lucide-react';
import { NCTBGrade, ViewMode, WhiteboardPage, BackgroundType } from '../types';
import { WhiteboardThumbnail } from './WhiteboardThumbnail';
import { ShimmerRevealCard } from './ui/ShimmerRevealCard';
import { ExpandingSearch } from './ui/ExpandingSearch';
import { LiquidHeartButton } from './ui/LiquidHeartButton';
import { soundEffects } from '../services/audio';

const BG_LABELS: Record<BackgroundType, string> = {
  'green-chalkboard': 'Chalkboard',
  blackboard: 'Blackboard',
  'plain-white': 'White',
  'ruled-notebook': 'Ruled',
  'math-grid': 'Grid',
  'dot-grid': 'Dots',
};

interface HomePageProps {
  pages: WhiteboardPage[];
  currentPageIndex: number;
  favoriteIds: string[];
  onToggleFavorite: (id: string) => void;
  onNavigate: (mode: ViewMode) => void;
  onOpenNCTBGrade: (grade: NCTBGrade) => void;
  onSelectBoardPage: (index: number) => void;
  onAddNewBoardPage: () => void;
  onOpenPagesGrid: () => void;
  onOpenSettings: () => void;
  onOpenClassroomTools: () => void;
  onToggleSpotlight: () => void;
  onToggleCurtain: () => void;
  onToggleRuler: () => void;
  uploadedBooksCount: number;
}

export const HomePage: React.FC<HomePageProps> = ({
  pages,
  currentPageIndex,
  favoriteIds,
  onToggleFavorite,
  onNavigate,
  onOpenNCTBGrade,
  onSelectBoardPage,
  onAddNewBoardPage,
  onOpenPagesGrid,
  onOpenSettings,
  onOpenClassroomTools,
  uploadedBooksCount,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPages = pages
    .map((page, index) => ({ page, index }))
    .filter(({ page }) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        page.title.toLowerCase().includes(q) ||
        BG_LABELS[page.background].toLowerCase().includes(q)
      );
    });

  return (
    <div className="w-full h-full overflow-y-auto bg-neutral-50 text-neutral-900">
      <div className="max-w-5xl mx-auto px-6 py-10 md:py-14 space-y-12">
        {/* Clean Brand Header */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-neutral-900">
              MATRAYAN BOARD
            </h1>
            <p className="text-sm text-neutral-500 mt-1">
              Offline classroom whiteboard, books, PDF & slides.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <ExpandingSearch
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Find a board page..."
              shortcutLabel="Ctrl K"
              expandedWidth={210}
            />
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick(660);
                onNavigate('whiteboard');
              }}
              className="btn-arrow text-sm whitespace-nowrap"
            >
              Open Board <span aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick(620);
                onNavigate('split');
              }}
              className="px-4 py-2 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-800 text-sm font-medium transition whitespace-nowrap cursor-pointer"
            >
              Split View
            </button>
          </div>
        </section>

        {/* Main 6 Actions with 05. Skeleton Handoff directional wave reveal */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            {
              key: 'wb',
              onClick: () => onNavigate('whiteboard'),
              icon: <PenTool className="w-5 h-5 text-neutral-700" />,
              title: 'Whiteboard',
              sub: `${pages.length} ${pages.length === 1 ? 'page' : 'pages'} · Blackboard`,
            },
            {
              key: 'books',
              onClick: () => onOpenNCTBGrade('Class 9-10'),
              icon: <BookOpen className="w-5 h-5 text-neutral-700" />,
              title: 'Books',
              sub:
                uploadedBooksCount === 0
                  ? 'Upload in Settings'
                  : `${uploadedBooksCount} uploaded`,
            },
            {
              key: 'pdf',
              onClick: () => onNavigate('pdf'),
              icon: <FileText className="w-5 h-5 text-neutral-700" />,
              title: 'PDF Reader',
              sub: 'Book page numbers',
            },
            {
              key: 'pptx',
              onClick: () => onNavigate('pptx'),
              icon: <Presentation className="w-5 h-5 text-neutral-700" />,
              title: 'Slideshow',
              sub: 'Scan drive & PPTX',
            },
            {
              key: 'lab',
              onClick: () => onNavigate('lab'),
              icon: <FlaskConical className="w-5 h-5 text-neutral-700" />,
              title: '3D Lab',
              sub: 'Physics & Chemistry',
            },
            {
              key: 'quiz',
              onClick: () => onNavigate('quiz'),
              icon: <BrainCircuit className="w-5 h-5 text-neutral-700" />,
              title: 'Local Quiz',
              sub: 'Offline AI from books',
            },
          ].map((card, i) => (
            <ShimmerRevealCard
              key={card.key}
              delayMs={i * 75}
              durationMs={620}
              className="rounded-xl"
            >
              <button
                type="button"
                onClick={() => {
                  soundEffects.playClick(640);
                  card.onClick();
                }}
                className="w-full h-full text-left bg-white border border-neutral-200 hover:border-neutral-400 rounded-xl p-5 transition flex flex-col justify-between gap-4 cursor-pointer"
              >
                {card.icon}
                <div>
                  <h2 className="text-sm font-semibold text-neutral-900">{card.title}</h2>
                  <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">{card.sub}</p>
                </div>
              </button>
            </ShimmerRevealCard>
          ))}
        </section>

        {/* Saved Whiteboard Pages */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-neutral-900">Board Pages</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playMenuOpen(true);
                  onOpenPagesGrid();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-700 text-xs font-medium transition whitespace-nowrap cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>All Pages ({pages.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playPageFlip();
                  onAddNewBoardPage();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Page</span>
              </button>
            </div>
          </div>

          {filteredPages.length === 0 ? (
            <div className="py-10 text-center bg-white border border-dashed border-neutral-300 rounded-xl text-xs text-neutral-500">
              No board pages match "{searchQuery}".
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredPages.slice(0, 8).map(({ page: p, index: idx }, cardIdx) => {
                const isActive = idx === currentPageIndex;
                const isFav = favoriteIds.includes(p.id);
                return (
                  <ShimmerRevealCard
                    key={p.id}
                    delayMs={140 + cardIdx * 55}
                    durationMs={560}
                    className="rounded-xl"
                  >
                    <div
                      onClick={() => {
                        soundEffects.playPageFlip();
                        onSelectBoardPage(idx);
                      }}
                      className={`text-left bg-white rounded-xl p-2 border transition flex flex-col cursor-pointer ${
                        isActive
                          ? 'border-neutral-900'
                          : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <div className="aspect-video w-full rounded-lg overflow-hidden border border-neutral-200 bg-neutral-100">
                        <WhiteboardThumbnail page={p} />
                      </div>
                      <div className="mt-2 px-1 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-xs font-medium text-neutral-900 truncate block">
                            {idx + 1}. {p.title}
                          </span>
                          <span className="text-[11px] text-neutral-500 block">
                            {BG_LABELS[p.background]}
                          </span>
                        </div>
                        <LiquidHeartButton
                          filled={isFav}
                          onToggle={() => onToggleFavorite(p.id)}
                          size={16}
                          label={`Favorite ${p.title}`}
                        />
                      </div>
                    </div>
                  </ShimmerRevealCard>
                );
              })}
            </div>
          )}
        </section>

        {/* Quiet Quick Links */}
        <section className="pt-6 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-600">
          <div className="flex flex-wrap items-center gap-2">
            {(['Class 7', 'Class 8', 'Class 9-10'] as NCTBGrade[]).map((grade) => (
              <button
                key={grade}
                type="button"
                onClick={() => {
                  soundEffects.playClick(620);
                  onOpenNCTBGrade(grade);
                }}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-700 font-medium transition whitespace-nowrap cursor-pointer"
              >
                {grade} Books
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEffects.playMenuOpen(true);
                onOpenClassroomTools();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-700 font-medium transition whitespace-nowrap cursor-pointer"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>Tools</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick(620);
                onNavigate('split');
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-700 font-medium transition whitespace-nowrap cursor-pointer"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.playClick(620);
                onOpenSettings();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-700 font-medium transition whitespace-nowrap cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
