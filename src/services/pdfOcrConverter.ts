import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from '../workers/pdf.worker.ts?worker&url';
import { createWorker } from 'tesseract.js';
import { repairExtractedBangla } from './banglaDecoder';
import { offlineLibrary } from './offlineLibrary';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type OcrLang = 'ben+eng' | 'ben' | 'eng';

export interface OcrConvertedPage {
  pdfPage: number;
  bookPage?: number;
  text: string;
  fromCache?: boolean;
}

export interface OcrProgressUpdate {
  stage: 'preparing' | 'rendering' | 'recognizing' | 'saving' | 'done' | 'cancelled';
  currentPage: number;
  totalPagesInRange: number;
  donePages: number;
  percent: number; // 0..100 overall
  statusMessage: string;
  previewDataUrl?: string | null;
  partialPages: OcrConvertedPage[];
}

export type PdfSource =
  | File
  | {
      url: string;
      fileName: string;
      fileSize: number;
    };

export interface ConvertScannedPdfOptions {
  file: PdfSource;
  fromPage: number;
  toPage: number;
  lang: OcrLang;
  bookPageOffset?: number;
  skipCached?: boolean;
  signal?: AbortSignal;
  onProgress?: (update: OcrProgressUpdate) => void;
}

/**
 * Enhances a scanned textbook PDF canvas for sharper Bangla & English OCR recognition.
 * Boosts ink-vs-paper contrast while preserving thin vowel signs (ি, ী, ে, ু, ূ).
 */
function enhanceCanvasForOcr(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;

  // Compute percentile-friendly luminance bounds using subsampling
  let sum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 64) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += lum;
    count++;
  }
  const mean = count > 0 ? sum / count : 200;
  const whitePoint = Math.min(250, Math.max(195, mean + 12));
  const blackPoint = Math.max(40, Math.min(135, mean - 90));
  const range = Math.max(30, whitePoint - blackPoint);

  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    // Soft contrast stretch without hard thresholding that eats thin Bangla matras
    let stretched = ((lum - blackPoint) / range) * 255;
    if (stretched < 0) stretched = 0;
    if (stretched > 255) stretched = 255;
    // Slight gamma push toward clean white background
    if (stretched > 215) stretched = 255;
    data[i] = stretched;
    data[i + 1] = stretched;
    data[i + 2] = stretched;
  }

  ctx.putImageData(imgData, 0, 0);
}

function fixCommonBanglaOcrTypos(line: string): string {
  return line
    // Common Tesseract Bangla conjunct confusions seen in scanned NCTB books
    .replace(/লঙ্জ/g, 'লজ্জ')
    .replace(/লঙ্বজ/g, 'লজ্জ')
    .replace(/লঙ্‌জ/g, 'লজ্জ')
    .replace(/লভ্জ/g, 'লজ্জ')
    .replace(/সঙ্ব/g, 'সঙ্গ')
    .replace(/ঙ্ব/g, 'ঙ্গ')
    .replace(/ন্‌/g, 'ন')
    .replace(/র্‌/g, 'র')
    .replace(/\|(?=\s|$)/g, '।')
    .replace(/([ক-হড়ঢ়য়])\u09CD(?=[\s।,;:!?]|$)/g, '$1')
    // Stray vertical bar or lone latin pipe between Bangla words -> danda
    .replace(/([\u0980-\u09FF])\s*[|lI](?=\s|$)/g, '$1।');
}

