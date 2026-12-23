import React, { useState, useEffect } from 'react';
import { WhiteboardPage, BackgroundType } from '../types';
import { WhiteboardThumbnail } from './WhiteboardThumbnail';
import {
  LayoutGrid,
  Plus,
  Trash2,
  Copy,
  X,
  PanelLeftClose,
  Check,
  Pencil
} from 'lucide-react';

const BG_LABELS: Record<BackgroundType, string> = {
  'green-chalkboard': 'Chalkboard',
  'blackboard': 'Blackboard',
  'plain-white': 'White',
  'ruled-notebook': 'Ruled',
  'math-grid': 'Grid',
  'dot-grid': 'Dots',
};

interface WhiteboardPagesSidebarProps {
  pages: WhiteboardPage[];
  currentPageIndex: number;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelectPage: (index: number) => void;
  onAddPage: () => void;
  onDuplicatePage: (index: number) => void;
  onDeletePage: (index: number) => void;
  onRenamePage: (index: number, title: string) => void;
  onOpenGridModal: () => void;
}

export const WhiteboardPagesSidebar: React.FC<WhiteboardPagesSidebarProps> = ({
  pages,
  currentPageIndex,
  isOpen,
  onToggleOpen,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onRenamePage,
  onOpenGridModal,
}) => {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');

  if (!isOpen) {
    return null;
  }

  return (
    <aside className="w-56 h-full bg-white border-r border-neutral-200 flex flex-col shrink-0 z-30 select-none">
      {/* Header */}
      <div className="p-3 border-b border-neutral-200 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold text-neutral-900 truncate">Pages</h3>
          <p className="text-[11px] text-neutral-500 tabular-nums">
            {pages.length} total
          </p>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={onOpenGridModal}
            className="p-1.5 rounded-md text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition"
            title="Grid View"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onToggleOpen}
            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition"
            title="Collapse Sidebar"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Thumbnails */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {pages.map((p, idx) => {
          const isActive = idx === currentPageIndex;
          const isEditing = editingIndex === idx;

          return (
            <div
              key={p.id}
              onClick={() => {
                if (!isEditing) onSelectPage(idx);
              }}
              className={`group rounded-lg p-1.5 border transition cursor-pointer ${
                isActive
                  ? 'border-neutral-900 bg-neutral-50'
                  : 'border-neutral-200 hover:border-neutral-400 bg-white'
              }`}
            >
              <div className="relative aspect-video w-full rounded overflow-hidden border border-neutral-200 bg-neutral-100">
                <WhiteboardThumbnail page={p} />

                <div
                  className="absolute top-1 right-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => {
                      setEditingIndex(idx);
                      setEditTitle(p.title);
                    }}
                    className="p-1 rounded bg-white/95 hover:bg-neutral-100 text-neutral-700 border border-neutral-200"
                    title="Rename"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => onDuplicatePage(idx)}
                    className="p-1 rounded bg-white/95 hover:bg-neutral-100 text-neutral-700 border border-neutral-200"
                    title="Duplicate"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  {pages.length > 1 && (
                    <button
                      onClick={() => onDeletePage(idx)}
                      className="p-1 rounded bg-white/95 hover:bg-neutral-900 hover:text-white text-neutral-700 border border-neutral-200"
                      title="Delete"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-1.5 px-0.5">
                {isEditing ? (
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      autoFocus
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onBlur={() => {
                        if (editTitle.trim()) onRenamePage(idx, editTitle.trim());
                        setEditingIndex(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (editTitle.trim()) onRenamePage(idx, editTitle.trim());
                          setEditingIndex(null);
                        } else if (e.key === 'Escape') {
                          setEditingIndex(null);
                        }
                      }}
                      className="w-full bg-white border border-neutral-900 rounded px-1.5 py-0.5 text-xs text-neutral-900 focus:outline-none"
                    />
                    <button
                      onClick={() => {
                        if (editTitle.trim()) onRenamePage(idx, editTitle.trim());
                        setEditingIndex(null);
                      }}
                      className="p-1 rounded bg-neutral-900 text-white"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-neutral-900 truncate">
                      {idx + 1}. {p.title}
                    </span>
                    <span className="text-[10px] text-neutral-500 shrink-0">
                      {BG_LABELS[p.background]}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="p-2.5 border-t border-neutral-200 shrink-0">
        <button
          onClick={onAddPage}
          className="w-full py-2 px-3 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium flex items-center justify-center gap-1.5 transition whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Page</span>
        </button>
      </div>
    </aside>
  );
};

interface WhiteboardPagesGridModalProps {
  isOpen: boolean;
  pages: WhiteboardPage[];
  currentPageIndex: number;
  onClose: () => void;
  onSelectPage: (index: number) => void;
  onAddPage: () => void;
  onDuplicatePage: (index: number) => void;
  onDeletePage: (index: number) => void;
  onRenamePage: (index: number, title: string) => void;
}

export const WhiteboardPagesGridModal: React.FC<WhiteboardPagesGridModalProps> = ({
  isOpen,
  pages,
  currentPageIndex,
  onClose,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onRenamePage,
}) => {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[85vh] bg-white border border-neutral-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">
              All Board Pages ({pages.length})
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                onAddPage();
                onClose();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Page</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-6 bg-neutral-50">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pages.map((p, idx) => {
              const isActive = idx === currentPageIndex;
              const isEditing = editingIndex === idx;

              return (
                <div
                  key={p.id}
                  onClick={() => {
                    if (!isEditing) {
                      onSelectPage(idx);
                      onClose();
                    }
                  }}
                  className={`group rounded-xl p-2.5 border transition cursor-pointer flex flex-col bg-white ${
                    isActive
                      ? 'border-neutral-900'
                      : 'border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  <div className="relative aspect-video w-full rounded-lg overflow-hidden border border-neutral-200 bg-neutral-100">
                    <WhiteboardThumbnail page={p} />

                    <div
                      className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => {
                          setEditingIndex(idx);
                          setEditTitle(p.title);
                        }}
                        className="p-1.5 rounded-md bg-white/95 hover:bg-neutral-100 text-neutral-700 border border-neutral-200"
                        title="Rename"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDuplicatePage(idx)}
                        className="p-1.5 rounded-md bg-white/95 hover:bg-neutral-100 text-neutral-700 border border-neutral-200"
                        title="Duplicate"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {pages.length > 1 && (
                        <button
                          onClick={() => onDeletePage(idx)}
                          className="p-1.5 rounded-md bg-white/95 hover:bg-neutral-900 hover:text-white text-neutral-700 border border-neutral-200"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 px-0.5">
                    {isEditing ? (
                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          autoFocus
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onBlur={() => {
                            if (editTitle.trim()) onRenamePage(idx, editTitle.trim());
                            setEditingIndex(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (editTitle.trim()) onRenamePage(idx, editTitle.trim());
                              setEditingIndex(null);
                            } else if (e.key === 'Escape') {
                              setEditingIndex(null);
                            }
                          }}
                          className="w-full bg-white border border-neutral-900 rounded-md px-2 py-1 text-xs text-neutral-900 focus:outline-none"
                        />
                        <button
                          onClick={() => {
                            if (editTitle.trim()) onRenamePage(idx, editTitle.trim());
                            setEditingIndex(null);
                          }}
                          className="p-1.5 rounded-md bg-neutral-900 text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-neutral-900 truncate">
                          {idx + 1}. {p.title}
                        </span>
                        <span className="text-[11px] text-neutral-500 shrink-0 tabular-nums">
                          {isActive ? 'Current' : BG_LABELS[p.background]}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
