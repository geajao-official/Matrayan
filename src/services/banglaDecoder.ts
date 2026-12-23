/**
 * Offline Bangla Unicode repair & Bijoy/SutonnyMJ ANSI-to-Unicode converter.
 * Fixes common text-layer encoding issues found inside NCTB Bangladesh PDFs.
 */

export const BENGALI_CHAR_RE = /[\u0980-\u09FF]/;
export const BENGALI_COMBINING_KAR_START_RE = /^[\u09BE-\u09CD\u09D7\u0981-\u0983\u200C\u200D]/;
export const BENGALI_PRE_KAR_RE = /[\u09BF\u09C7\u09C8]/; // ি ে ৈ
export const BENGALI_CONS_RE = /[\u0995-\u09B9\u09DC-\u09DF]/;

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
export const BANGLA_OPTION_LABELS = ['ক', 'খ', 'গ', 'ঘ'];
export const ENGLISH_OPTION_LABELS = ['A', 'B', 'C', 'D'];

export function toBanglaDigits(input: number | string): string {
  return String(input).replace(/\d/g, (d) => BANGLA_DIGITS[Number(d)] ?? d);
}

// Known legacy Bijoy/ANSI font name fragments present in NCTB PDF metadata
const BIJOY_FONT_NAME_RE =
  /sutonny|bijoy|bijay|bangla|boishakhi|prothoma|bhorer|kalpurushansi|solaimanlipi.*ansi|bensen.*ansi|nikosh.*ansi|vrinda.*ansi|sulekha|moinak|priyanka/i;

export function isBijoyFontName(fontName?: string): boolean {
  if (!fontName) return false;
  return BIJOY_FONT_NAME_RE.test(fontName);
}

/**
 * Heuristic check for SutonnyMJ / Bijoy ANSI encoded Bangla inside a PDF text stream.
 */
