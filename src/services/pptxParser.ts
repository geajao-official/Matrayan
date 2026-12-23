import JSZip from 'jszip';
import { Slide, SlideDeck } from '../types';

const SUPPORTED_IMAGE_MIMES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.pjpeg': 'image/jpeg',
  '.pjp': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
};

const SUPPORTED_EXTENSIONS = ['.pptx', '.ppsx', '.potx', '.pptm', '.ppsm', '.potm'];

function getExt(filePath: string): string {
  const idx = filePath.lastIndexOf('.');
  return idx >= 0 ? filePath.slice(idx).toLowerCase() : '';
}

function getMimeType(filePath: string): string | null {
  return SUPPORTED_IMAGE_MIMES[getExt(filePath)] || null;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function resolveZipTargetPath(baseDir: string, target: string): string {
  const cleanTarget = safeDecode(target).replace(/\\/g, '/').trim();
  if (cleanTarget.startsWith('/')) {
    return cleanTarget.replace(/^\/+/, '');
  }
  const baseParts = baseDir.replace(/\\/g, '/').split('/').filter(Boolean);
  const targetParts = cleanTarget.split('/').filter(Boolean);
  for (const part of targetParts) {
    if (part === '..') {
      baseParts.pop();
    } else if (part !== '.') {
      baseParts.push(part);
    }
  }
  return baseParts.join('/');
}

function getDirName(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('/');
  return idx >= 0 ? normalized.slice(0, idx) : '';
}

function getBaseName(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('/');
  return idx >= 0 ? normalized.slice(idx + 1) : normalized;
}

function createZipLookup(zip: JSZip) {
  const lowerMap = new Map<string, JSZip.JSZipObject>();
  for (const key of Object.keys(zip.files)) {
    const file = zip.files[key];
    if (!file.dir) {
      lowerMap.set(key.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase(), file);
    }
  }
  return (path: string): JSZip.JSZipObject | undefined => {
    const normalized = path.replace(/\\/g, '/').replace(/^\/+/, '');
    return zip.files[normalized] || lowerMap.get(normalized.toLowerCase());
  };
}

function getRelationships(doc: Document): Map<string, { type: string; target: string }> {
  const map = new Map<string, { type: string; target: string }>();
  const nodes = Array.from(doc.getElementsByTagNameNS('*', 'Relationship'));
  const fallbackNodes = nodes.length > 0 ? nodes : Array.from(doc.getElementsByTagName('Relationship'));
  for (const rel of fallbackNodes) {
    const id = rel.getAttribute('Id') || rel.getAttribute('id') || '';
    const type = rel.getAttribute('Type') || rel.getAttribute('type') || '';
    const target = rel.getAttribute('Target') || rel.getAttribute('target') || '';
    if (id && target) {
      map.set(id, { type, target });
    }
  }
  return map;
}

function extractParagraphs(el: Element | Document): string[] {
  const paragraphs: string[] = [];
  const pNodes = Array.from(el.getElementsByTagNameNS('*', 'p'));
  for (const p of pNodes) {
    // Collect runs and explicit line breaks inside the paragraph
    const parts: string[] = [];
    const walk = (node: Node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const elem = node as Element;
      const local = elem.localName;
      if (local === 't') {
        parts.push(elem.textContent || '');
        return;
      }
      if (local === 'br') {
        parts.push('\n');
        return;
      }
      if (local === 'tab') {
        parts.push('  ');
        return;
      }
      for (const child of Array.from(elem.childNodes)) {
        walk(child);
      }
    };
    walk(p);
    const text = parts.join('').replace(/[ \t]+/g, ' ').trim();
    if (text) {
      paragraphs.push(text);
    }
  }
  return paragraphs;
}

function extractTables(doc: Document): string[][][] {
  const tables: string[][][] = [];
  const tblNodes = Array.from(doc.getElementsByTagNameNS('*', 'tbl'));
  for (const tbl of tblNodes) {
    const rows: string[][] = [];
    const trNodes = Array.from(tbl.childNodes).filter(
      (n): n is Element => n.nodeType === Node.ELEMENT_NODE && (n as Element).localName === 'tr'
    );
    for (const tr of trNodes) {
      const cells: string[] = [];
      const tcNodes = Array.from(tr.childNodes).filter(
        (n): n is Element => n.nodeType === Node.ELEMENT_NODE && (n as Element).localName === 'tc'
      );
      for (const tc of tcNodes) {
        const paras = extractParagraphs(tc);
        cells.push(paras.join(' '));
      }
      if (cells.some((c) => c.trim().length > 0)) {
        rows.push(cells);
      }
    }
    if (rows.length > 0) {
      tables.push(rows);
    }
  }
  return tables;
}

function isInsideElement(node: Element, localName: string): boolean {
  let parent = node.parentElement;
  while (parent) {
    if (parent.localName === localName) return true;
    parent = parent.parentElement;
  }
  return false;
}

function extractSolidBgColor(doc: Document): string | undefined {
  const bg = doc.getElementsByTagNameNS('*', 'bg')[0];
  if (!bg) return undefined;
  const bgPr = bg.getElementsByTagNameNS('*', 'bgPr')[0];
  if (!bgPr) return undefined;
  const solidFill = bgPr.getElementsByTagNameNS('*', 'solidFill')[0];
  if (!solidFill) return undefined;
  const srgb = solidFill.getElementsByTagNameNS('*', 'srgbClr')[0];
  const val = srgb?.getAttribute('val');
  if (val && /^[0-9a-fA-F]{6}$/.test(val)) {
    return `#${val.toLowerCase()}`;
  }
  return undefined;
}

function extractBgImageRelId(doc: Document): string | undefined {
  const bg = doc.getElementsByTagNameNS('*', 'bg')[0];
  if (!bg) return undefined;
  const blip = bg.getElementsByTagNameNS('*', 'blip')[0];
  if (!blip) return undefined;
  return (
    blip.getAttribute('r:embed') ||
    blip.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') ||
    undefined
  );
}

function extractImageRelIds(doc: Document): string[] {
  const ids: string[] = [];
  const picNodes = Array.from(doc.getElementsByTagNameNS('*', 'pic'));
  for (const pic of picNodes) {
    const blip = pic.getElementsByTagNameNS('*', 'blip')[0];
    if (!blip) continue;
    const rid =
      blip.getAttribute('r:embed') ||
      blip.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed');
    if (rid && !ids.includes(rid)) {
      ids.push(rid);
    }
  }
  return ids;
}

export function isDarkHexColor(hex?: string): boolean {
  if (!hex) return false;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}

export async function parsePPTXFile(file: File): Promise<SlideDeck> {
  const lowerName = file.name.toLowerCase();
  const ext = getExt(lowerName);

  if (ext === '.ppt' || ext === '.pps' || ext === '.pot') {
    throw new Error(
      'Legacy binary .ppt files cannot be read directly offline. Please open in PowerPoint, LibreOffice, or Google Slides and export as .pptx.'
    );
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    if (ext && !SUPPORTED_EXTENSIONS.includes(ext)) {
      throw new Error(
        `Unsupported presentation format (${ext}). Supported formats: .pptx, .ppsx, .potx, .pptm, .ppsm, .potm.`
      );
    }
    throw new Error('Could not read presentation file. Please make sure it is a valid .pptx presentation.');
  }

  const findZip = createZipLookup(zip);
  const parser = new DOMParser();

  // 1. Determine real slide order & aspect ratio from ppt/presentation.xml
  let orderedSlidePaths: string[] = [];
  let aspectRatio = 16 / 9;

  const presEntry = findZip('ppt/presentation.xml');
  const presRelsEntry = findZip('ppt/_rels/presentation.xml.rels');

  if (presEntry) {
    try {
      const presXml = await presEntry.async('string');
      const presDoc = parser.parseFromString(presXml, 'application/xml');

      // Aspect ratio (<p:sldSz cx="..." cy="..."/>)
      const sldSz = presDoc.getElementsByTagNameNS('*', 'sldSz')[0];
      if (sldSz) {
        const cx = parseFloat(sldSz.getAttribute('cx') || '0');
        const cy = parseFloat(sldSz.getAttribute('cy') || '0');
        if (cx > 0 && cy > 0) {
          aspectRatio = cx / cy;
        }
      }

      if (presRelsEntry) {
        const presRelsXml = await presRelsEntry.async('string');
        const presRelsDoc = parser.parseFromString(presRelsXml, 'application/xml');
        const relMap = getRelationships(presRelsDoc);

        const sldIds = Array.from(presDoc.getElementsByTagNameNS('*', 'sldId'));
        for (const sldId of sldIds) {
          const rid =
            sldId.getAttribute('r:id') ||
            sldId.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
          if (!rid) continue;
          const rel = relMap.get(rid);
          if (!rel) continue;
          const resolved = resolveZipTargetPath('ppt', rel.target);
          if (findZip(resolved)) {
            orderedSlidePaths.push(resolved);
          }
        }
      }
    } catch {
      // Fallback to file enumeration below
    }
  }

  // Fallback: enumerate ppt/slides/slide*.xml naturally
  if (orderedSlidePaths.length === 0) {
    orderedSlidePaths = Object.keys(zip.files)
      .filter((p) => !zip.files[p].dir && /^ppt\/slides\/[^/]+\.xml$/i.test(p.replace(/\\/g, '/')))
      .sort((a, b) => {
        const na = parseInt(a.match(/(\d+)\.xml$/i)?.[1] || '0', 10);
        const nb = parseInt(b.match(/(\d+)\.xml$/i)?.[1] || '0', 10);
        return na !== nb ? na - nb : a.localeCompare(b);
      });
  }

  if (orderedSlidePaths.length === 0) {
    throw new Error('No slides were found inside this presentation file.');
  }

  const imageDataCache = new Map<string, string>();
  const loadImageAsDataUrl = async (zipPath: string): Promise<string | null> => {
    const cacheKey = zipPath.toLowerCase();
    if (imageDataCache.has(cacheKey)) {
      return imageDataCache.get(cacheKey)!;
    }
    const zipObj = findZip(zipPath);
    if (!zipObj) return null;
    const mime = getMimeType(zipPath);
    if (!mime) return null;
    const base64 = await zipObj.async('base64');
    const url = `data:${mime};base64,${base64}`;
    imageDataCache.set(cacheKey, url);
    return url;
  };

  const slides: Slide[] = [];

  for (let idx = 0; idx < orderedSlidePaths.length; idx++) {
    const slidePath = orderedSlidePaths[idx];
    const slideEntry = findZip(slidePath);
    if (!slideEntry) continue;

    const xmlStr = await slideEntry.async('string');
    const doc = parser.parseFromString(xmlStr, 'application/xml');

    let slideTitle = '';
    let slideSubtitle = '';
    const bullets: string[] = [];

    // Extract text from all shapes (including grouped shapes <p:grpSp>), skipping table cells
    const shapes = Array.from(doc.getElementsByTagNameNS('*', 'sp'));
    for (const sp of shapes) {
      if (isInsideElement(sp, 'tbl')) continue;
      const ph = sp.getElementsByTagNameNS('*', 'ph')[0];
      const phType = ph?.getAttribute('type') || '';
      const paras = extractParagraphs(sp);
      if (paras.length === 0) continue;

      if ((phType === 'title' || phType === 'ctrTitle') && !slideTitle) {
        slideTitle = paras.join(' ');
      } else if (phType === 'subTitle' && !slideSubtitle) {
        slideSubtitle = paras.join(' ');
      } else {
        bullets.push(...paras);
      }
    }

    // Extract structured tables
    const tables = extractTables(doc);

    // Extract any extra text inside graphicFrames (SmartArt / diagrams) outside tables
    const frames = Array.from(doc.getElementsByTagNameNS('*', 'graphicFrame'));
    for (const frame of frames) {
      if (frame.getElementsByTagNameNS('*', 'tbl').length > 0) continue;
      const paras = extractParagraphs(frame);
      bullets.push(...paras);
    }

    // Deduplicate identical consecutive lines
    const cleanBullets = bullets.filter(
      (line) => line !== slideTitle && line !== slideSubtitle
    );

    if (!slideTitle && cleanBullets.length > 0) {
      slideTitle = cleanBullets.shift() || `Slide ${idx + 1}`;
    }
    if (!slideTitle) {
      slideTitle = `Slide ${idx + 1}`;
    }

    // Relationships (images, background image, speaker notes)
    const slideDir = getDirName(slidePath);
    const slideName = getBaseName(slidePath);
    const relsPath = `${slideDir}/_rels/${slideName}.rels`;
    const relsEntry = findZip(relsPath);

    const imageUrls: string[] = [];
    let backgroundImage: string | undefined;
    const backgroundColor = extractSolidBgColor(doc);
    let notes = '';

    if (relsEntry) {
      try {
        const relsStr = await relsEntry.async('string');
        const relsDoc = parser.parseFromString(relsStr, 'application/xml');
        const relMap = getRelationships(relsDoc);

        // Background image
        const bgRelId = extractBgImageRelId(doc);
        if (bgRelId && relMap.has(bgRelId)) {
          const target = resolveZipTargetPath(slideDir, relMap.get(bgRelId)!.target);
          const dataUrl = await loadImageAsDataUrl(target);
          if (dataUrl) backgroundImage = dataUrl;
        }

        // Slide images (preserve slide appearance order first)
        const orderedPicIds = extractImageRelIds(doc);
        const usedRelIds = new Set<string>(bgRelId ? [bgRelId] : []);

        for (const rid of orderedPicIds) {
          if (usedRelIds.has(rid)) continue;
          const rel = relMap.get(rid);
          if (!rel || !rel.type.toLowerCase().includes('/image')) continue;
          const target = resolveZipTargetPath(slideDir, rel.target);
          const dataUrl = await loadImageAsDataUrl(target);
          if (dataUrl) {
            imageUrls.push(dataUrl);
            usedRelIds.add(rid);
          }
        }

        // Any remaining image relationships not picked up above
        for (const [rid, rel] of relMap.entries()) {
          if (rel.type.toLowerCase().includes('/image') && !usedRelIds.has(rid)) {
            const target = resolveZipTargetPath(slideDir, rel.target);
            const dataUrl = await loadImageAsDataUrl(target);
            if (dataUrl && !imageUrls.includes(dataUrl)) {
              imageUrls.push(dataUrl);
            }
          } else if (rel.type.toLowerCase().includes('/notesslide')) {
            const notesPath = resolveZipTargetPath(slideDir, rel.target);
            const notesEntry = findZip(notesPath);
            if (notesEntry) {
              const notesXml = await notesEntry.async('string');
              const notesDoc = parser.parseFromString(notesXml, 'application/xml');
              const noteParas = extractParagraphs(notesDoc).filter(
                (line) => !/^\d+$/.test(line.trim())
              );
              if (noteParas.length > 0) {
                notes = noteParas.join('\n');
              }
            }
          }
        }
      } catch {
        // Ignore optional relationship parse issues
      }
    }

    slides.push({
      id: `slide_${idx + 1}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: slideTitle,
      subtitle: slideSubtitle || undefined,
      bullets: cleanBullets,
      tables: tables.length > 0 ? tables : undefined,
      imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
      backgroundColor,
      backgroundImage,
      notes: notes || undefined,
    });
  }

  const cleanDeckTitle = file.name.replace(/\.(pptx|ppsx|potx|pptm|ppsm|potm)$/i, '');
  return {
    id: `deck_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: cleanDeckTitle,
    grade: 'Uploaded',
    subject: `${slides.length} ${slides.length === 1 ? 'slide' : 'slides'}`,
    slides,
    aspectRatio,
  };
}
