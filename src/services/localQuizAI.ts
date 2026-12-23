import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { CQPart, QuizDifficulty, QuizQuestion, QuizQuestionType } from '../types';
import {
  BANGLA_OPTION_LABELS,
  BENGALI_CHAR_RE,
  BENGALI_COMBINING_KAR_START_RE,
  ENGLISH_OPTION_LABELS,
  convertBijoySmart,
  isBijoyFontName,
  isLikelyBijoyText,
  repairExtractedBangla,
  toBanglaDigits,
} from './banglaDecoder';
import { offlineLibrary } from './offlineLibrary';
import { makeBookKey } from './pdfOcrConverter';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedBookPage {
  pdfPage: number;
  bookPage?: number;
  text: string;
  usedBijoyDecode?: boolean;
}

export interface PdfExtractionDiagnostics {
  totalPagesInDoc: number;
  pagesScanned: number;
  pagesWithText: number;
  totalChars: number;
  detectedBijoy: boolean;
  isScanned: boolean;
  fontFamilies: string[];
}

export interface PdfExtractionResult {
  pages: ExtractedBookPage[];
  diagnostics: PdfExtractionDiagnostics;
}

export interface QuizGenerationProgress {
  stage: 'reading' | 'decoding' | 'analyzing' | 'building' | 'refining' | 'done';
  currentPage: number;
  totalPages: number;
  percent: number;
  sentencesFound: number;
  conceptsPreview: string[];
  message: string;
}

export interface QuizGenerationOptions {
  count: number;
  difficulty: QuizDifficulty;
  types: QuizQuestionType[];
  nctbMode?: boolean;
  useOnDeviceModel?: boolean;
  onProgress?: (progress: QuizGenerationProgress) => void;
}

export interface GeneratedQuizResult {
  questions: QuizQuestion[];
  keyConcepts: string[];
  engineLabel: string;
  isBanglaContent: boolean;
  stats: {
    pagesScanned: number;
    sentencesAnalyzed: number;
    conceptsExtracted: number;
  };
}

export interface OnDeviceAIStatus {
  available: boolean;
  label: string;
}

const ENGLISH_STOP_WORDS = new Set([
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not', 'on', 'with',
  'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her',
  'she', 'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what', 'so', 'up',
  'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me', 'when', 'make', 'can', 'like', 'time',
  'no', 'just', 'him', 'know', 'take', 'into', 'your', 'good', 'some', 'could', 'them', 'see',
  'other', 'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also', 'back',
  'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well', 'way', 'even', 'new', 'want',
  'because', 'any', 'these', 'give', 'day', 'most', 'us', 'is', 'are', 'was', 'were', 'been',
  'being', 'has', 'had', 'does', 'did', 'done', 'may', 'might', 'must', 'shall', 'should', 'can',
  'such', 'each', 'very', 'more', 'much', 'many', 'between', 'through', 'during', 'before',
  'under', 'above', 'below', 'while', 'where', 'both', 'here', 'own', 'same', 'too', 'still',
  'within', 'without', 'since', 'until', 'used', 'using', 'called', 'known', 'shown', 'figure',
  'fig', 'page', 'chapter', 'table', 'example', 'question', 'answer', 'exercise', 'class', 'book',
  'following', 'given', 'let', 'find', 'write', 'read', 'therefore', 'however', 'thus', 'hence',
  'according', 'always', 'never', 'often', 'sometimes', 'usually', 'another', 'different',
  'various', 'several', 'number', 'value', 'part', 'type', 'form', 'case', 'thing', 'made',
  'becomes', 'become', 'means', 'refers', 'defined', 'described', 'explains', 'state', 'states',
  'true', 'false', 'cannot', 'every', 'everyone', 'activity', 'section', 'unit',
]);

const BANGLA_STOP_WORDS = new Set([
  'এবং', 'কিন্তু', 'অথবা', 'তবে', 'তাই', 'কারণ', 'যদি', 'তাহলে', 'যে', 'যা', 'যারা', 'তা',
  'তার', 'তাদের', 'এই', 'সেই', 'ওই', 'এটি', 'সেটি', 'ওটি', 'এর', 'ও', 'বা', 'না', 'নয়', 'নহে',
  'হয়', 'হলো', 'হল', 'হবে', 'হয়ে', 'হয়েছে', 'হয়েছিল', 'করে', 'করা', 'করতে', 'করি', 'করেন',
  'করেছে', 'হতে', 'থেকে', 'জন্য', 'সাথে', 'সঙ্গে', 'মধ্যে', 'উপর', 'উপরে', 'নিচে', 'পরে', 'আগে',
  'দিকে', 'দ্বারা', 'দিয়ে', 'নিয়ে', 'বলে', 'বলা', 'থাকে', 'থাকবে', 'আছে', 'ছিল', 'ছিলেন', 'ছিলো',
  'নেই', 'কোন', 'কোনো', 'কী', 'কি', 'কেন', 'কখন', 'কোথায়', 'কেমন', 'কত', 'এক', 'একটি', 'দুই',
  'তিন', 'চার', 'পাঁচ', 'সব', 'সকল', 'অনেক', 'কিছু', 'আর', 'আরও', 'এখন', 'তখন', 'যখন', 'শুধু',
  'কেবল', 'মতো', 'মত', 'যেমন', 'তেমন', 'এমন', 'তবু', 'যেন', 'যাতে', 'নাকি', 'অর্থাৎ', 'সুতরাং',
  'তথা', 'প্রায়', 'বেশ', 'খুব', 'বেশি', 'কম', 'একই', 'অন্য', 'বিভিন্ন', 'নিজে', 'নিজের', 'আমাদের',
  'তোমাদের', 'আপনার', 'আমি', 'তুমি', 'সে', 'তিনি', 'তারা', 'আমরা', 'পাঠ', 'অধ্যায়', 'পৃষ্ঠা',
  'চিত্র', 'উদাহরণ', 'প্রশ্ন', 'উত্তর', 'নিচের', 'উপরের', 'নিম্নে', 'এখানে', 'সেখানে', 'হিসাবে',
  'হিসেবে', 'ভাবে', 'কাজ', 'বস্তু', 'বিষয়', 'সময়', 'ধরনের', 'রয়েছে', 'পারে', 'পারি', 'পারেন',
  'হলে', 'করলে', 'গেলে', 'দেখা', 'যায়', 'হতে', 'অথচ', 'বরং', 'কিংবা', 'উল্লেখ', 'সম্পর্কে',
  'অনুসারে', 'অনুযায়ী', 'একক', 'কাজটি', 'দলগত', 'অনুশীলনী', 'শ্রেণি', 'নবম', 'দশম',
  // Pronouns, possessives, sadhu-bhasha verbs & dialogue words (avoid noisy quiz options)
  'আমার', 'তোমার', 'তাঁহার', 'তাহার', 'ইহার', 'উহার', 'যাহার', 'তাহারা', 'তাঁহারা',
  'তাঁহাকে', 'তাহাকে', 'আমাকে', 'তোমাকে', 'আমাদেরকে', 'আপন', 'আপনাকে', 'আপনি',
  'উনি', 'যিনি', 'নিজ', 'নিজের', 'নিজেকে', 'তৎকালে', 'তথাপি', 'অতএব', 'যদ্যপি',
  'যাহা', 'তাহা', 'ইহা', 'উহা', 'কেহ', 'কিঞ্চিৎ', 'কিছুমাত্র', 'কিছুকাল', 'এক্ষণে',
  'ব্যক্তি', 'কথা', 'বলিয়া', 'করিয়া', 'হইয়া', 'দেখিয়া', 'শুনিয়া', 'গিয়া', 'থাকিয়া',
  'পারিলাম', 'পারলেন', 'পারিল', 'রহিলেন', 'কহিলেন', 'বলিলেন', 'হইলেন', 'করিলেন',
  'হইতে', 'করিতে', 'বলিতে', 'থাকিতে', 'যাইতে', 'পাইতে', 'দিতে', 'নিতে', 'নহি', 'নহে',
  'সেই', 'সেথা', 'হেথা', 'যথা', 'তথা', 'অর্থ', 'সঙ্গে', 'নিকট', 'পাশে', 'মধ্যে',
]);