function cleanOcrText(raw: string): string {
  const normalized = raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    // Remove stray OCR pipe/box noise at line edges
    .replace(/^[|~`•·\s]+$/gm, '')
    .split('\n')
    .map((line) => fixCommonBanglaOcrTypos(repairExtractedBangla(line, false)))
    .filter((line) => line.length > 0)
    .join('\n');

  return normalized.trim();
}

export function isFileSource(source: PdfSource): source is File {
  return typeof File !== 'undefined' && source instanceof File;
}

export function makeBookKey(source: PdfSource): string {
  if (isFileSource(source)) return `${source.name}_${source.size}`;
  return `${source.fileName}_${source.fileSize}`;
}

export async function openPdfDocument(
  source: PdfSource,
  opts?: { useSystemFonts?: boolean; disableFontFace?: boolean }
) {
  if (isFileSource(source)) {
    const buf = await source.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buf),
      useSystemFonts: opts?.useSystemFonts ?? true,
      disableFontFace: opts?.disableFontFace ?? false,
    });
    const doc = await loadingTask.promise;
    return { loadingTask, doc };
  }

  const absoluteUrl = new URL(source.url, window.location.origin).href;
  try {
    const loadingTask = pdfjsLib.getDocument({
      url: absoluteUrl,
      rangeChunkSize: 65536,
      disableAutoFetch: true,
      disableStream: false,
      useSystemFonts: opts?.useSystemFonts ?? true,
      disableFontFace: opts?.disableFontFace ?? false,
    });
    const doc = await loadingTask.promise;
    return { loadingTask, doc };
  } catch (err) {
    console.warn('[openPdfDocument] Range streaming failed, retrying direct fetch:', source.url, err);
    const res = await fetch(absoluteUrl);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} while reading ${source.fileName}`);
    }
    const buf = await res.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buf),
      useSystemFonts: opts?.useSystemFonts ?? true,
      disableFontFace: opts?.disableFontFace ?? false,
    });
    const doc = await loadingTask.promise;
    return { loadingTask, doc };
  }
}

/**
 * Converts a page range of a scanned PDF into searchable Unicode Bangla/English text
 * using local in-browser WebAssembly OCR (tesseract.js).
 * Language data caches automatically in the browser for offline reuse, and converted
 * pages are saved permanently in IndexedDB so each page only needs converting once.
 */
