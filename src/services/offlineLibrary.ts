import { NCTBGrade, SlideDeck, UploadedBook } from '../types';

const DB_NAME = 'nctb_smartboard_library_v1';
const DB_VERSION = 4;
const STORE_BOOKS = 'books';
const STORE_DECKS = 'decks';
const STORE_OCR = 'ocr_pages';
const STORE_ANNOTATIONS = 'pdf_annotations';
const STORE_PPTX_FILES = 'pptx_files';

interface StoredPptxFileRecord {
  id: string;
  fileName: string;
  blob: Blob;
  updatedAt: number;
}

interface StoredBookRecord extends UploadedBook {
  blob: Blob;
}

export interface StoredOcrPage {
  key: string; // `${bookKey}::${pdfPage}`
  bookKey: string;
  pdfPage: number;
  text: string;
  lang: string;
  updatedAt: number;
}

export interface StoredPdfAnnotation {
  key: string; // `${bookKey}::${pageNumber}`
  bookKey: string;
  pageNumber: number;
  dataUrl: string;
  updatedAt: number;
}

function openLibraryDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_BOOKS)) {
        db.createObjectStore(STORE_BOOKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_DECKS)) {
        db.createObjectStore(STORE_DECKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_OCR)) {
        const ocrStore = db.createObjectStore(STORE_OCR, { keyPath: 'key' });
        ocrStore.createIndex('bookKey', 'bookKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_ANNOTATIONS)) {
        const annotStore = db.createObjectStore(STORE_ANNOTATIONS, { keyPath: 'key' });
        annotStore.createIndex('bookKey', 'bookKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_PPTX_FILES)) {
        db.createObjectStore(STORE_PPTX_FILES, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      try {
        if (
          typeof localStorage !== 'undefined' &&
          !localStorage.getItem('ocr_fix_kar_v2') &&
          db.objectStoreNames.contains(STORE_OCR)
        ) {
          const tx = db.transaction(STORE_OCR, 'readwrite');
          tx.objectStore(STORE_OCR).clear();
          tx.oncomplete = () => {
            try {
              localStorage.setItem('ocr_fix_kar_v2', '1');
            } catch {
              // ignore storage errors
            }
          };
        }
      } catch {
        // ignore migration errors
      }
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  });
}

export const offlineLibrary = {
  async getBundledBooks(): Promise<UploadedBook[]> {
    if (typeof window === 'undefined' || !window.desktopApp?.isDesktop) {
      return [];
    }
    try {
      const res = await fetch('/__bundled-books__/list', { cache: 'no-store' });
      if (!res.ok) return [];
      const data = await res.json();
      if (!Array.isArray(data)) return [];
      return data as UploadedBook[];
    } catch {
      return [];
    }
  },

  async getAllUploadedBooks(): Promise<UploadedBook[]> {
    const bundled = await this.getBundledBooks();
    try {
      const db = await openLibraryDB();
      const uploaded = await new Promise<UploadedBook[]>((resolve, reject) => {
        const tx = db.transaction(STORE_BOOKS, 'readonly');
        const store = tx.objectStore(STORE_BOOKS);
        const req = store.getAll();
        req.onsuccess = () => {
          const records = (req.result as StoredBookRecord[]) || [];
          // Return metadata sorted newest first
          const list: UploadedBook[] = records
            .map(({ blob: _blob, ...meta }) => meta)
            .sort((a, b) => b.uploadedAt - a.uploadedAt);
          resolve(list);
        };
        req.onerror = () => reject(req.error);
      });
      return [...bundled, ...uploaded];
    } catch (err) {
      console.warn('IndexedDB unavailable for books:', err);
      return bundled;
    }
  },

  async saveUploadedBook(
    params: {
      title: string;
      grade: NCTBGrade;
      subject: string;
    },
    file: File
  ): Promise<UploadedBook> {
    const db = await openLibraryDB();
    const record: StoredBookRecord = {
      id: `book_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: params.title.trim() || file.name.replace(/\.pdf$/i, ''),
      grade: params.grade,
      subject: params.subject.trim() || 'General',
      fileName: file.name,
      fileSize: file.size,
      uploadedAt: Date.now(),
      blob: file,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BOOKS, 'readwrite');
      const store = tx.objectStore(STORE_BOOKS);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    const { blob: _blob, ...meta } = record;
    return meta;
  },

  async getUploadedBookFile(id: string): Promise<File | null> {
    // Serve built-in EXE books directly from the packaged resources/books/ folder
    if (id.startsWith('bundled::')) {
      try {
        const relPath = id.slice('bundled::'.length);
        const fileName = relPath.split('/').pop() || 'book.pdf';
        const url = `/__bundled-books__/file/${encodeURIComponent(relPath)}`;
        const res = await fetch(url);
        if (!res.ok) return null;
        const blob = await res.blob();
        return new File([blob], fileName, { type: 'application/pdf' });
      } catch (err) {
        console.warn('Failed to load bundled book:', err);
        return null;
      }
    }

    try {
      const db = await openLibraryDB();
      const record = await new Promise<StoredBookRecord | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_BOOKS, 'readonly');
        const store = tx.objectStore(STORE_BOOKS);
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result as StoredBookRecord | undefined);
        req.onerror = () => reject(req.error);
      });
      if (!record || !record.blob) return null;
      return new File([record.blob], record.fileName, {
        type: record.blob.type || 'application/pdf',
      });
    } catch (err) {
      console.warn('Failed to retrieve book file:', err);
      return null;
    }
  },

  async deleteUploadedBook(id: string): Promise<void> {
    // Built-in EXE books cannot be deleted from inside the UI
    if (id.startsWith('bundled::')) return;
    const db = await openLibraryDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BOOKS, 'readwrite');
      const store = tx.objectStore(STORE_BOOKS);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async getAllUploadedDecks(): Promise<SlideDeck[]> {
    try {
      const db = await openLibraryDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_DECKS, 'readonly');
        const store = tx.objectStore(STORE_DECKS);
        const req = store.getAll();
        req.onsuccess = () => {
          resolve((req.result as SlideDeck[]) || []);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('IndexedDB unavailable for decks:', err);
      return [];
    }
  },

  async saveUploadedDeck(deck: SlideDeck, rawFile?: File): Promise<void> {
    const db = await openLibraryDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        rawFile ? [STORE_DECKS, STORE_PPTX_FILES] : [STORE_DECKS],
        'readwrite'
      );
      tx.objectStore(STORE_DECKS).put(deck);
      if (rawFile) {
        const fileRec: StoredPptxFileRecord = {
          id: deck.id,
          fileName: rawFile.name,
          blob: rawFile,
          updatedAt: Date.now(),
        };
        tx.objectStore(STORE_PPTX_FILES).put(fileRec);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async getUploadedDeckFile(id: string): Promise<File | null> {
    try {
      const db = await openLibraryDB();
      const rec = await new Promise<StoredPptxFileRecord | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_PPTX_FILES, 'readonly');
        const req = tx.objectStore(STORE_PPTX_FILES).get(id);
        req.onsuccess = () => resolve(req.result as StoredPptxFileRecord | undefined);
        req.onerror = () => reject(req.error);
      });
      if (!rec || !rec.blob) return null;
      return new File([rec.blob], rec.fileName || 'presentation.pptx', {
        type:
          rec.blob.type ||
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      });
    } catch (err) {
      console.warn('Failed to retrieve presentation file:', err);
      return null;
    }
  },

  async deleteUploadedDeck(id: string): Promise<void> {
    const db = await openLibraryDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_DECKS, STORE_PPTX_FILES], 'readwrite');
      tx.objectStore(STORE_DECKS).delete(id);
      tx.objectStore(STORE_PPTX_FILES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async saveOcrPage(bookKey: string, pdfPage: number, text: string, lang: string): Promise<void> {
    try {
      const db = await openLibraryDB();
      const record: StoredOcrPage = {
        key: `${bookKey}::${pdfPage}`,
        bookKey,
        pdfPage,
        text,
        lang,
        updatedAt: Date.now(),
      };
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_OCR, 'readwrite');
        const store = tx.objectStore(STORE_OCR);
        const req = store.put(record);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('Failed to save OCR page offline:', err);
    }
  },

  async getOcrPages(bookKey: string, fromPage: number, toPage: number): Promise<Map<number, string>> {
    const map = new Map<number, string>();
    if (!bookKey) return map;
    try {
      const db = await openLibraryDB();
      const rows = await new Promise<StoredOcrPage[]>((resolve, reject) => {
        const tx = db.transaction(STORE_OCR, 'readonly');
        const idx = tx.objectStore(STORE_OCR).index('bookKey');
        const req = idx.getAll(IDBKeyRange.only(bookKey));
        req.onsuccess = () => resolve((req.result as StoredOcrPage[]) || []);
        req.onerror = () => reject(req.error);
      });
      for (const r of rows) {
        if (r.pdfPage >= fromPage && r.pdfPage <= toPage && r.text.trim()) {
          map.set(r.pdfPage, r.text);
        }
      }
    } catch (err) {
      console.warn('Failed to read cached OCR pages:', err);
    }
    return map;
  },

  async getOcrPageCountForBook(bookKey: string): Promise<number> {
    if (!bookKey) return 0;
    try {
      const db = await openLibraryDB();
      return await new Promise<number>((resolve, reject) => {
        const tx = db.transaction(STORE_OCR, 'readonly');
        const idx = tx.objectStore(STORE_OCR).index('bookKey');
        const req = idx.count(IDBKeyRange.only(bookKey));
        req.onsuccess = () => resolve(req.result || 0);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return 0;
    }
  },

  async clearOcrPagesForBook(bookKey: string): Promise<void> {
    if (!bookKey) return;
    try {
      const db = await openLibraryDB();
      const keys = await new Promise<IDBValidKey[]>((resolve, reject) => {
        const tx = db.transaction(STORE_OCR, 'readonly');
        const idx = tx.objectStore(STORE_OCR).index('bookKey');
        const req = idx.getAllKeys(IDBKeyRange.only(bookKey));
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      if (keys.length === 0) return;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_OCR, 'readwrite');
        const store = tx.objectStore(STORE_OCR);
        keys.forEach((k) => store.delete(k));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('Failed to clear OCR cache for book:', err);
    }
  },

  async savePdfAnnotation(bookKey: string, pageNumber: number, dataUrl: string): Promise<void> {
    if (!bookKey) return;
    try {
      const db = await openLibraryDB();
      const record: StoredPdfAnnotation = {
        key: `${bookKey}::${pageNumber}`,
        bookKey,
        pageNumber,
        dataUrl,
        updatedAt: Date.now(),
      };
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_ANNOTATIONS, 'readwrite');
        tx.objectStore(STORE_ANNOTATIONS).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('Failed to save PDF annotation:', err);
    }
  },

  async savePdfAnnotationsBatch(
    bookKey: string,
    updates: Array<{ pageNumber: number; dataUrl: string }>,
    deletes: number[] = []
  ): Promise<void> {
    if (!bookKey || (updates.length === 0 && deletes.length === 0)) return;
    try {
      const db = await openLibraryDB();
      const now = Date.now();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_ANNOTATIONS, 'readwrite');
        const store = tx.objectStore(STORE_ANNOTATIONS);
        for (const u of updates) {
          const record: StoredPdfAnnotation = {
            key: `${bookKey}::${u.pageNumber}`,
            bookKey,
            pageNumber: u.pageNumber,
            dataUrl: u.dataUrl,
            updatedAt: now,
          };
          store.put(record);
        }
        for (const pageNumber of deletes) {
          store.delete(`${bookKey}::${pageNumber}`);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('Failed to save PDF annotations batch:', err);
    }
  },

  async deletePdfAnnotation(bookKey: string, pageNumber: number): Promise<void> {
    if (!bookKey) return;
    try {
      const db = await openLibraryDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_ANNOTATIONS, 'readwrite');
        tx.objectStore(STORE_ANNOTATIONS).delete(`${bookKey}::${pageNumber}`);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('Failed to delete PDF annotation:', err);
    }
  },

  async getPdfAnnotations(bookKey: string): Promise<Record<number, string>> {
    const result: Record<number, string> = {};
    if (!bookKey) return result;
    try {
      const db = await openLibraryDB();
      const rows = await new Promise<StoredPdfAnnotation[]>((resolve, reject) => {
        const tx = db.transaction(STORE_ANNOTATIONS, 'readonly');
        const idx = tx.objectStore(STORE_ANNOTATIONS).index('bookKey');
        const req = idx.getAll(IDBKeyRange.only(bookKey));
        req.onsuccess = () => resolve((req.result as StoredPdfAnnotation[]) || []);
        req.onerror = () => reject(req.error);
      });
      for (const r of rows) {
        if (r.dataUrl) {
          result[r.pageNumber] = r.dataUrl;
        }
      }
    } catch (err) {
      console.warn('Failed to load PDF annotations:', err);
    }
    return result;
  },

  async clearPdfAnnotationsForBook(bookKey: string): Promise<void> {
    if (!bookKey) return;
    try {
      const db = await openLibraryDB();
      const keys = await new Promise<IDBValidKey[]>((resolve, reject) => {
        const tx = db.transaction(STORE_ANNOTATIONS, 'readonly');
        const idx = tx.objectStore(STORE_ANNOTATIONS).index('bookKey');
        const req = idx.getAllKeys(IDBKeyRange.only(bookKey));
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      if (keys.length === 0) return;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_ANNOTATIONS, 'readwrite');
        const store = tx.objectStore(STORE_ANNOTATIONS);
        keys.forEach((k) => store.delete(k));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('Failed to clear PDF annotations for book:', err);
    }
  },

  async clearAll(): Promise<void> {
    try {
      const db = await openLibraryDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(
          [STORE_BOOKS, STORE_DECKS, STORE_OCR, STORE_ANNOTATIONS, STORE_PPTX_FILES],
          'readwrite'
        );
        tx.objectStore(STORE_BOOKS).clear();
        tx.objectStore(STORE_DECKS).clear();
        tx.objectStore(STORE_OCR).clear();
        tx.objectStore(STORE_ANNOTATIONS).clear();
        tx.objectStore(STORE_PPTX_FILES).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('Failed to clear IndexedDB library:', err);
    }
  },
};