// Supports both English and Bengali digits with common school science units
const NUMBER_REGEX =
  /(?:\b\d+(?:[.,]\d+)?|[\u09E6-\u09EF]+(?:[.,][\u09E6-\u09EF]+)?)(?:\s*(?:%|°C|°F|K|m\/s²|m\/s|m|cm|mm|km|kg|g|mg|s|min|hr|N|J|W|V|A|Ω|Pa|Hz|mol|L|mL|সাল|সনে|খ্রিস্টাব্দ|মিটার|কেজি|নিউটন|জুল|ওয়াট|ভোল্ট|সেকেন্ড|শতাংশ))?/i;

const NON_LETTER_EDGE_RE =
  /^[\s"'“”‘’()[\]{},.;:!?—–\-।॥/\\]+|[\s"'“”‘’()[\]{},.;:!?—–\-।॥/\\]+$/g;

interface CandidateSentence {
  text: string;
  normalized: string;
  pdfPage?: number;
  bookPage?: number;
  isBangla: boolean;
  score: number;
  tokens: string[];
  hasNumber: boolean;
  hasFormula: boolean;
  definitionMatch: { term: string; desc: string } | null;
}

function cleanToken(raw: string): string {
  return raw.replace(NON_LETTER_EDGE_RE, '').trim();
}

export function stripBanglaSuffix(word: string): string {
  if (!BENGALI_CHAR_RE.test(word) || word.length <= 4) return word;
  return word.replace(/(গুলোর|গুলির|গুলোর|গুলো|গুলি|সমূহ|দের|ের|কে|তে|য়ে|টি|টা)$/, '');
}

function isStopWord(token: string): boolean {
  const lower = token.toLowerCase();
  const base = stripBanglaSuffix(token);
  return (
    ENGLISH_STOP_WORDS.has(lower) ||
    BANGLA_STOP_WORDS.has(token) ||
    BANGLA_STOP_WORDS.has(base)
  );
}

function isUsefulToken(token: string): boolean {
  if (!token) return false;
  if (BENGALI_CHAR_RE.test(token)) {
    const clean = token.replace(/[^\u0980-\u09FF]/g, '');
    if (clean.length < 2) return false;
    if (/^[\u09E6-\u09EF]+$/.test(clean)) return false;
    return !isStopWord(clean);
  }
  return (
    token.length >= 4 &&
    /^[A-Za-z][A-Za-z\-']+$/.test(token) &&
    !ENGLISH_STOP_WORDS.has(token.toLowerCase())
  );
}

function tokenize(text: string): string[] {
  const raw = text.split(/[\s,;:|/\\()[\]{}"'“”‘’।॥?!]+/);
  const result: string[] = [];
  for (const r of raw) {
    const t = cleanToken(r);
    if (isUsefulToken(t)) {
      result.push(t);
    }
  }
  return result;
}

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const copy = [...arr];
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const rand = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    return ((seed ^ (seed >>> 16)) >>> 0) / 4294967296;
  };
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function makeBlankSentence(sentence: string, target: string): string {
  // Unicode-safe boundary replacement (works for Bangla & English!)
  const re = new RegExp(
    `(^|[\\s([{"'“‘।])${escapeRegex(target)}(?=[\\s.,;:!?)\\]}"'”’।॥]|$)`,
    'iu'
  );
  if (re.test(sentence)) {
    return sentence.replace(re, '$1________');
  }
  const idx = sentence.toLowerCase().indexOf(target.toLowerCase());
  if (idx >= 0) {
    return sentence.slice(0, idx) + '________' + sentence.slice(idx + target.length);
  }
  return sentence;
}

function truncateClean(s: string, maxLen = 200): string {
  if (s.length <= maxLen) return s;
  const sliced = s.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim() + '…';
}

/**
 * Extracts NCTB-style definition pairs from both English and Bangla textbook sentences.
 */
function extractDefinition(sentence: string): { term: string; desc: string } | null {
  const s = sentence.replace(/[।॥.!?]+$/, '').trim();

  // English definition patterns
  const enPatterns = [
    /^([A-Z][A-Za-z0-9\s\-()'’]{2,42}?)\s+(?:is defined as|is known as|refers to|means|is called|is the|are the|is a|is an|consists of|states that)\s+(.{16,230})$/,
  ];
  for (const pat of enPatterns) {
    const m = s.match(pat);
    if (m) {
      const term = cleanToken(m[1]);
      const desc = m[2].trim();
      if (term.length >= 2 && term.split(/\s+/).length <= 5 && !isStopWord(term)) {
        return { term, desc };
      }
    }
  }

  // Skip dialogue / quoted sentences or first-person narratives for definitions
  const isNarrativeOrQuote =
    /["“”‘’]/.test(s) ||
    /^(?:আমি|আমার|তুমি|তোমার|তিনি|তাঁহার|তাহার|সে|তাহারা|আমরা|আপনি|কিন্তু|তখন|অবশেষে|একদা)\s/.test(s);

  // Bangla Pattern 1: "X হলো/হল/হচ্ছে/অর্থ/মানে Y"
  if (!isNarrativeOrQuote) {
    const bnIsMatch = s.match(
      /^([\u0980-\u09FF A-Za-z0-9\-()'’]{2,36}?)\s+(?:হল|হলো|হচ্ছে|অর্থ|মানে|বলতে বোঝায়|হিসেবে পরিচিত)\s+(.{12,240})$/
    );
    if (bnIsMatch) {
      const term = cleanToken(bnIsMatch[1]);
      const desc = bnIsMatch[2].trim();
      const words = term.split(/\s+/);
      const hasBadStart = words.length > 0 && isStopWord(words[0]);
      const isNegatedDesc = /^(?:ছিল\s*না|ছিল|নহে|নহি|নয়|নেই|পারিলাম\s*না|পারলেন\s*না)/.test(desc);
      if (
        term.length >= 2 &&
        words.length <= 3 &&
        !/[,;:]/.test(term) &&
        !isStopWord(term) &&
        !hasBadStart &&
        !isNegatedDesc
      ) {
        return { term, desc };
      }
    }
  }

  // Bangla Pattern 2: "Y-কে X বলে" / "Y কে X বলা হয়"
  const bnCalledMatch = s.match(
    /^(.{12,175}?)\s*(?:-কে|কে)\s+([\u0980-\u09FF A-Za-z0-9\-]{2,34})\s+(?:বলে|বলা হয়|বলা হয়ে থাকে)$/
  );
  if (bnCalledMatch) {
    const desc = bnCalledMatch[1].trim();
    const term = cleanToken(bnCalledMatch[2]);
    if (term.length >= 2 && term.split(/\s+/).length <= 4 && !isStopWord(term)) {
      return { term, desc };
    }
  }

  // Bangla Pattern 3: "X: Y" glossary definitions
  const colonMatch = s.match(/^([\u0980-\u09FF A-Za-z]{2,30})\s*[:：]\s*(.{16,220})$/);
  if (colonMatch) {
    const term = cleanToken(colonMatch[1]);
    const desc = colonMatch[2].trim();
    if (term.length >= 2 && term.split(/\s+/).length <= 3 && !isStopWord(term)) {
      return { term, desc };
    }
  }

  return null;
}

function fromBanglaDigits(str: string): string {
  const map: Record<string, string> = {
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
    '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
  };
  return str.replace(/[\u09E6-\u09EF]/g, (ch) => map[ch] ?? ch);
}

function generateNumericDistractors(numStr: string, allNumbers: string[]): string[] {
  const hasBnDigits = /[\u09E6-\u09EF]/.test(numStr);
  const ascii = fromBanglaDigits(numStr);
  const m = ascii.match(/^(\d+(?:[.,]\d+)?)(.*)$/);
  if (!m) return [];
  const rawVal = m[1].replace(',', '');
  const unit = m[2] || '';
  const val = parseFloat(rawVal);
  if (!Number.isFinite(val)) return [];

  const isInt = !rawVal.includes('.');
  const pool = new Set<string>();

  for (const candidate of allNumbers) {
    if (candidate !== numStr && candidate.length <= numStr.length + 4) {
      pool.add(candidate);
      if (pool.size >= 5) break;
    }
  }

  const deltas =
    val >= 1700 && val <= 2100
      ? [-10, -5, -2, 2, 5, 10]
      : val >= 100
      ? [-20, -10, 10, 20, 25]
      : val >= 10
      ? [-4, -2, 2, 4, 5]
      : [-2, -1, 1, 2, 3];

  for (const d of deltas) {
    const nextVal = val + d;
    if (nextVal <= 0 && val > 0) continue;
    const formattedAscii = isInt ? String(Math.round(nextVal)) : nextVal.toFixed(1);
    const formatted = hasBnDigits ? toBanglaDigits(formattedAscii) : formattedAscii;
    const full = `${formatted}${unit}`;
    if (full !== numStr) {
      pool.add(full);
    }
  }

  return Array.from(pool).slice(0, 3);
}

/**
 * Inspect whether the browser exposes an on-device local LLM API (strictly offline).
 */
export async function detectOnDeviceAI(): Promise<OnDeviceAIStatus> {
  try {
    const g = globalThis as unknown as {
      LanguageModel?: { availability?: () => Promise<string> };
      ai?: { languageModel?: { capabilities?: () => Promise<{ available?: string }> } };
    };
    if (g.LanguageModel && typeof g.LanguageModel.availability === 'function') {
      const avail = await g.LanguageModel.availability();
      if (avail === 'available' || avail === 'readily') {
        return { available: true, label: 'On-Device AI + NLP' };
      }
    }
    if (g.ai?.languageModel && typeof g.ai.languageModel.capabilities === 'function') {
      const cap = await g.ai.languageModel.capabilities();
      if (cap?.available === 'readily') {
        return { available: true, label: 'On-Device AI + NLP' };
      }
    }
  } catch {
    // Fallback to built-in offline NLP engine
  }
  return { available: false, label: 'Offline NCTB NLP' };
}

export async function getPdfPageCount(file: File): Promise<number> {
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf), useSystemFonts: true });
  const doc = await loadingTask.promise;
  const count = doc.numPages;
  await loadingTask.destroy().catch(() => {});
  return count;
}

/**
 * Render a low-res preview image (data URL) of a PDF page so scanned image-only PDFs can be inspected directly.
 */
export async function renderPdfPagePreview(file: File, pageNumber: number): Promise<string | null> {
  try {
    const buf = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf), useSystemFonts: true });
    const doc = await loadingTask.promise;
    const pNum = Math.max(1, Math.min(pageNumber, doc.numPages));
    const page = await doc.getPage(pNum);
    const vp = page.getViewport({ scale: 1.1 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      await loadingTask.destroy().catch(() => {});
      return null;
    }
    await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    await loadingTask.destroy().catch(() => {});
    return dataUrl;
  } catch {
    return null;
  }
}

/**
 * Smart gap-aware PDF text extraction with automatic Bijoy/SutonnyMJ ANSI → Unicode Bangla decoding
 * and broken Bangla pre-kar/conjunct repair.
 */
export async function extractPdfPagesText(
  file: File,
  fromPage: number,
  toPage: number,
  bookPageOffset: number,
  onProgress?: (progress: QuizGenerationProgress) => void
): Promise<PdfExtractionResult> {
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buf),
    useSystemFonts: true,
    disableFontFace: false,
  });
  const doc = await loadingTask.promise;

  const start = Math.max(1, Math.min(fromPage, doc.numPages));
  const end = Math.max(start, Math.min(toPage, doc.numPages));
  const totalPagesToScan = end - start + 1;
  const cachedOcrMap = await offlineLibrary.getOcrPages(makeBookKey(file), start, end);
  const pages: ExtractedBookPage[] = [];
  const fontSet = new Set<string>();
  let detectedBijoyAny = false;
  let totalChars = 0;

  for (let p = start; p <= end; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent({ includeMarkedContent: false });
    const styles = (tc.styles || {}) as Record<string, { fontFamily?: string }>;

    interface TextChunk {
      x: number;
      right: number;
      y: number;
      fontSize: number;
      str: string;
      fontFamily: string;
      isBijoyFont: boolean;
      hasEOL: boolean;
    }

    const lines: { y: number; items: TextChunk[] }[] = [];

    for (const rawItem of tc.items) {
      if (!('str' in rawItem) || typeof rawItem.str !== 'string') continue;
      if (!rawItem.str || rawItem.str.trim() === '') continue;

      const transform = rawItem.transform as number[];
      const x = transform?.[4] ?? 0;
      const y = transform?.[5] ?? 0;
      const width = typeof rawItem.width === 'number' ? rawItem.width : 0;
      const fontSize = Math.max(6, Math.hypot(transform?.[0] ?? 10, transform?.[1] ?? 0) || 10);
      const fontName = 'fontName' in rawItem ? String(rawItem.fontName || '') : '';
      const fontFamily = styles[fontName]?.fontFamily || fontName;
      if (fontFamily) fontSet.add(fontFamily);

      const isBijoy = isBijoyFontName(fontFamily) || isBijoyFontName(fontName);
      if (isBijoy) detectedBijoyAny = true;

      let line = lines.find((l) => Math.abs(l.y - y) <= fontSize * 0.45);
      if (!line) {
        line = { y, items: [] };
        lines.push(line);
      }
      line.items.push({
        x,
        right: x + width,
        y,
        fontSize,
        str: rawItem.str,
        fontFamily,
        isBijoyFont: isBijoy,
        hasEOL: Boolean('hasEOL' in rawItem && rawItem.hasEOL),
      });
    }

    lines.sort((a, b) => b.y - a.y);

    let pageUsedBijoy = false;
    const textLines: string[] = [];

    for (const line of lines) {
      const sorted = line.items.sort((a, b) => a.x - b.x);
      let lineStr = '';
      let prevRight = 0;
      let prevStr = '';

      for (let idx = 0; idx < sorted.length; idx++) {
        const chunk = sorted[idx];
        let seg = chunk.str;

        if (chunk.isBijoyFont || isLikelyBijoyText(seg)) {
          seg = convertBijoySmart(seg);
          pageUsedBijoy = true;
          detectedBijoyAny = true;
        }

        if (idx === 0) {
          lineStr = seg;
        } else {
          const gap = chunk.x - prevRight;
          const startsWithCombining = BENGALI_COMBINING_KAR_START_RE.test(seg);
          const endsWithHasanta = prevStr.endsWith('\u09CD');
          const needsSpace =
            !startsWithCombining &&
            !endsWithHasanta &&
            !prevStr.endsWith(' ') &&
            !seg.startsWith(' ') &&
            gap > chunk.fontSize * 0.22;
          lineStr += (needsSpace ? ' ' : '') + seg;
        }

        prevRight = Math.max(chunk.right, chunk.x + chunk.str.length * chunk.fontSize * 0.35);
        prevStr = seg;
      }

      const cleanedLine = repairExtractedBangla(lineStr);
      // Skip bare page numbers (both Arabic and Bengali digits)
      if (
        cleanedLine.length <= 1 ||
        /^\d{1,4}$/.test(cleanedLine) ||
        /^[\u09E6-\u09EF]{1,4}$/.test(cleanedLine)
      ) {
        continue;
      }
      textLines.push(cleanedLine);
    }

    // Rejoin soft-wrapped lines while preserving danda/sentence boundaries
    let joined = textLines
      .join(' ')
      .replace(/-\s+([a-z])/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();

    // Secondary whole-page Bijoy check (handles split ANSI spans whose font metadata was stripped)
    if (!pageUsedBijoy && isLikelyBijoyText(joined)) {
      joined = convertBijoySmart(joined);
      pageUsedBijoy = true;
      detectedBijoyAny = true;
    } else {
      joined = repairExtractedBangla(joined);
    }

    // Fallback to previously OCR-converted text cached permanently in IndexedDB
    if (joined.length < 25) {
      const cached = cachedOcrMap.get(p);
      if (cached && cached.trim().length > 0) {
        joined = repairExtractedBangla(cached.replace(/\n+/g, ' '));
      }
    }

    if (joined.length > 0) {
      totalChars += joined.length;
      pages.push({
        pdfPage: p,
        bookPage: p + bookPageOffset,
        text: joined,
        usedBijoyDecode: pageUsedBijoy,
      });
    }

    const doneCount = p - start + 1;
    onProgress?.({
      stage: pageUsedBijoy ? 'decoding' : 'reading',
      currentPage: p,
      totalPages: doc.numPages,
      percent: Math.round((doneCount / totalPagesToScan) * 48),
      sentencesFound: pages.reduce((acc, pg) => acc + pg.text.split(/[.!?।॥]+/).length, 0),
      conceptsPreview: [],
      message: pageUsedBijoy
        ? `Decoding Bangla font on PDF page ${p} of ${end}…`
        : `Reading PDF page ${p} of ${end}…`,
    });

    if (doneCount % 2 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  await loadingTask.destroy().catch(() => {});

  const isScanned = pages.length === 0 || totalChars < Math.max(40, totalPagesToScan * 12);

  return {
    pages,
    diagnostics: {
      totalPagesInDoc: doc.numPages,
      pagesScanned: totalPagesToScan,
      pagesWithText: pages.length,
      totalChars,
      detectedBijoy: detectedBijoyAny,
      isScanned,
      fontFamilies: Array.from(fontSet).slice(0, 8),
    },
  };
}

function analyzePages(pages: ExtractedBookPage[]): {
  sentences: CandidateSentence[];
  keyTerms: { term: string; score: number; isBangla: boolean; count: number }[];
  allNumbers: string[];
  isBanglaContent: boolean;
} {
  const rawSentences: { text: string; pdfPage?: number; bookPage?: number }[] = [];
  const allNumbersSet = new Set<string>();
  let banglaSentenceCount = 0;

  for (const pg of pages) {
    const baseText = isLikelyBijoyText(pg.text) ? convertBijoySmart(pg.text) : pg.text;
    const cleaned = repairExtractedBangla(baseText)
      .replace(/\b(e\.g|i\.e|vs|Dr|Mr|Mrs|Ms|Prof|Fig|Eq|No|p|pp|মো|ড|অধ্যা|পৃ)\./gi, '$1__DOT__')
      .replace(/\s+/g, ' ');

    // Split on English & Bengali sentence terminators (`।`, `॥`, `?`, `!`, `.`)
    const parts = cleaned.split(/(?<=[.!?।॥])\s+/);

    for (const part of parts) {
      const s = part.replace(/__DOT__/g, '.').replace(/\s+/g, ' ').trim();
      if (s.length < 22 || s.length > 340) continue;
      if (/\.{4,}/.test(s) || /_{5,}/.test(s)) continue;

      // Unicode-aware letter count: count English letters + Bangla codepoints (including vowel signs!)
      const letterCount = (s.match(/[A-Za-z\u0980-\u09FF]/g) || []).length;
      if (letterCount < s.length * 0.4) continue;

      if (BENGALI_CHAR_RE.test(s)) banglaSentenceCount++;

      const numMatches = s.match(new RegExp(NUMBER_REGEX.source, 'gi'));
      if (numMatches) {
        for (const nm of numMatches) {
          const trimmed = nm.trim();
          if (trimmed.length >= 1) allNumbersSet.add(trimmed);
        }
      }

      rawSentences.push({
        text: s,
        pdfPage: pg.pdfPage,
        bookPage: pg.bookPage,
      });
    }
  }

  const seen = new Set<string>();
  const uniqueSentences = rawSentences.filter((s) => {
    const key = s.text.toLowerCase().slice(0, 58);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const docCount = Math.max(1, uniqueSentences.length);
  const tf = new Map<string, number>();
  const df = new Map<string, number>();
  const canonicalForm = new Map<string, string>();
  const tokenizedList: string[][] = [];

  for (const s of uniqueSentences) {
    const tokens = tokenize(s.text);
    tokenizedList.push(tokens);
    const inDoc = new Set<string>();
    for (const t of tokens) {
      const k = stripBanglaSuffix(t).toLowerCase();
      tf.set(k, (tf.get(k) || 0) + 1);
      inDoc.add(k);
      const existing = canonicalForm.get(k);
      if (!existing || (/^[A-Z]/.test(t) && !/^[A-Z]/.test(existing))) {
        canonicalForm.set(k, t);
      }
    }
    for (const k of inDoc) {
      df.set(k, (df.get(k) || 0) + 1);
    }
  }

  const termScores = new Map<string, number>();
  const keyTerms: { term: string; score: number; isBangla: boolean; count: number }[] = [];

  for (const [k, count] of tf.entries()) {
    const docFreq = df.get(k) || 1;
    if (docCount > 14 && docFreq / docCount > 0.45) continue;
    const idf = Math.log(1 + docCount / docFreq);
    const term = canonicalForm.get(k) || k;
    const lengthBonus = Math.min(1.4, 0.8 + term.length * 0.04);
    const score = count * idf * lengthBonus;
    termScores.set(k, score);
    if (count >= 1) {
      keyTerms.push({
        term,
        score,
        isBangla: BENGALI_CHAR_RE.test(term),
        count,
      });
    }
  }

  keyTerms.sort((a, b) => b.score - a.score);

  const candidates: CandidateSentence[] = uniqueSentences.map((s, idx) => {
    const tokens = tokenizedList[idx];
    const isBangla = BENGALI_CHAR_RE.test(s.text);
    const hasNumber = NUMBER_REGEX.test(s.text);
    const hasFormula = /[=→≈≠≤≥±]/.test(s.text);
    const definitionMatch = extractDefinition(s.text);

    let score = 0;
    const uniqueToks = Array.from(new Set(tokens.map((t) => stripBanglaSuffix(t).toLowerCase())));
    for (const k of uniqueToks) {
      score += termScores.get(k) || 0;
    }
    score = score / Math.max(3, Math.sqrt(tokens.length + 1));

    // NCTB Board Exam priority cues
    if (definitionMatch) score *= 1.85;
    if (/(সাল|সনে|জনক|আবিষ্কার|একক|সূত্র|প্রকার|বৈশিষ্ট্য|উদাহরণ|কারণ|গুরুত্ব|উৎপন্ন)/.test(s.text)) {
      score *= 1.35;
    }
    if (/(SI unit|formula|law states|discovered by|invented by|types of|characteristics|importance)/i.test(s.text)) {
      score *= 1.3;
    }
    if (hasNumber) score *= 1.25;
    if (hasFormula) score *= 1.3;
    if (s.text.length >= 45 && s.text.length <= 190) score *= 1.15;

    return {
      text: s.text,
      normalized: s.text.toLowerCase(),
      pdfPage: s.pdfPage,
      bookPage: s.bookPage,
      isBangla,
      score,
      tokens,
      hasNumber,
      hasFormula,
      definitionMatch,
    };
  });

  candidates.sort((a, b) => b.score - a.score);

  return {
    sentences: candidates,
    keyTerms,
    allNumbers: Array.from(allNumbersSet),
    isBanglaContent: banglaSentenceCount >= uniqueSentences.length * 0.35 && banglaSentenceCount > 0,
  };
}

function buildCqParts(
  concept: string,
  sent: CandidateSentence,
  companionSent: CandidateSentence | undefined,
  isBangla: boolean
): CQPart[] {
  if (isBangla) {
    const kQ = sent.definitionMatch
      ? `${sent.definitionMatch.term} কাকে বলে?`
      : `"${concept}" কী?`;
    const kA = sent.definitionMatch ? sent.definitionMatch.desc : sent.text;

    const khQ = `${concept} বলতে কী বোঝায়? ব্যাখ্যা করো।`;
    const khA = companionSent ? `${sent.text} ${companionSent.text}` : sent.text;

    const gQ = `উদ্দীপকের আলোকে ${concept}-এর বৈশিষ্ট্য বা প্রক্রিয়াটি ব্যাখ্যা করো।`;
    const gA = `উদ্দীপকে বর্ণিত তথ্যের ভিত্তিতে বলা যায়— ${sent.text}${
      companionSent ? ` তাছাড়া, ${companionSent.text}` : ''
    }`;

    const ghQ = `উদ্দীপকের তথ্যের আলোকে ${concept}-এর গুরুত্ব বা প্রভাব বিশ্লেষণ করো।`;
    const ghA = `উদ্দীপক ও পাঠ্যবইয়ের তথ্য বিশ্লেষণ করলে দেখা যায় যে ${concept} বিষয়টি অত্যন্ত গুরুত্বপূর্ণ। ${
      companionSent ? companionSent.text : sent.text
    }`;

    return [
      { label: 'ক', level: 'জ্ঞানমূলক', marks: 1, question: kQ, answer: kA },
      { label: 'খ', level: 'অনুধাবনমূলক', marks: 2, question: khQ, answer: khA },
      { label: 'গ', level: 'প্রয়োগমূলক', marks: 3, question: gQ, answer: gA },
      { label: 'ঘ', level: 'উচ্চতর দক্ষতা', marks: 4, question: ghQ, answer: ghA },
    ];
  }

  return [
    {
      label: 'a',
      level: 'Knowledge',
      marks: 1,
      question: sent.definitionMatch
        ? `What is ${sent.definitionMatch.term}?`
        : `Define "${concept}".`,
      answer: sent.definitionMatch ? sent.definitionMatch.desc : sent.text,
    },
    {
      label: 'b',
      level: 'Comprehension',
      marks: 2,
      question: `What is meant by ${concept}? Explain briefly.`,
      answer: companionSent ? `${sent.text} ${companionSent.text}` : sent.text,
    },
    {
      label: 'c',
      level: 'Application',
      marks: 3,
      question: `Based on the stem, explain the process or principle behind ${concept}.`,
      answer: `${sent.text}${companionSent ? ` Furthermore, ${companionSent.text}` : ''}`,
    },
    {
      label: 'd',
      level: 'Higher-Order Thinking',
      marks: 4,
      question: `Analyze the significance or impact of ${concept} in light of the stem.`,
      answer: `From the stem and textbook context, ${concept} plays a key role. ${
        companionSent ? companionSent.text : sent.text
      }`,
    },
  ];
}

async function tryOnDeviceRefine(
  questions: QuizQuestion[],
  difficulty: QuizDifficulty
): Promise<boolean> {
  try {
    const g = globalThis as unknown as {
      LanguageModel?: {
        availability?: () => Promise<string>;
        create?: (opts?: { systemPrompt?: string }) => Promise<{
          prompt: (input: string) => Promise<string>;
          destroy?: () => void;
        }>;
      };
    };
    if (!g.LanguageModel?.availability || !g.LanguageModel?.create) return false;
    const avail = await g.LanguageModel.availability();
    if (avail !== 'available' && avail !== 'readily') return false;

    const session = await g.LanguageModel.create({
      systemPrompt:
        'Refine textbook quiz prompts concisely for NCTB school students. Preserve exact language (Bangla or English) and factual meaning. Return ONLY a JSON array of strings.',
    });

    const targets = questions
      .filter((q) => q.type !== 'cq' && q.type !== 'multi_mcq')
      .slice(0, 6);
    if (targets.length === 0) return false;

    const raw = await session.prompt(
      `Polish these ${targets.length} ${difficulty} quiz prompts without revealing answers:\n${JSON.stringify(
        targets.map((q) => ({ type: q.type, prompt: q.prompt, answer: q.answer }))
      )}`
    );
    session.destroy?.();

    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return false;
    const polished = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(polished) || polished.length !== targets.length) return false;

    let applied = 0;
    polished.forEach((p, idx) => {
      if (
        typeof p === 'string' &&
        p.trim().length > 15 &&
        !p.toLowerCase().includes(targets[idx].answer.toLowerCase())
      ) {
        targets[idx].prompt = p.trim();
        applied++;
      }
    });
    return applied > 0;
  } catch {
    return false;
  }
}

/**
 * Generate a complete offline quiz (supporting NCTB CQ, Multi-statement i/ii/iii MCQ,
 * standard MCQ, Fill in the Blank, True/False, and Short Answer) in Bangla or English.
 */
export async function generateQuizFromPages(
  pages: ExtractedBookPage[],
  options: QuizGenerationOptions
): Promise<GeneratedQuizResult> {
  const { count, difficulty, types, nctbMode = false, useOnDeviceModel = false, onProgress } = options;
  const activeTypes: QuizQuestionType[] =
    types.length > 0
      ? types
      : nctbMode
      ? ['mcq', 'multi_mcq', 'cq']
      : ['mcq', 'fill', 'truefalse'];

  onProgress?.({
    stage: 'analyzing',
    currentPage: pages.length,
    totalPages: pages.length,
    percent: 58,
    sentencesFound: 0,
    conceptsPreview: [],
    message: 'Scoring key NCTB concepts with offline TF-IDF…',
  });

  await new Promise((r) => setTimeout(r, 30));

  const { sentences, keyTerms, allNumbers, isBanglaContent } = analyzePages(pages);
  const topConcepts = keyTerms.slice(0, 14).map((t) => t.term);

  onProgress?.({
    stage: 'building',
    currentPage: pages.length,
    totalPages: pages.length,
    percent: 78,
    sentencesFound: sentences.length,
    conceptsPreview: topConcepts.slice(0, 8),
    message: nctbMode
      ? isBanglaContent
        ? 'সৃজনশীল (CQ) ও বহুনির্বাচনি (MCQ) প্রশ্ন তৈরি হচ্ছে…'
        : 'Composing NCTB Creative Questions & MCQs…'
      : 'Composing questions & distractors…',
  });

  await new Promise((r) => setTimeout(r, 30));

  if (sentences.length === 0) {
    return {
      questions: [],
      keyConcepts: topConcepts,
      engineLabel: 'Offline NCTB NLP',
      isBanglaContent,
      stats: { pagesScanned: pages.length, sentencesAnalyzed: 0, conceptsExtracted: 0 },
    };
  }

  const orderedSentences =
    difficulty === 'easy'
      ? [...sentences].sort(
          (a, b) =>
            (b.definitionMatch ? 28 : 0) +
            (b.text.length < 130 ? 8 : 0) +
            b.score -
            ((a.definitionMatch ? 28 : 0) + (a.text.length < 130 ? 8 : 0) + a.score)
        )
      : difficulty === 'hard'
      ? [...sentences].sort(
          (a, b) =>
            (b.text.length >= 90 ? 14 : 0) +
            (b.tokens.length >= 7 ? 10 : 0) +
            b.score -
            ((a.text.length >= 90 ? 14 : 0) + (a.tokens.length >= 7 ? 10 : 0) + a.score)
        )
      : sentences;

  const pickDistractors = (answer: string, isBangla: boolean, seed: string): string[] => {
    const ansLower = answer.toLowerCase();
    const ansBase = stripBanglaSuffix(answer).toLowerCase();

    if (NUMBER_REGEX.test(answer) && answer.trim().length <= 16) {
      const nums = generateNumericDistractors(answer.trim(), allNumbers);
      if (nums.length >= 3) return nums;
    }

    const candidates = keyTerms
      .filter((kt) => {
        if (kt.isBangla !== isBangla) return false;
        const k = kt.term.toLowerCase();
        const kBase = stripBanglaSuffix(kt.term).toLowerCase();
        if (k === ansLower || kBase === ansBase || k.includes(ansBase) || ansBase.includes(kBase)) {
          return false;
        }
        return Math.abs(kt.term.length - answer.length) <= Math.max(8, answer.length);
      })
      .slice(0, 20)
      .map((kt) => kt.term);

    const shuffled = deterministicShuffle(candidates, seed);
    const chosen: string[] = [];
    for (const c of shuffled) {
      if (!chosen.some((x) => x.toLowerCase() === c.toLowerCase())) {
        chosen.push(c);
      }
      if (chosen.length === 3) break;
    }

    if (chosen.length < 3) {
      for (const kt of keyTerms) {
        if (kt.term.toLowerCase() === ansLower) continue;
        if (chosen.some((x) => x.toLowerCase() === kt.term.toLowerCase())) continue;
        chosen.push(kt.term);
        if (chosen.length === 3) break;
      }
    }
    return chosen;
  };

  const pickBestTarget = (sent: CandidateSentence): string | null => {
    if (sent.definitionMatch) return sent.definitionMatch.term;

    if (difficulty !== 'hard' && sent.hasNumber) {
      const m = sent.text.match(NUMBER_REGEX);
      if (m && m[0].trim().length >= 2) return m[0].trim();
    }

    let bestToken: string | null = null;
    let bestScore = -1;
    const scoreMap = new Map(
      keyTerms.map((k) => [stripBanglaSuffix(k.term).toLowerCase(), k.score])
    );
    for (const tok of sent.tokens) {
      if (tok.length < (sent.isBangla ? 3 : 4)) continue;
      const sc = scoreMap.get(stripBanglaSuffix(tok).toLowerCase()) || 0;
      if (sc > bestScore) {
        bestScore = sc;
        bestToken = tok;
      }
    }
    return bestToken;
  };

  const questions: QuizQuestion[] = [];
  const usedTargets = new Set<string>();
  const usedSentenceKeys = new Set<string>();

  for (let i = 0; i < orderedSentences.length && questions.length < count; i++) {
    const sent = orderedSentences[i];
    const sKey = sent.normalized.slice(0, 52);
    if (usedSentenceKeys.has(sKey)) continue;

    const target = pickBestTarget(sent);
    if (!target) continue;
    if (usedTargets.has(target.toLowerCase()) && i < orderedSentences.length - 4) continue;

    const desiredType = activeTypes[questions.length % activeTypes.length];
    const qId = `q_${Date.now()}_${questions.length + 1}`;
    const companionSent = orderedSentences.find(
      (other, idx) => idx !== i && other.pdfPage === sent.pdfPage && other.normalized.slice(0, 40) !== sKey
    );

    const pageMeta = {
      pdfPage: sent.pdfPage,
      bookPage: sent.bookPage,
      sourceSentence: sent.text,
      concept: sent.definitionMatch?.term || target,
      isBangla: sent.isBangla,
    };

    // ---- NCTB Creative Question (সৃজনশীল / উদ্দীপক + ক, খ, গ, ঘ) ----
    if (desiredType === 'cq') {
      const thirdSent = orderedSentences.find(
        (other, idx) =>
          idx !== i &&
          other !== companionSent &&
          other.pdfPage === sent.pdfPage &&
          other.normalized.slice(0, 40) !== sKey
      );
      const stemParts = [sent.text];
      if (companionSent) stemParts.push(companionSent.text);
      if (thirdSent && stemParts.join(' ').length < 260) stemParts.push(thirdSent.text);
      const stem = stemParts.join(' ');
      const concept = sent.definitionMatch?.term || target;
      const cqParts = buildCqParts(concept, sent, companionSent, sent.isBangla);

      questions.push({
        id: qId,
        type: 'cq',
        prompt: sent.isBangla
          ? `সৃজনশীল প্রশ্ন (${concept}) — উদ্দীপকটি পড়ে ক–ঘ এর উত্তর দাও`
          : `Creative Question (${concept}) — Read the stem and answer (a)–(d)`,
        stem,
        cqParts,
        answer: cqParts[0].answer,
        explanation: stem,
        ...pageMeta,
      });
      usedTargets.add(concept.toLowerCase());
      usedSentenceKeys.add(sKey);
      continue;
    }

    // ---- NCTB Multi-Statement MCQ (বহুপদী সমাপ্তিসূচক: i, ii, iii) ----
    if (desiredType === 'multi_mcq') {
      const s2 = companionSent || orderedSentences[(i + 1) % orderedSentences.length];
      const s3 = orderedSentences[(i + 2) % orderedSentences.length];
      if (s2 && s3 && s2 !== sent && s3 !== sent) {
        const concept = sent.definitionMatch?.term || target;
        const t2 = pickBestTarget(s2);
        const t3 = pickBestTarget(s3);
        const makeIIIWrong = questions.length % 2 === 1 && t3;
        const fakeTerm = makeIIIWrong ? pickDistractors(t3!, sent.isBangla, qId + '_m')[0] : null;
        const stmt3 =
          makeIIIWrong && fakeTerm
            ? makeBlankSentence(s3.text, t3!).replace('________', fakeTerm)
            : s3.text;

        const statements = [
          truncateClean(sent.text, 120),
          truncateClean(s2.text, 120),
          truncateClean(stmt3, 120),
        ];

        const makeComboOptions = (bn: boolean) =>
          bn
            ? ['i ও ii', 'i ও iii', 'ii ও iii', 'i, ii ও iii']
            : ['i and ii', 'i and iii', 'ii and iii', 'i, ii and iii'];

        const options = makeComboOptions(sent.isBangla);
        const correctIdx = makeIIIWrong && fakeTerm ? 0 : 3;

        questions.push({
          id: qId,
          type: 'multi_mcq',
          prompt: sent.isBangla
            ? `"${concept}" সম্পর্কে নিচের কোন তথ্যগুলো সঠিক?`
            : `Which of the following statements about "${concept}" are correct?`,
          statements,
          options,
          correctIndex: correctIdx,
          answer: options[correctIdx],
          explanation:
            makeIIIWrong && fakeTerm
              ? sent.isBangla
                ? `সঠিক উত্তর "${options[correctIdx]}"। বিবৃতি iii-এ "${fakeTerm}" এর পরিবর্তে "${t3}" হবে।`
                : `Correct: "${options[correctIdx]}". Statement iii replaced "${t3}" with "${fakeTerm}".`
              : sent.isBangla
              ? `তিনটি বিবৃতিই পাঠ্যবইয়ের তথ্য অনুযায়ী সঠিক।`
              : `All three statements are supported directly by the textbook passage.`,
          ...pageMeta,
        });
        usedTargets.add((t2 || target).toLowerCase());
        usedSentenceKeys.add(sKey);
        continue;
      }
    }

    // ---- Standard MCQ ----
    if (desiredType === 'mcq') {
      if (sent.definitionMatch && sent.definitionMatch.desc.length >= 14) {
        const { term, desc } = sent.definitionMatch;
        const distractors = pickDistractors(term, sent.isBangla, qId);
        if (distractors.length === 3) {
          const options = deterministicShuffle([term, ...distractors], qId + '_opt');
          questions.push({
            id: qId,
            type: 'mcq',
            prompt: sent.isBangla
              ? `"${truncateClean(desc, 165)}" — এটি নিচের কোনটিকে নির্দেশ করে?`
              : `Which term is described as: "${truncateClean(desc, 165)}"?`,
            options,
            correctIndex: options.indexOf(term),
            answer: term,
            hint: sent.isBangla ? `শুরু: ${term.slice(0, 2)}…` : `Starts with "${term[0]}"`,
            explanation: sent.text,
            ...pageMeta,
          });
          usedTargets.add(term.toLowerCase());
          usedSentenceKeys.add(sKey);
          continue;
        }
      }

      const blanked = makeBlankSentence(sent.text, target);
      const distractors = pickDistractors(target, sent.isBangla, qId);
      if (blanked !== sent.text && distractors.length === 3) {
        const options = deterministicShuffle([target, ...distractors], qId + '_opt');
        questions.push({
          id: qId,
          type: 'mcq',
          prompt: sent.isBangla
            ? `শূন্যস্থানে নিচের কোনটি বসবে?\n"${truncateClean(blanked, 200)}"`
            : `Choose the best term to complete the statement:\n"${truncateClean(blanked, 200)}"`,
          options,
          correctIndex: options.indexOf(target),
          answer: target,
          hint: sent.isBangla ? `প্রথম অংশ: ${target.slice(0, 2)}…` : `Starts with "${target[0]}"`,
          explanation: sent.text,
          ...pageMeta,
        });
        usedTargets.add(target.toLowerCase());
        usedSentenceKeys.add(sKey);
        continue;
      }
    }

    // ---- Fill in the Blank ----
    if (desiredType === 'fill') {
      const blanked = makeBlankSentence(sent.text, target);
      if (blanked !== sent.text) {
        questions.push({
          id: qId,
          type: 'fill',
          prompt: truncateClean(blanked, 220),
          answer: target,
          hint: `${target.slice(0, Math.min(2, target.length))}${'_'.repeat(
            Math.max(1, Math.min(5, target.length - 2))
          )}`,
          explanation: sent.text,
          ...pageMeta,
        });
        usedTargets.add(target.toLowerCase());
        usedSentenceKeys.add(sKey);
        continue;
      }
    }

    // ---- True / False ----
    if (desiredType === 'truefalse') {
      const makeFalse = questions.length % 2 === 1;
      if (makeFalse) {
        const swapPool = pickDistractors(target, sent.isBangla, qId + '_tf');
        const fakeTerm = swapPool[0];
        const blanked = makeBlankSentence(sent.text, target);
        if (fakeTerm && blanked !== sent.text) {
          const falseStatement = blanked.replace('________', fakeTerm);
          questions.push({
            id: qId,
            type: 'truefalse',
            prompt: truncateClean(falseStatement, 220),
            options: sent.isBangla ? ['সত্য', 'মিথ্যা'] : ['True', 'False'],
            correctIndex: 1,
            answer: sent.isBangla ? 'মিথ্যা' : 'False',
            explanation: sent.isBangla
              ? `মিথ্যা। "${fakeTerm}" এর পরিবর্তে সঠিক শব্দ "${target}"।\nমূল বাক্য: ${sent.text}`
              : `False. Replace "${fakeTerm}" with "${target}".\nSource: ${sent.text}`,
            ...pageMeta,
          });
          usedTargets.add(target.toLowerCase());
          usedSentenceKeys.add(sKey);
          continue;
        }
      }

      questions.push({
        id: qId,
        type: 'truefalse',
        prompt: truncateClean(sent.text, 220),
        options: sent.isBangla ? ['সত্য', 'মিথ্যা'] : ['True', 'False'],
        correctIndex: 0,
        answer: sent.isBangla ? 'সত্য' : 'True',
        explanation: sent.isBangla
          ? `সত্য। বই থেকে সরাসরি নেওয়া তথ্য।\nমূল বাক্য: ${sent.text}`
          : `True. Directly supported by the text: ${sent.text}`,
        ...pageMeta,
      });
      usedTargets.add(target.toLowerCase());
      usedSentenceKeys.add(sKey);
      continue;
    }

    // ---- Short Answer (জ্ঞান/অনুধাবন) ----
    if (desiredType === 'short') {
      questions.push({
        id: qId,
        type: 'short',
        prompt: sent.definitionMatch
          ? sent.isBangla
            ? `${sent.definitionMatch.term} কাকে বলে? সংক্ষেপে লিখো।`
            : `Briefly define or explain "${sent.definitionMatch.term}".`
          : sent.isBangla
          ? `পাঠ্যবইয়ের তথ্য অনুযায়ী "${target}" সম্পর্কে ব্যাখ্যা করো।`
          : `Explain the role or meaning of "${target}" based on this passage.`,
        answer: sent.definitionMatch ? sent.definitionMatch.desc : sent.text,
        explanation: sent.text,
        ...pageMeta,
      });
      usedTargets.add(target.toLowerCase());
      usedSentenceKeys.add(sKey);
    }
  }

  let engineLabel = nctbMode ? 'Offline NCTB Engine' : 'Offline Local NLP';
  if (useOnDeviceModel && questions.length > 0) {
    onProgress?.({
      stage: 'refining',
      currentPage: pages.length,
      totalPages: pages.length,
      percent: 92,
      sentencesFound: sentences.length,
      conceptsPreview: topConcepts.slice(0, 8),
      message: 'Polishing prompts with on-device model…',
    });
    const refined = await tryOnDeviceRefine(questions, difficulty);
    if (refined) {
      engineLabel = nctbMode ? 'On-Device AI · NCTB' : 'On-Device AI + NLP';
    }
  }

  onProgress?.({
    stage: 'done',
    currentPage: pages.length,
    totalPages: pages.length,
    percent: 100,
    sentencesFound: sentences.length,
    conceptsPreview: topConcepts.slice(0, 8),
    message: isBanglaContent
      ? `${toBanglaDigits(questions.length)}টি প্রশ্ন অফলাইনে তৈরি হয়েছে`
      : `Ready — ${questions.length} questions generated offline`,
  });

  return {
    questions,
    keyConcepts: topConcepts,
    engineLabel,
    isBanglaContent,
    stats: {
      pagesScanned: pages.length,
      sentencesAnalyzed: sentences.length,
      conceptsExtracted: keyTerms.length,
    },
  };
}

export function formatQuizForWhiteboard(
  title: string,
  questions: QuizQuestion[],
  includeAnswers = false
): string {
  const lines: string[] = [];
  questions.slice(0, 12).forEach((q, idx) => {
    const isBn = !!q.isBangla;
    const labels = isBn ? BANGLA_OPTION_LABELS : ENGLISH_OPTION_LABELS;
    const num = isBn ? toBanglaDigits(idx + 1) : String(idx + 1);
    const pageTag =
      q.bookPage !== undefined && q.pdfPage !== undefined
        ? isBn
          ? ` (বই পৃষ্ঠা ${toBanglaDigits(q.bookPage)})`
          : ` (Book p.${q.bookPage})`
        : q.pdfPage !== undefined
        ? ` (p.${q.pdfPage})`
        : '';

    if (q.type === 'cq' && q.cqParts) {
      lines.push(`${num}. ${isBn ? 'উদ্দীপক:' : 'Stem:'} ${q.stem}${pageTag}`);
      q.cqParts.forEach((pt) => {
        const mk = isBn ? toBanglaDigits(pt.marks) : String(pt.marks);
        lines.push(`   ${pt.label}) ${pt.question} (${mk})`);
        if (includeAnswers) {
          lines.push(`      ${isBn ? 'উত্তর:' : 'Ans:'} ${pt.answer}`);
        }
      });
      lines.push('');
      return;
    }

    lines.push(`${num}. ${q.prompt.replace(/\n/g, ' ')}${pageTag}`);
    if (q.type === 'multi_mcq' && q.statements) {
      const roman = ['i', 'ii', 'iii'];
      q.statements.forEach((st, i) => {
        lines.push(`   ${roman[i]}. ${st}`);
      });
      lines.push(isBn ? '   নিচের কোনটি সঠিক?' : '   Which of the following is correct?');
    }
    if ((q.type === 'mcq' || q.type === 'multi_mcq') && q.options) {
      q.options.forEach((opt, i) => {
        lines.push(`   ${labels[i]}) ${opt}`);
      });
    } else if (q.type === 'truefalse' && q.options) {
      lines.push(`   [ ] ${q.options[0]}    [ ] ${q.options[1]}`);
    }
    if (includeAnswers) {
      lines.push(`   ${isBn ? 'উত্তর:' : 'Answer:'} ${q.answer}`);
    }
    lines.push('');
  });
  return `${title}\n\n${lines.join('\n').trim()}`;
}
