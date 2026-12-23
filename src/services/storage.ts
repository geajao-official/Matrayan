import { SavedQuiz, UITheme, WhiteboardPage } from '../types';

const STORAGE_KEY_PAGES = 'nctb_smartboard_pages_v1';
const STORAGE_KEY_CURRENT_PAGE = 'nctb_smartboard_current_page_v1';
const STORAGE_KEY_BOOKMARKS = 'nctb_smartboard_bookmarks_v1';
const STORAGE_KEY_ROLL_RANGE = 'matrayan_board_roll_range_v1';
const STORAGE_KEY_BOOK_OFFSETS = 'matrayan_board_book_page_offsets_v1';
const STORAGE_KEY_QUIZZES = 'matrayan_board_quizzes_v1';
const STORAGE_KEY_UI_THEME = 'matrayan_board_ui_theme_v1';

export interface RollRange {
  start: number;
  end: number;
}

export const DEFAULT_ROLL_RANGE: RollRange = { start: 2481, end: 2535 };

export const storageService = {
  getPages(): WhiteboardPage[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_PAGES);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((p, idx) => ({
            id: typeof p?.id === 'string' ? p.id : `page_${Date.now()}_${idx + 1}`,
            title: typeof p?.title === 'string' ? p.title : `Page ${idx + 1}`,
            strokes: Array.isArray(p?.strokes) ? p.strokes : [],
            stickyNotes: Array.isArray(p?.stickyNotes) ? p.stickyNotes : [],
            images: Array.isArray(p?.images) ? p.images : [],
            background: p?.background || 'blackboard',
            customBackground: typeof p?.customBackground === 'string' ? p.customBackground : undefined,
            customBackgroundIsDark:
              typeof p?.customBackgroundIsDark === 'boolean' ? p.customBackgroundIsDark : undefined,
            createdAt: typeof p?.createdAt === 'number' ? p.createdAt : Date.now(),
          }));
        }
      }
    } catch (e) {
      console.warn('Failed to load whiteboard pages from storage', e);
    }
    return [createDefaultPage(1)];
  },

  savePages(pages: WhiteboardPage[]) {
    try {
      localStorage.setItem(STORAGE_KEY_PAGES, JSON.stringify(pages));
    } catch (e) {
      console.warn('Failed to save whiteboard pages to storage', e);
    }
  },

  getCurrentPageIndex(): number {
    try {
      const idx = localStorage.getItem(STORAGE_KEY_CURRENT_PAGE);
      return idx ? parseInt(idx, 10) : 0;
    } catch {
      return 0;
    }
  },

  saveCurrentPageIndex(index: number) {
    try {
      localStorage.setItem(STORAGE_KEY_CURRENT_PAGE, index.toString());
    } catch {
      // ignore
    }
  },

  getBookmarks(): string[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY_BOOKMARKS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  },

  saveBookmarks(bookmarks: string[]) {
    try {
      localStorage.setItem(STORAGE_KEY_BOOKMARKS, JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  },

  getRollRange(): RollRange {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_ROLL_RANGE);
      if (raw) {
        const parsed = JSON.parse(raw);
        const start = Math.floor(Number(parsed?.start));
        const end = Math.floor(Number(parsed?.end));
        if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end >= start) {
          return { start, end };
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_ROLL_RANGE;
  },

  saveRollRange(range: RollRange) {
    try {
      localStorage.setItem(STORAGE_KEY_ROLL_RANGE, JSON.stringify(range));
    } catch {
      // ignore
    }
  },

  getBookPageOffset(bookKey: string): number {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_BOOK_OFFSETS);
      if (raw) {
        const map = JSON.parse(raw);
        const val = Number(map?.[bookKey]);
        if (Number.isFinite(val)) return Math.round(val);
      }
    } catch {
      // ignore
    }
    return 0;
  },

  saveBookPageOffset(bookKey: string, offset: number) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_BOOK_OFFSETS);
      const map = raw ? JSON.parse(raw) : {};
      map[bookKey] = Math.round(offset);
      localStorage.setItem(STORAGE_KEY_BOOK_OFFSETS, JSON.stringify(map));
    } catch {
      // ignore
    }
  },

  getSavedQuizzes(): SavedQuiz[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_QUIZZES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.sort((a, b) => (b?.createdAt || 0) - (a?.createdAt || 0));
        }
      }
    } catch {
      // ignore
    }
    return [];
  },

  saveQuiz(quiz: SavedQuiz) {
    try {
      const existing = this.getSavedQuizzes().filter((q) => q.id !== quiz.id);
      const next = [quiz, ...existing].slice(0, 30);
      localStorage.setItem(STORAGE_KEY_QUIZZES, JSON.stringify(next));
    } catch (e) {
      console.warn('Failed to save quiz locally', e);
    }
  },

  updateQuizScore(quizId: string, scorePercent: number) {
    try {
      const list = this.getSavedQuizzes().map((q) => {
        if (q.id !== quizId) return q;
        return {
          ...q,
          attempts: (q.attempts || 0) + 1,
          bestScore: q.bestScore === undefined ? scorePercent : Math.max(q.bestScore, scorePercent),
        };
      });
      localStorage.setItem(STORAGE_KEY_QUIZZES, JSON.stringify(list));
    } catch {
      // ignore
    }
  },

  deleteQuiz(quizId: string) {
    try {
      const list = this.getSavedQuizzes().filter((q) => q.id !== quizId);
      localStorage.setItem(STORAGE_KEY_QUIZZES, JSON.stringify(list));
    } catch {
      // ignore
    }
  },

  getUITheme(): UITheme {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_UI_THEME);
      if (raw === 'light' || raw === 'semi-dark' || raw === 'dark' || raw === 'future') {
        return raw;
      }
    } catch {
      // ignore
    }
    return 'light';
  },

  saveUITheme(theme: UITheme) {
    try {
      localStorage.setItem(STORAGE_KEY_UI_THEME, theme);
    } catch {
      // ignore
    }
  },

  clearAll() {
    try {
      localStorage.removeItem(STORAGE_KEY_PAGES);
      localStorage.removeItem(STORAGE_KEY_CURRENT_PAGE);
      localStorage.removeItem(STORAGE_KEY_BOOKMARKS);
      localStorage.removeItem(STORAGE_KEY_ROLL_RANGE);
      localStorage.removeItem(STORAGE_KEY_BOOK_OFFSETS);
      localStorage.removeItem(STORAGE_KEY_QUIZZES);
    } catch (e) {
      console.warn('Failed to clear whiteboard storage', e);
    }
  },

  runOneTimeClearIfNeeded(token: string): boolean {
    const KEY = 'nctb_smartboard_clear_token';
    try {
      if (localStorage.getItem(KEY) !== token) {
        this.clearAll();
        localStorage.setItem(KEY, token);
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  },
};

export function createDefaultPage(pageNumber: number): WhiteboardPage {
  return {
    id: `page_${Date.now()}_${pageNumber}`,
    title: `Page ${pageNumber}`,
    strokes: [],
    stickyNotes: [],
    images: [],
    background: 'blackboard',
    createdAt: Date.now(),
  };
}