export function isLikelyBijoyText(text: string): boolean {
  if (!text || text.length < 12) return false;
  // Already predominantly real Unicode Bangla
  const bnCount = (text.match(/[\u0980-\u09FF]/g) || []).length;
  const asciiCount = (text.match(/[A-Za-z]/g) || []).length;
  if (bnCount > asciiCount * 0.6 && bnCount > 10) return false;

  // Signature symbols that appear heavily in Bijoy ANSI PDFs but rarely in normal English textbooks
  const sigMatches = text.match(/[†‡¨©®ªµ¶ÁÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ„…›œšžŸ`]/g) || [];
  const bijoyWordHits =
    text.match(/\b(evsjv|Avgv|†kvb|wk¶|weÁvb|cÖ|c„w_|ms¯‹|¯^v|Z¡|gvb|K‡i|n‡q|hvq|GB|†h|Ges|Kivi|Rb¨|†_‡K|nq|nj|K‡ib|kã|cvV|Aa¨vq|c„ôv|DËi|cÖkœ)\S*/g) || [];

  if (bijoyWordHits.length >= 2) return true;
  if (sigMatches.length >= 4 && sigMatches.length / Math.max(1, text.length) > 0.02) return true;
  return false;
}

// Core Bijoy ANSI -> Unicode Bangla lookup (longest keys first when replacing)
const BIJOY_MULTI_MAP: [string, string][] = [
  ['Av', 'আ'],
  ['A', 'অ'],
  ['B', 'ই'],
  ['C', 'ঈ'],
  ['D', 'উ'],
  ['E', 'ঊ'],
  ['F', 'ঋ'],
  ['G', 'এ'],
  ['H', 'ঐ'],
  ['I', 'ও'],
  ['J', 'ঔ'],
  ['K', 'ক'],
  ['L', 'খ'],
  ['M', 'গ'],
  ['N', 'ঘ'],
  ['O', 'ঙ'],
  ['P', 'চ'],
  ['Q', 'ছ'],
  ['R', 'জ'],
  ['S', 'ঝ'],
  ['T', 'ঞ'],
  ['U', 'ট'],
  ['V', 'ঠ'],
  ['W', 'ড'],
  ['X', 'ঢ'],
  ['Y', 'ণ'],
  ['Z', 'ত'],
  ['_', 'থ'],
  ['`', 'দ'],
  ['a', 'ধ'],
  ['b', 'ন'],
  ['c', 'প'],
  ['d', 'ফ'],
  ['e', 'ব'],
  ['f', 'ভ'],
  ['g', 'ম'],
  ['h', 'য'],
  ['i', 'র'],
  ['j', 'ল'],
  ['k', 'শ'],
  ['l', 'ষ'],
  ['m', 'স'],
  ['n', 'হ'],
  ['o', 'ড়'],
  ['p', 'ঢ়'],
  ['q', 'য়'],
  ['r', 'ৎ'],
  ['s', 'ং'],
  ['t', 'ঃ'],
  ['u', 'ঁ'],
  ['v', 'া'],
  ['w', 'ি'],
  ['x', 'ী'],
  ['y', 'ু'],
  ['z', 'ু'],
  ['~', 'ূ'],
  ['„', 'ৃ'],
  ['…', 'ৃ'],
  ['†', 'ে'],
  ['‡', 'ে'],
  ['ˆ', 'ৈ'],
  ['‰', 'ৈ'],
  ['Š', 'ৗ'],
  ['¨', '্য'],
  ['«', '্র'],
  ['Ö', '্র'],
  ['ª', '্র'],
  ['ø', '্ল'],
  ['­', ''],
  ['&', '্'],
  ['|', '।'],
  ['\\', '।'],
  ['©', 'র্'],
  ['®', 'ষ্'],
  ['¯', 'স্'],
  ['°', 'ক্ক'],
  ['±', 'ক্ট'],
  ['²', 'ক্ত'],
  ['³', 'ক্ত'],
  ['´', 'ক্র'],
  ['µ', 'ক্র'],
  ['¶', 'ক্ষ'],
  ['·', 'ক্স'],
  ['¸', 'গু'],
  ['¹', 'গ্গ'],
  ['º', 'গ্ন'],
  ['»', 'গ্ম'],
  ['¼', 'ঙ্ক'],
  ['½', 'ঙ্গ'],
  ['¾', 'জ্জ'],
  ['¿', 'জ্র'],
  ['À', 'ঞ্চ'],
  ['Á', 'জ্ঞ'],
  ['Â', 'ঞ্ছ'],
  ['Ã', 'ঞ্জ'],
  ['Ä', 'ট্ট'],
  ['Å', 'ড্ড'],
  ['Æ', 'ণ্ঠ'],
  ['Ç', 'ণ্ড'],
  ['È', 'ত্ত'],
  ['É', 'ত্থ'],
  ['Ê', 'ত্ন'],
  ['Ë', 'ত্ত'],
  ['Ì', 'ত্র'],
  ['Í', 'থ্ব'],
  ['Î', 'ত্র'],
  ['Ï', 'দ্ধ'],
  ['Ð', 'দ্ব'],
  ['Ñ', 'ধ্ব'],
  ['Ò', 'ন'],
  ['Ó', 'ন্ট'],
  ['Ô', 'ন্ড'],
  ['Õ', 'ন্ত'],
  ['Ö', '্র'],
  ['×', 'ন্থ'],
  ['Ø', 'ন্দ'],
  ['Ù', 'ন্ধ'],
  ['Ú', 'ন্ন'],
  ['Û', 'ন্ব'],
  ['Ü', 'ন্ম'],
  ['Ý', 'ন্স'],
  ['Þ', 'প্ত'],
  ['ß', 'প্প'],
  ['à', 'প্ল'],
  ['á', 'প্স'],
  ['â', 'ফ্ল'],
  ['ã', 'ব্জ'],
  ['ä', 'ব্দ'],
  ['å', 'ব্ধ'],
  ['æ', 'ব্ব'],
  ['ç', 'ব্ল'],
  ['è', 'ভ্র'],
  ['é', 'ম্ন'],
  ['ê', 'ম্প'],
  ['ë', 'ম্ভ'],
  ['ì', 'ম্ম'],
  ['í', 'ম্ল'],
  ['î', 'ল্ক'],
  ['ï', 'ল্গ'],
  ['ð', 'ল্ট'],
  ['ñ', 'ল্ড'],
  ['ò', 'ল্প'],
  ['ó', 'ল্ফ'],
  ['ô', 'ষ্ঠ'],
  ['õ', 'ষ্ণ'],
  ['ö', 'ষ্প'],
  ['÷', 'ষ্ফ'],
  ['ø', '্ল'],
  ['ù', 'ষ্ক'],
  ['ú', 'স্ত'],
  ['û', 'স্থ'],
  ['ü', 'হু'],
  ['ý', 'হ্র'],
  ['þ', 'হ্ন'],
  ['ÿ', 'ক্ষ'],
  ['š', 'ন্'],
  ['›', 'ণ্'],
  ['œ', 'ন'],
  ['ž', ''],
  ['Ÿ', ''],
  ['^', '্ব'],
  ['¢', '্'],
  ['£', '্'],
  ['¤', '্'],
  ['¥', '্'],
  ['¦', '্'],
  ['§', '্'],
  ['0', '০'],
  ['1', '১'],
  ['2', '২'],
  ['3', '৩'],
  ['4', '৪'],
  ['5', '৫'],
  ['6', '৬'],
  ['7', '৭'],
  ['8', '৮'],
  ['9', '৯'],
];

const BIJOY_SORTED = [...BIJOY_MULTI_MAP].sort((a, b) => b[0].length - a[0].length);
const BIJOY_LOOKUP = new Map(BIJOY_MULTI_MAP);

/**
 * Converts a Bijoy/SutonnyMJ ANSI string into clean Unicode Bangla.
 */
export function convertBijoyToUnicode(input: string): string {
  if (!input) return '';
  let out = '';
  let i = 0;
  while (i < input.length) {
    // Check 2-char sequences first (e.g., Av -> আ)
    if (i + 1 < input.length) {
      const two = input.slice(i, i + 2);
      if (two === 'Av') {
        out += 'আ';
        i += 2;
        continue;
      }
      if (two === '‡v' || two === '†v') {
        out += 'ো';
        i += 2;
        continue;
      }
    }
    const ch = input[i];
    const mapped = BIJOY_LOOKUP.get(ch);
    out += mapped !== undefined ? mapped : ch;
    i++;
  }
  return repairExtractedBangla(out, true);
}

/**
 * Fallback safety check in case any compound sequence slipped through.
 */
export function convertBijoySmart(input: string): string {
  let s = input;
  for (const [k, v] of BIJOY_SORTED) {
    if (k.length >= 2) {
      s = s.split(k).join(v);
    }
  }
  return convertBijoyToUnicode(s);
}

/**
 * Detects whether a Bangla word has an impossible logical-Unicode pre-kar
 * (e.g. `ি`, `ে`, or `ৈ` at the start of a word or right after another matra/space/punctuation),
 * which only happens in legacy visual-order PDF text streams.
 */
function hasVisualPreKarOrder(word: string): boolean {
  return /(^|[\u09BE-\u09C4\u09C7\u09C8\u09CB\u09CC\u09D7\u0981-\u0983])[\u09BF\u09C7\u09C8][\u0995-\u09B9\u09DC-\u09DF]/.test(
    word
  );
}

/**
 * Repairs common PDF & OCR Bangla ordering artifacts WITHOUT mangling valid
 * logical Unicode Bangla (such as Tesseract OCR output or pasted text).
 * Set `reorderVisualPreKars = true` ONLY for Bijoy/SutonnyMJ visual-order output.
 */
export function repairExtractedBangla(raw: string, reorderVisualPreKars = false): string {
  if (!raw) return '';
  let s = raw.normalize('NFC');

  // Remove stray spaces between Bangla letters and combining marks / hasanta
  s = s.replace(/\s+([\u09BE-\u09CD\u09D7\u0981-\u0983])/g, '$1');
  s = s.replace(/(\u09CD)\s+/g, '$1');

  // Combine separated nuktas
  s = s.replace(/\u09AF\u09BC/g, '\u09DF'); // য + ় -> য়
  s = s.replace(/\u09A1\u09BC/g, '\u09DC'); // ড + ় -> ড়
  s = s.replace(/\u09A2\u09BC/g, '\u09DD'); // ঢ + ় -> ঢ়

  // Only reorder visual-order pre-kars (`িক` -> `কি`) when explicitly decoding
  // legacy Bijoy visual-order output, OR on individual words that clearly start
  // with an illegal leading pre-kar in logical Unicode.
  if (reorderVisualPreKars) {
    s = s.replace(
      /([\u09BF\u09C7\u09C8])([\u0995-\u09B9\u09DC-\u09DF](?:\u09CD[\u0995-\u09B9\u09DC-\u09DF])*)/g,
      '$2$1'
    );
  } else {
    s = s.replace(/(^|[\s"'“”‘’([{\-–—।,:;!?])([\u0980-\u09FF]+)/g, (match, prefix, word) => {
      if (!hasVisualPreKarOrder(word)) return match;
      const fixed = word.replace(
        /([\u09BF\u09C7\u09C8])([\u0995-\u09B9\u09DC-\u09DF](?:\u09CD[\u0995-\u09B9\u09DC-\u09DF])*)/g,
        '$2$1'
      );
      return prefix + fixed;
    });
  }

  // Merge `ে` + `া` -> `ো` and `ে` + `ৗ` -> `ৌ`
  s = s.replace(/\u09C7\u09BE/g, '\u09CB');
  s = s.replace(/\u09C7\u09D7/g, '\u09CC');

  // Remove duplicate identical vowel signs or double hasanta glitches
  s = s.replace(/([\u09BE-\u09C4\u09C7\u09C8\u09CB\u09CC])\1+/g, '$1');
  s = s.replace(/\u09CD{2,}/g, '\u09CD');

  // Normalize stray zero-width characters & double spaces
  s = s.replace(/\u200B/g, '');
  s = s.replace(/[ \t]+/g, ' ');
  s = s.replace(/ ([।,;:!?])/g, '$1');
  return s.trim();
}