export async function convertScannedPdfToText(
  options: ConvertScannedPdfOptions
): Promise<OcrConvertedPage[]> {
  const {
    file,
    fromPage,
    toPage,
    lang,
    bookPageOffset = 0,
    skipCached = true,
    signal,
    onProgress,
  } = options;

  const bookKey = makeBookKey(file);
  const { loadingTask, doc } = await openPdfDocument(file, { useSystemFonts: true });

  const start = Math.max(1, Math.min(fromPage, doc.numPages));
  const end = Math.max(start, Math.min(toPage, doc.numPages));
  const totalInRange = end - start + 1;

  const cachedMap = skipCached ? await offlineLibrary.getOcrPages(bookKey, start, end) : new Map<number, string>();
  const results: OcrConvertedPage[] = [];

  // Figure out which pages actually need OCR
  const pagesToOcr: number[] = [];
  for (let p = start; p <= end; p++) {
    const cached = cachedMap.get(p);
    if (cached && cached.trim().length > 0) {
      results.push({
        pdfPage: p,
        bookPage: p + bookPageOffset,
        text: cached,
        fromCache: true,
      });
    } else {
      pagesToOcr.push(p);
    }
  }

  // If every page was already converted and saved offline, return instantly!
  if (pagesToOcr.length === 0) {
    await loadingTask.destroy().catch(() => {});
    results.sort((a, b) => a.pdfPage - b.pdfPage);
    onProgress?.({
      stage: 'done',
      currentPage: end,
      totalPagesInRange: totalInRange,
      donePages: totalInRange,
      percent: 100,
      statusMessage: `Loaded ${results.length} converted page${results.length === 1 ? '' : 's'} from offline cache.`,
      partialPages: results,
    });
    return results;
  }

  onProgress?.({
    stage: 'preparing',
    currentPage: pagesToOcr[0],
    totalPagesInRange: totalInRange,
    donePages: results.length,
    percent: 4,
    statusMessage:
      lang === 'ben+eng'
        ? 'Starting local OCR engine (বাংলা + English)…'
        : lang === 'ben'
        ? 'Starting local Bangla OCR engine…'
        : 'Starting local English OCR engine…',
    partialPages: [...results].sort((a, b) => a.pdfPage - b.pdfPage),
  });

  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  let activePageNum = pagesToOcr[0];
  let activeDoneCount = results.length;
  let currentPreviewUrl: string | null = null;

  try {
    worker = await createWorker(lang, undefined, {
      logger: (m) => {
        if (!onProgress) return;
        const pageProgress = typeof m.progress === 'number' ? m.progress : 0;
        if (m.status === 'recognizing text') {
          const overall = Math.round(
            ((activeDoneCount + pageProgress * 0.92) / totalInRange) * 100
          );
          onProgress({
            stage: 'recognizing',
            currentPage: activePageNum,
            totalPagesInRange: totalInRange,
            donePages: activeDoneCount,
            percent: Math.min(99, Math.max(6, overall)),
            statusMessage: `Reading page ${activePageNum} (${Math.round(pageProgress * 100)}%)…`,
            previewDataUrl: currentPreviewUrl,
            partialPages: [...results].sort((a, b) => a.pdfPage - b.pdfPage),
          });
        } else if (m.status.includes('loading language')) {
          onProgress({
            stage: 'preparing',
            currentPage: activePageNum,
            totalPagesInRange: totalInRange,
            donePages: activeDoneCount,
            percent: Math.min(18, Math.max(5, Math.round(pageProgress * 18))),
            statusMessage: 'Preparing OCR language model (caches for offline use)…',
            previewDataUrl: currentPreviewUrl,
            partialPages: [...results].sort((a, b) => a.pdfPage - b.pdfPage),
          });
        }
      },
    });

    await worker.setParameters({
      preserve_interword_spaces: '1',
    });

    for (const p of pagesToOcr) {
      if (signal?.aborted) break;
      activePageNum = p;

      onProgress?.({
        stage: 'rendering',
        currentPage: p,
        totalPagesInRange: totalInRange,
        donePages: activeDoneCount,
        percent: Math.min(98, Math.round((activeDoneCount / totalInRange) * 100)),
        statusMessage: `Enhancing scanned page ${p} for OCR…`,
        previewDataUrl: currentPreviewUrl,
        partialPages: [...results].sort((a, b) => a.pdfPage - b.pdfPage),
      });

      const page = await doc.getPage(p);
      // Scale ~2.2 gives sharp strokes for small NCTB textbook Bangla fonts
      const vp = page.getViewport({ scale: 2.2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;

      // Capture crisp preview before freeing
      enhanceCanvasForOcr(canvas);
      currentPreviewUrl = canvas.toDataURL('image/jpeg', 0.68);

      const ret = await worker.recognize(canvas);
      const cleaned = cleanOcrText(ret.data.text || '');

      if (cleaned.length > 0) {
        await offlineLibrary.saveOcrPage(bookKey, p, cleaned, lang);
      }

      results.push({
        pdfPage: p,
        bookPage: p + bookPageOffset,
        text: cleaned,
        fromCache: false,
      });
      activeDoneCount++;

      // Free canvas memory immediately
      canvas.width = 0;
      canvas.height = 0;

      onProgress?.({
        stage: 'saving',
        currentPage: p,
        totalPagesInRange: totalInRange,
        donePages: activeDoneCount,
        percent: Math.min(99, Math.round((activeDoneCount / totalInRange) * 100)),
        statusMessage: `Converted & saved page ${p} offline`,
        previewDataUrl: currentPreviewUrl,
        partialPages: [...results].sort((a, b) => a.pdfPage - b.pdfPage),
      });
    }
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
    await loadingTask.destroy().catch(() => {});
  }

  results.sort((a, b) => a.pdfPage - b.pdfPage);

  onProgress?.({
    stage: signal?.aborted ? 'cancelled' : 'done',
    currentPage: activePageNum,
    totalPagesInRange: totalInRange,
    donePages: results.length,
    percent: signal?.aborted ? Math.round((results.length / totalInRange) * 100) : 100,
    statusMessage: signal?.aborted
      ? `Stopped early — kept ${results.length} converted page${results.length === 1 ? '' : 's'} offline.`
      : `Done — converted ${results.length} page${results.length === 1 ? '' : 's'} and saved offline.`,
    previewDataUrl: currentPreviewUrl,
    partialPages: results,
  });

  return results;
}

/**
 * Triggers a clean local download of the converted Unicode text as a UTF-8 .txt file.
 */
export function downloadConvertedText(fileName: string, text: string): void {
  const blob = new Blob(['\uFEFF' + text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.replace(/\.pdf$/i, '') + '_converted.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
