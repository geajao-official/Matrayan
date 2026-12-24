import JSZip from 'jszip';
import {
  Slide,
  SlideDeck,
  SlideElement,
  SlideImageElement,
  SlideLineElement,
  SlideShapeElement,
  SlideTableCell,
  SlideTableElement,
  SlideTextParagraph,
  SlideTextRun,
  SlideTransition,
  SlideTransitionType,
} from '../types';

const EMU_PER_PT = 12700;
const DEFAULT_SLIDE_W_EMU = 12192000; // 16:9 widescreen (13.333 in)
const DEFAULT_SLIDE_H_EMU = 6858000; // 7.5 in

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

const PRESET_COLORS: Record<string, string> = {
  black: '000000',
  white: 'ffffff',
  red: 'ff0000',
  green: '008000',
  blue: '0000ff',
  yellow: 'ffff00',
  cyan: '00ffff',
  magenta: 'ff00ff',
  gray: '808080',
  grey: '808080',
  dkgray: 'a9a9a9',
  ltgray: 'd3d3d3',
  orange: 'ffa500',
  purple: '800080',
  navy: '000080',
  teal: '008080',
  maroon: '800000',
  silver: 'c0c0c0',
  brown: 'a52a2a',
  pink: 'ffc0cb',
  gold: 'ffd700',
};

const DEFAULT_THEME_COLORS: Record<string, string> = {
  dk1: '000000',
  lt1: 'ffffff',
  dk2: '44546a',
  lt2: 'e7e6e6',
  accent1: '4472c4',
  accent2: 'ed7d31',
  accent3: 'a5a5a5',
  accent4: 'ffc000',
  accent5: '5b9bd5',
  accent6: '70ad47',
  hlink: '0563c1',
  folHlink: '954f72',
  tx1: '000000',
  bg1: 'ffffff',
  tx2: '44546a',
  bg2: 'e7e6e6',
};

interface TransformRect {
  x: number;
  y: number;
  w: number;
  h: number;
  rot?: number;
  flipH?: boolean;
  flipV?: boolean;
}

interface GroupTransform {
  x: number;
  y: number;
  w: number;
  h: number;
  chX: number;
  chY: number;
  chW: number;
  chH: number;
}

interface TextDefaults {
  fontSizePt?: number;
  color?: string;
  bold?: boolean;
  fontFamily?: string;
  align?: 'left' | 'center' | 'right' | 'justify';
}

interface ThemeFonts {
  major?: string;
  minor?: string;
}

interface PlaceholderInfo {
  rect?: TransformRect;
  vAlign?: 'top' | 'middle' | 'bottom';
  geom?: string;
  defaults?: TextDefaults;
}

interface ParsedBackground {
  color?: string;
  gradient?: string;
  imageUrl?: string;
}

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
    if (part === '..') baseParts.pop();
    else if (part !== '.') baseParts.push(part);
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

function firstChildNS(parent: Element | Document | null | undefined, localName: string): Element | null {
  if (!parent) return null;
  for (const child of Array.from(parent.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE && (child as Element).localName === localName) {
      return child as Element;
    }
  }
  return null;
}

function childrenNS(parent: Element | Document | null | undefined, localName: string): Element[] {
  if (!parent) return [];
  const out: Element[] = [];
  for (const child of Array.from(parent.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE && (child as Element).localName === localName) {
      out.push(child as Element);
    }
  }
  return out;
}

function getAttrRel(el: Element | null, name: string): string | null {
  if (!el) return null;
  return (
    el.getAttribute(`r:${name}`) ||
    el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', name) ||
    el.getAttribute(name) ||
    null
  );
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = l * 255;
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    hue2rgb(p, q, h + 1 / 3) * 255,
    hue2rgb(p, q, h) * 255,
    hue2rgb(p, q, h - 1 / 3) * 255,
  ];
}

function resolveColorElement(
  container: Element | null | undefined,
  themeColors: Record<string, string>,
  phClrOverride?: string
): { hex: string; alpha: number } | undefined {
  if (!container) return undefined;
  const srgb = firstChildNS(container, 'srgbClr');
  const scheme = firstChildNS(container, 'schemeClr');
  const sys = firstChildNS(container, 'sysClr');
  const prst = firstChildNS(container, 'prstClr');

  const clrNode = srgb || scheme || sys || prst;
  if (!clrNode) return undefined;

  let rawHex = '';
  if (srgb) {
    rawHex = (srgb.getAttribute('val') || '').trim();
  } else if (scheme) {
    const key = (scheme.getAttribute('val') || '').trim();
    if (key === 'phClr' && phClrOverride) {
      rawHex = phClrOverride;
    } else {
      rawHex = themeColors[key] || DEFAULT_THEME_COLORS[key] || '';
    }
  } else if (sys) {
    rawHex = (sys.getAttribute('lastClr') || sys.getAttribute('val') || '').trim();
  } else if (prst) {
    const name = (prst.getAttribute('val') || '').toLowerCase();
    rawHex = PRESET_COLORS[name] || '';
  }

  rawHex = rawHex.replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(rawHex)) return undefined;

  let r = parseInt(rawHex.slice(0, 2), 16);
  let g = parseInt(rawHex.slice(2, 4), 16);
  let b = parseInt(rawHex.slice(4, 6), 16);
  let alpha = 1;

  // Apply OOXML color modifiers (lumMod, lumOff, tint, shade, alpha)
  const lumMod = firstChildNS(clrNode, 'lumMod');
  const lumOff = firstChildNS(clrNode, 'lumOff');
  if (lumMod || lumOff) {
    const [h, s, l0] = rgbToHsl(r, g, b);
    let l = l0;
    if (lumMod) l *= parseFloat(lumMod.getAttribute('val') || '100000') / 100000;
    if (lumOff) l += parseFloat(lumOff.getAttribute('val') || '0') / 100000;
    [r, g, b] = hslToRgb(h, s, clamp(l, 0, 1));
  }

  const tint = firstChildNS(clrNode, 'tint');
  if (tint) {
    const t = parseFloat(tint.getAttribute('val') || '100000') / 100000;
    r = r + (255 - r) * (1 - t);
    g = g + (255 - g) * (1 - t);
    b = b + (255 - b) * (1 - t);
  }

  const shade = firstChildNS(clrNode, 'shade');
  if (shade) {
    const sh = parseFloat(shade.getAttribute('val') || '100000') / 100000;
    r *= sh;
    g *= sh;
    b *= sh;
  }

  const alphaNode = firstChildNS(clrNode, 'alpha');
  if (alphaNode) {
    alpha = clamp(parseFloat(alphaNode.getAttribute('val') || '100000') / 100000, 0, 1);
  }

  return { hex: rgbToHex(r, g, b), alpha };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6 || alpha >= 0.999) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function extractGradientCss(
  gradFill: Element | null | undefined,
  themeColors: Record<string, string>,
  phClrOverride?: string
): string | undefined {
  if (!gradFill) return undefined;
  const gsLst = firstChildNS(gradFill, 'gsLst');
  if (!gsLst) return undefined;
  const stops = childrenNS(gsLst, 'gs');
  if (stops.length < 2) return undefined;

  const parsedStops = stops
    .map((gs) => {
      const pos = clamp(parseFloat(gs.getAttribute('pos') || '0') / 1000, 0, 100);
      const clr = resolveColorElement(gs, themeColors, phClrOverride);
      if (!clr) return null;
      return { pos, css: hexToRgba(clr.hex, clr.alpha) };
    })
    .filter((s): s is { pos: number; css: string } => Boolean(s))
    .sort((a, b) => a.pos - b.pos);

  if (parsedStops.length < 2) return undefined;

  const pathNode = firstChildNS(gradFill, 'path');
  if (pathNode && pathNode.getAttribute('path') === 'circle') {
    const fillToRect = firstChildNS(pathNode, 'fillToRect');
    const l = fillToRect ? parseFloat(fillToRect.getAttribute('l') || '50000') / 1000 : 50;
    const t = fillToRect ? parseFloat(fillToRect.getAttribute('t') || '50000') / 1000 : 50;
    return `radial-gradient(circle at ${l.toFixed(1)}% ${t.toFixed(1)}%, ${parsedStops
      .map((s) => `${s.css} ${s.pos.toFixed(1)}%`)
      .join(', ')})`;
  }

  const lin = firstChildNS(gradFill, 'lin');
  let cssAngle = 135;
  if (lin) {
    const angRaw = parseFloat(lin.getAttribute('ang') || '0') / 60000;
    // OOXML angle 0 is left-to-right (CSS 90deg), rotates clockwise
    cssAngle = (angRaw + 90) % 360;
  }
  return `linear-gradient(${cssAngle.toFixed(1)}deg, ${parsedStops
    .map((s) => `${s.css} ${s.pos.toFixed(1)}%`)
    .join(', ')})`;
}

interface CustomPathData {
  d: string;
  viewW: number;
  viewH: number;
}

function parseCustGeomPath(spPr: Element | null | undefined): CustomPathData | undefined {
  const custGeom = firstChildNS(spPr, 'custGeom');
  if (!custGeom) return undefined;
  const pathLst = firstChildNS(custGeom, 'pathLst');
  if (!pathLst) return undefined;
  const pathNodes = childrenNS(pathLst, 'path');
  if (pathNodes.length === 0) return undefined;

  // Build coordinate lookup from gdLst if formulas reference named guides (basic numeric fallback)
  const commands: string[] = [];
  let maxW = 0;
  let maxH = 0;

  const parseNum = (val: string | null): number | null => {
    if (!val) return null;
    const n = parseFloat(val);
    return Number.isFinite(n) ? n : null;
  };

  for (const pathEl of pathNodes) {
    const pw = parseFloat(pathEl.getAttribute('w') || '0');
    const ph = parseFloat(pathEl.getAttribute('h') || '0');
    if (pw > maxW) maxW = pw;
    if (ph > maxH) maxH = ph;

    for (const cmd of Array.from(pathEl.childNodes)) {
      if (cmd.nodeType !== Node.ELEMENT_NODE) continue;
      const el = cmd as Element;
      const name = el.localName;
      if (name === 'moveTo') {
        const pt = firstChildNS(el, 'pt');
        const x = parseNum(pt?.getAttribute('x') || null);
        const y = parseNum(pt?.getAttribute('y') || null);
        if (x === null || y === null) continue;
        commands.push(`M ${x} ${y}`);
      } else if (name === 'lnTo') {
        const pt = firstChildNS(el, 'pt');
        const x = parseNum(pt?.getAttribute('x') || null);
        const y = parseNum(pt?.getAttribute('y') || null);
        if (x === null || y === null) continue;
        commands.push(`L ${x} ${y}`);
      } else if (name === 'quadBezTo') {
        const pts = childrenNS(el, 'pt');
        if (pts.length >= 2) {
          const x1 = parseNum(pts[0].getAttribute('x'));
          const y1 = parseNum(pts[0].getAttribute('y'));
          const x2 = parseNum(pts[1].getAttribute('x'));
          const y2 = parseNum(pts[1].getAttribute('y'));
          if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
            commands.push(`Q ${x1} ${y1} ${x2} ${y2}`);
          }
        }
      } else if (name === 'cubicBezTo') {
        const pts = childrenNS(el, 'pt');
        if (pts.length >= 3) {
          const nums = pts.slice(0, 3).map((p) => [parseNum(p.getAttribute('x')), parseNum(p.getAttribute('y'))]);
          if (nums.every(([x, y]) => x !== null && y !== null)) {
            commands.push(`C ${nums[0][0]} ${nums[0][1]} ${nums[1][0]} ${nums[1][1]} ${nums[2][0]} ${nums[2][1]}`);
          }
        }
      } else if (name === 'close') {
        commands.push('Z');
      }
    }
  }

  if (commands.length === 0) return undefined;

  // Fallback viewBox dimensions from extracted coordinates when w/h omitted on <a:path>
  if (maxW <= 0 || maxH <= 0) {
    const coordNums = commands
      .join(' ')
      .split(/[\s,]+/)
      .filter((t) => /^-?\d+(\.\d+)?$/.test(t))
      .map(Number);
    for (let i = 0; i + 1 < coordNums.length; i += 2) {
      if (coordNums[i] > maxW) maxW = coordNums[i];
      if (coordNums[i + 1] > maxH) maxH = coordNums[i + 1];
    }
  }
  if (maxW <= 0 || maxH <= 0) return undefined;

  return { d: commands.join(' '), viewW: maxW, viewH: maxH };
}

interface ParsedTablePartStyle {
  fillColor?: string;
  borderColor?: string;
  textColor?: string;
  bold?: boolean;
}

interface ParsedTableStyle {
  wholeTbl?: ParsedTablePartStyle;
  firstRow?: ParsedTablePartStyle;
  lastRow?: ParsedTablePartStyle;
  firstCol?: ParsedTablePartStyle;
  lastCol?: ParsedTablePartStyle;
  band1H?: ParsedTablePartStyle;
  band2H?: ParsedTablePartStyle;
  band1V?: ParsedTablePartStyle;
  band2V?: ParsedTablePartStyle;
}

function extractEffectShadowCss(
  spPr: Element | null | undefined,
  themeColors: Record<string, string>
): string | undefined {
  const effectLst = firstChildNS(spPr, 'effectLst');
  if (!effectLst) return undefined;
  const shadows: string[] = [];

  const glow = firstChildNS(effectLst, 'glow');
  if (glow) {
    const radPt = parseFloat(glow.getAttribute('rad') || '0') / EMU_PER_PT;
    const clr = resolveColorElement(glow, themeColors);
    if (radPt > 0 && clr) {
      shadows.push(`0 0 ${Math.min(28, radPt * 1.4).toFixed(1)}px ${Math.min(10, radPt * 0.45).toFixed(1)}px ${hexToRgba(clr.hex, clr.alpha)}`);
    }
  }

  const outerShdw = firstChildNS(effectLst, 'outerShdw');
  if (outerShdw) {
    const blurPt = parseFloat(outerShdw.getAttribute('blurRad') || '0') / EMU_PER_PT;
    const distPt = parseFloat(outerShdw.getAttribute('dist') || '0') / EMU_PER_PT;
    const dirRad = ((parseFloat(outerShdw.getAttribute('dir') || '0') / 60000) * Math.PI) / 180;
    const dx = Math.cos(dirRad) * distPt;
    const dy = Math.sin(dirRad) * distPt;
    const clr = resolveColorElement(outerShdw, themeColors);
    if (clr && (blurPt > 0 || distPt > 0)) {
      shadows.push(`${dx.toFixed(1)}px ${dy.toFixed(1)}px ${Math.min(24, blurPt * 1.2).toFixed(1)}px ${hexToRgba(clr.hex, Math.min(0.85, clr.alpha))}`);
    }
  }

  return shadows.length > 0 ? shadows.join(', ') : undefined;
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
  const list = nodes.length > 0 ? nodes : Array.from(doc.getElementsByTagName('Relationship'));
  for (const rel of list) {
    const id = rel.getAttribute('Id') || rel.getAttribute('id') || '';
    const type = rel.getAttribute('Type') || rel.getAttribute('type') || '';
    const target = rel.getAttribute('Target') || rel.getAttribute('target') || '';
    if (id && target) {
      map.set(id, { type, target });
    }
  }
  return map;
}

function parseTransform(
  spPrOrXfrm: Element | null | undefined,
  directXfrm = false
): TransformRect | null {
  if (!spPrOrXfrm) return null;
  const xfrm = directXfrm ? spPrOrXfrm : firstChildNS(spPrOrXfrm, 'xfrm');
  if (!xfrm) return null;
  const off = firstChildNS(xfrm, 'off');
  const ext = firstChildNS(xfrm, 'ext');
  if (!off || !ext) return null;
  const x = parseFloat(off.getAttribute('x') || '0');
  const y = parseFloat(off.getAttribute('y') || '0');
  const w = parseFloat(ext.getAttribute('cx') || '0');
  const h = parseFloat(ext.getAttribute('cy') || '0');
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) {
    return null;
  }
  const rotRaw = parseFloat(xfrm.getAttribute('rot') || '0');
  const rot = Number.isFinite(rotRaw) && rotRaw !== 0 ? rotRaw / 60000 : undefined;
  const flipH = xfrm.getAttribute('flipH') === '1' || xfrm.getAttribute('flipH') === 'true';
  const flipV = xfrm.getAttribute('flipV') === '1' || xfrm.getAttribute('flipV') === 'true';
  return { x, y, w, h, rot, flipH, flipV };
}

function mapRectThroughGroups(rect: TransformRect, stack: GroupTransform[]): TransformRect {
  let { x, y, w, h } = rect;
  for (let i = stack.length - 1; i >= 0; i--) {
    const g = stack[i];
    const scaleX = g.chW > 0 ? g.w / g.chW : 1;
    const scaleY = g.chH > 0 ? g.h / g.chH : 1;
    x = g.x + (x - g.chX) * scaleX;
    y = g.y + (y - g.chY) * scaleY;
    w = w * scaleX;
    h = h * scaleY;
  }
  return { ...rect, x, y, w, h };
}

function resolveFontName(raw: string | null | undefined, themeFonts: ThemeFonts): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed === '+mj-lt' || trimmed === '+mj-ea' || trimmed === '+mj-cs') {
    return themeFonts.major;
  }
  if (trimmed === '+mn-lt' || trimmed === '+mn-ea' || trimmed === '+mn-cs') {
    return themeFonts.minor;
  }
  return trimmed;
}

function parseAlign(val: string | null | undefined): 'left' | 'center' | 'right' | 'justify' | undefined {
  switch (val) {
    case 'ctr':
      return 'center';
    case 'r':
      return 'right';
    case 'just':
    case 'dist':
      return 'justify';
    case 'l':
      return 'left';
    default:
      return undefined;
  }
}

function parseVAlign(val: string | null | undefined): 'top' | 'middle' | 'bottom' | undefined {
  switch (val) {
    case 'ctr':
      return 'middle';
    case 'b':
      return 'bottom';
    case 't':
      return 'top';
    default:
      return undefined;
  }
}

function parseDash(ln: Element | null | undefined): 'solid' | 'dash' | 'dot' | undefined {
  const prst = firstChildNS(ln, 'prstDash')?.getAttribute('val') || '';
  if (!prst || prst === 'solid') return 'solid';
  if (prst.includes('dot')) return 'dot';
  return 'dash';
}

function parseTextDefaultsFromLevel(
  lvlNode: Element | null | undefined,
  themeColors: Record<string, string>,
  themeFonts: ThemeFonts
): TextDefaults {
  if (!lvlNode) return {};
  const defRPr = firstChildNS(lvlNode, 'defRPr');
  const align = parseAlign(lvlNode.getAttribute('algn'));
  if (!defRPr) return { align };
  const szRaw = defRPr.getAttribute('sz');
  const fontSizePt = szRaw ? parseFloat(szRaw) / 100 : undefined;
  const bold =
    defRPr.getAttribute('b') === '1' || defRPr.getAttribute('b') === 'true'
      ? true
      : defRPr.getAttribute('b') === '0'
      ? false
      : undefined;
  const solid = firstChildNS(defRPr, 'solidFill');
  const clr = resolveColorElement(solid, themeColors);
  const latin = firstChildNS(defRPr, 'latin')?.getAttribute('typeface');
  const cs = firstChildNS(defRPr, 'cs')?.getAttribute('typeface');
  const fontFamily = resolveFontName(cs || latin, themeFonts);
  return {
    fontSizePt: fontSizePt && fontSizePt > 0 ? fontSizePt : undefined,
    color: clr ? hexToRgba(clr.hex, clr.alpha) : undefined,
    bold,
    fontFamily,
    align,
  };
}

function parseParagraphsRich(
  txBody: Element | null | undefined,
  themeColors: Record<string, string>,
  themeFonts: ThemeFonts,
  defaults?: TextDefaults,
  styleDefColor?: string,
  slideNumber?: number
): SlideTextParagraph[] {
  if (!txBody) return [];
  const pNodes = childrenNS(txBody, 'p');
  const lstStyle = firstChildNS(txBody, 'lstStyle');
  const out: SlideTextParagraph[] = [];

  for (let pIdx = 0; pIdx < pNodes.length; pIdx++) {
    const p = pNodes[pIdx];
    const pPr = firstChildNS(p, 'pPr');
    const lvl = parseInt(pPr?.getAttribute('lvl') || '0', 10) || 0;
    const lvlStyle = lstStyle ? firstChildNS(lstStyle, `lvl${clamp(lvl + 1, 1, 9)}pPr`) : null;
    const lvlDef = parseTextDefaultsFromLevel(lvlStyle, themeColors, themeFonts);
    const pDefRPr = firstChildNS(pPr, 'defRPr');
    const pDefClr = resolveColorElement(firstChildNS(pDefRPr, 'solidFill'), themeColors);

    const align = parseAlign(pPr?.getAttribute('algn')) || lvlDef.align || defaults?.align;

    // Bullet detection
    let bullet: string | null | undefined = undefined;
    if (pPr) {
      if (firstChildNS(pPr, 'buNone')) {
        bullet = null;
      } else {
        const buChar = firstChildNS(pPr, 'buChar');
        const buAutoNum = firstChildNS(pPr, 'buAutoNum');
        if (buChar) {
          const ch = buChar.getAttribute('char') || '•';
          bullet = ch.trim() || '•';
        } else if (buAutoNum) {
          bullet = `${pIdx + 1}.`;
        }
      }
    }

    // Spacing
    let spaceBeforePt: number | undefined;
    const spcBef = firstChildNS(pPr, 'spcBef');
    if (spcBef) {
      const spcPts = firstChildNS(spcBef, 'spcPts');
      if (spcPts) spaceBeforePt = parseFloat(spcPts.getAttribute('val') || '0') / 100;
    }
    let spaceAfterPt: number | undefined;
    const spcAft = firstChildNS(pPr, 'spcAft');
    if (spcAft) {
      const spcPts = firstChildNS(spcAft, 'spcPts');
      if (spcPts) spaceAfterPt = parseFloat(spcPts.getAttribute('val') || '0') / 100;
    }
    let lineSpacing: number | undefined;
    const lnSpc = firstChildNS(pPr, 'lnSpc');
    if (lnSpc) {
      const spcPct = firstChildNS(lnSpc, 'spcPct');
      if (spcPct) {
        const val = parseFloat(spcPct.getAttribute('val') || '100000') / 100000;
        if (val >= 0.7 && val <= 3.0) lineSpacing = val;
      }
    }

    const runs: SlideTextRun[] = [];
    for (const child of Array.from(p.childNodes)) {
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const el = child as Element;
      const local = el.localName;

      if (local === 'br') {
        runs.push({ text: '\n' });
        continue;
      }

      if (local === 'r' || local === 'fld') {
        const tNode = firstChildNS(el, 't');
        let text = tNode?.textContent ?? '';
        if (local === 'fld' && el.getAttribute('type') === 'slidenum' && slideNumber) {
          text = String(slideNumber);
        }
        if (!text) continue;

        const rPr = firstChildNS(el, 'rPr');
        const szRaw = rPr?.getAttribute('sz') || pDefRPr?.getAttribute('sz');
        const fontSizePt = szRaw
          ? parseFloat(szRaw) / 100
          : lvlDef.fontSizePt || defaults?.fontSizePt;

        const boldAttr = rPr?.getAttribute('b');
        const bold =
          boldAttr === '1' || boldAttr === 'true'
            ? true
            : boldAttr === '0' || boldAttr === 'false'
            ? false
            : lvlDef.bold ?? defaults?.bold;

        const italicAttr = rPr?.getAttribute('i');
        const italic = italicAttr === '1' || italicAttr === 'true' ? true : undefined;

        const uAttr = rPr?.getAttribute('u');
        const underline = uAttr && uAttr !== 'none' ? true : undefined;

        const strikeAttr = rPr?.getAttribute('strike');
        const strike = strikeAttr && strikeAttr !== 'noStrike' ? true : undefined;

        const baselineRaw = rPr?.getAttribute('baseline');
        const baseline = baselineRaw ? parseFloat(baselineRaw) / 1000 : undefined;

        const solid = firstChildNS(rPr, 'solidFill');
        const rClr = resolveColorElement(solid, themeColors);
        const color =
          (rClr ? hexToRgba(rClr.hex, rClr.alpha) : undefined) ||
          (pDefClr ? hexToRgba(pDefClr.hex, pDefClr.alpha) : undefined) ||
          lvlDef.color ||
          defaults?.color ||
          styleDefColor;

        const highlightNode = firstChildNS(rPr, 'highlight');
        const hClr = resolveColorElement(highlightNode, themeColors);

        const latin = firstChildNS(rPr, 'latin')?.getAttribute('typeface');
        const cs = firstChildNS(rPr, 'cs')?.getAttribute('typeface');
        const ea = firstChildNS(rPr, 'ea')?.getAttribute('typeface');
        const fontFamily =
          resolveFontName(cs || latin || ea, themeFonts) ||
          lvlDef.fontFamily ||
          defaults?.fontFamily;

        runs.push({
          text,
          bold,
          italic,
          underline,
          strike,
          color,
          fontSizePt: fontSizePt && fontSizePt > 0 ? fontSizePt : undefined,
          fontFamily,
          highlight: hClr ? hexToRgba(hClr.hex, hClr.alpha) : undefined,
          baseline: baseline && baseline !== 0 ? baseline : undefined,
        });
      }
    }

    // Preserve empty lines only if surrounded by text or skip trailing empty
    const combinedText = runs.map((r) => r.text).join('');
    if (combinedText.trim().length > 0 || (pIdx > 0 && pIdx < pNodes.length - 1)) {
      out.push({
        runs,
        align,
        bullet,
        indentLevel: lvl > 0 ? lvl : undefined,
        spaceBeforePt,
        spaceAfterPt,
        lineSpacing,
      });
    }
  }

  return out;
}

function paragraphsToPlainStrings(paragraphs: SlideTextParagraph[]): string[] {
  return paragraphs
    .map((p) =>
      p.runs
        .map((r) => r.text)
        .join('')
        .replace(/[ \t]+/g, ' ')
        .trim()
    )
    .filter((t) => t.length > 0);
}

function extractPlainParagraphs(el: Element | Document): string[] {
  const paragraphs: string[] = [];
  const pNodes = Array.from(el.getElementsByTagNameNS('*', 'p'));
  for (const p of pNodes) {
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
      for (const child of Array.from(elem.childNodes)) walk(child);
    };
    walk(p);
    const text = parts.join('').replace(/[ \t]+/g, ' ').trim();
    if (text) paragraphs.push(text);
  }
  return paragraphs;
}

function parsePlaceholderMap(
  doc: Document,
  themeColors: Record<string, string>,
  themeFonts: ThemeFonts,
  masterDefaults?: { title?: TextDefaults; body?: TextDefaults; other?: TextDefaults }
): Map<string, PlaceholderInfo> {
  const map = new Map<string, PlaceholderInfo>();
  const spNodes = Array.from(doc.getElementsByTagNameNS('*', 'sp'));
  for (const sp of spNodes) {
    const nvSpPr = firstChildNS(sp, 'nvSpPr');
    const nvPr = firstChildNS(nvSpPr, 'nvPr');
    const ph = firstChildNS(nvPr, 'ph');
    if (!ph) continue;
    const type = ph.getAttribute('type') || '';
    const idx = ph.getAttribute('idx') || '';
    const spPr = firstChildNS(sp, 'spPr');
    const rect = parseTransform(spPr) || undefined;
    const geom = firstChildNS(spPr, 'prstGeom')?.getAttribute('prst') || undefined;
    const txBody = firstChildNS(sp, 'txBody');
    const bodyPr = firstChildNS(txBody, 'bodyPr');
    const vAlign = parseVAlign(bodyPr?.getAttribute('anchor'));
    const lstStyle = firstChildNS(txBody, 'lstStyle');
    const lvl1 = firstChildNS(lstStyle, 'lvl1pPr');
    const localDef = parseTextDefaultsFromLevel(lvl1, themeColors, themeFonts);

    const baseDef =
      type === 'title' || type === 'ctrTitle'
        ? masterDefaults?.title
        : type === 'body' || type === 'subTitle'
        ? masterDefaults?.body
        : masterDefaults?.other;

    const info: PlaceholderInfo = {
      rect,
      vAlign,
      geom,
      defaults: {
        fontSizePt: localDef.fontSizePt ?? baseDef?.fontSizePt,
        color: localDef.color ?? baseDef?.color,
        bold: localDef.bold ?? baseDef?.bold,
        fontFamily: localDef.fontFamily ?? baseDef?.fontFamily,
        align: localDef.align ?? baseDef?.align,
      },
    };
    if (idx) map.set(`idx:${idx}`, info);
    if (type) map.set(`type:${type}`, info);
  }
  return map;
}

function lookupPlaceholder(
  type: string,
  idx: string,
  ...maps: Array<Map<string, PlaceholderInfo> | undefined>
): PlaceholderInfo | undefined {
  let merged: PlaceholderInfo = {};
  // Walk from lowest priority (master) to highest (layout)
  for (let i = maps.length - 1; i >= 0; i--) {
    const m = maps[i];
    if (!m) continue;
    const hit = (idx && m.get(`idx:${idx}`)) || (type && m.get(`type:${type}`));
    if (!hit) continue;
    merged = {
      rect: hit.rect || merged.rect,
      vAlign: hit.vAlign || merged.vAlign,
      geom: hit.geom || merged.geom,
      defaults: {
        fontSizePt: hit.defaults?.fontSizePt ?? merged.defaults?.fontSizePt,
        color: hit.defaults?.color ?? merged.defaults?.color,
        bold: hit.defaults?.bold ?? merged.defaults?.bold,
        fontFamily: hit.defaults?.fontFamily ?? merged.defaults?.fontFamily,
        align: hit.defaults?.align ?? merged.defaults?.align,
      },
    };
  }
  return merged.rect || merged.defaults || merged.vAlign ? merged : undefined;
}

export function isDarkHexColor(color?: string): boolean {
  if (!color) return false;
  const trimmed = color.trim().toLowerCase();
  let r = 255;
  let g = 255;
  let b = 255;
  let a = 1;

  if (trimmed.startsWith('rgb')) {
    const m = trimmed.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
    if (!m) return false;
    r = parseFloat(m[1]);
    g = parseFloat(m[2]);
    b = parseFloat(m[3]);
    a = m[4] !== undefined ? clamp(parseFloat(m[4]), 0, 1) : 1;
  } else {
    let clean = trimmed.replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    if (clean.length !== 6 || !/^[0-9a-f]{6}$/.test(clean)) return false;
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  }

  // Blend translucent colors against white for contrast calculation
  const effR = r * a + 255 * (1 - a);
  const effG = g * a + 255 * (1 - a);
  const effB = b * a + 255 * (1 - a);
  const luminance = (0.299 * effR + 0.587 * effG + 0.114 * effB) / 255;
  return luminance < 0.5;
}

export async function parsePPTXFile(file: File): Promise<SlideDeck> {
  const lowerName = file.name.toLowerCase();
  const ext = getExt(lowerName);

  if (ext === '.ppt' || ext === '.pps' || ext === '.pot') {
    throw new Error(
      'Legacy binary .ppt files cannot be previewed directly offline. Click "Open in PowerPoint" to launch it in Microsoft PowerPoint, or save it as .pptx.'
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

  const readXml = async (zipPath: string): Promise<Document | null> => {
    const entry = findZip(zipPath);
    if (!entry) return null;
    try {
      const str = await entry.async('string');
      return parser.parseFromString(str, 'application/xml');
    } catch {
      return null;
    }
  };

  const readRels = async (partPath: string): Promise<Map<string, { type: string; target: string }>> => {
    const dir = getDirName(partPath);
    const name = getBaseName(partPath);
    const relsDoc = await readXml(`${dir}/_rels/${name}.rels`);
    return relsDoc ? getRelationships(relsDoc) : new Map();
  };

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

  // Parse theme helper
  interface ParsedThemeData {
    colors: Record<string, string>;
    fonts: ThemeFonts;
    fillStyles: Element[];
    bgFillStyles: Element[];
    themeDir: string;
    themeRels: Map<string, { type: string; target: string }>;
  }

  const parseTheme = async (themePath: string): Promise<ParsedThemeData> => {
    const colors: Record<string, string> = { ...DEFAULT_THEME_COLORS };
    const fonts: ThemeFonts = {};
    const fillStyles: Element[] = [];
    const bgFillStyles: Element[] = [];
    const themeDir = getDirName(themePath);
    const themeRels = await readRels(themePath);
    const doc = await readXml(themePath);
    if (!doc) return { colors, fonts, fillStyles, bgFillStyles, themeDir, themeRels };

    const clrScheme = doc.getElementsByTagNameNS('*', 'clrScheme')[0];
    if (clrScheme) {
      for (const child of Array.from(clrScheme.childNodes)) {
        if (child.nodeType !== Node.ELEMENT_NODE) continue;
        const el = child as Element;
        const srgb = firstChildNS(el, 'srgbClr')?.getAttribute('val');
        const sys = firstChildNS(el, 'sysClr')?.getAttribute('lastClr') || firstChildNS(el, 'sysClr')?.getAttribute('val');
        const hex = (srgb || sys || '').replace(/^#/, '');
        if (/^[0-9a-fA-F]{6}$/.test(hex)) {
          colors[el.localName] = hex.toLowerCase();
        }
      }
      // PowerPoint aliases
      if (colors.dk1) colors.tx1 = colors.dk1;
      if (colors.lt1) colors.bg1 = colors.lt1;
      if (colors.dk2) colors.tx2 = colors.dk2;
      if (colors.lt2) colors.bg2 = colors.lt2;
    }

    const majorFont = doc.getElementsByTagNameNS('*', 'majorFont')[0];
    const minorFont = doc.getElementsByTagNameNS('*', 'minorFont')[0];
    fonts.major = firstChildNS(majorFont, 'latin')?.getAttribute('typeface') || undefined;
    fonts.minor = firstChildNS(minorFont, 'latin')?.getAttribute('typeface') || undefined;

    const fmtScheme = doc.getElementsByTagNameNS('*', 'fmtScheme')[0];
    if (fmtScheme) {
      const fillStyleLst = firstChildNS(fmtScheme, 'fillStyleLst');
      if (fillStyleLst) {
        for (const child of Array.from(fillStyleLst.childNodes)) {
          if (child.nodeType === Node.ELEMENT_NODE) fillStyles.push(child as Element);
        }
      }
      const bgFillStyleLst = firstChildNS(fmtScheme, 'bgFillStyleLst');
      if (bgFillStyleLst) {
        for (const child of Array.from(bgFillStyleLst.childNodes)) {
          if (child.nodeType === Node.ELEMENT_NODE) bgFillStyles.push(child as Element);
        }
      }
    }

    return { colors, fonts, fillStyles, bgFillStyles, themeDir, themeRels };
  };

  const defaultTheme = await parseTheme('ppt/theme/theme1.xml');

  // Parse ppt/tableStyles.xml once for table style inheritance
  const tableStylesMap = new Map<string, ParsedTableStyle>();
  const tblStylesDoc = await readXml('ppt/tableStyles.xml');
  if (tblStylesDoc) {
    const parsePartStyle = (partEl: Element | null | undefined): ParsedTablePartStyle | undefined => {
      if (!partEl) return undefined;
      const tcStyle = firstChildNS(partEl, 'tcStyle');
      const tcTxStyle = firstChildNS(partEl, 'tcTxStyle');
      const fill = firstChildNS(tcStyle, 'fill');
      const fillClr = resolveColorElement(firstChildNS(fill, 'solidFill'), defaultTheme.colors);
      const tcBdr = firstChildNS(tcStyle, 'tcBdr');
      const bdrLn =
        firstChildNS(firstChildNS(tcBdr, 'insideH'), 'ln') ||
        firstChildNS(firstChildNS(tcBdr, 'bottom'), 'ln') ||
        firstChildNS(firstChildNS(tcBdr, 'left'), 'ln');
      const borderClr = bdrLn && !firstChildNS(bdrLn, 'noFill')
        ? resolveColorElement(firstChildNS(bdrLn, 'solidFill'), defaultTheme.colors)
        : undefined;
      const textClr = resolveColorElement(tcTxStyle, defaultTheme.colors);
      const bold = tcTxStyle?.getAttribute('b') === 'on' ? true : undefined;
      if (!fillClr && !borderClr && !textClr && !bold) return undefined;
      return {
        fillColor: fillClr ? hexToRgba(fillClr.hex, fillClr.alpha) : undefined,
        borderColor: borderClr ? hexToRgba(borderClr.hex, borderClr.alpha) : undefined,
        textColor: textClr ? hexToRgba(textClr.hex, textClr.alpha) : undefined,
        bold,
      };
    };

    const styleNodes = Array.from(tblStylesDoc.getElementsByTagNameNS('*', 'tblStyle'));
    for (const st of styleNodes) {
      const styleId = (st.getAttribute('styleId') || '').toLowerCase();
      if (!styleId) continue;
      tableStylesMap.set(styleId, {
        wholeTbl: parsePartStyle(firstChildNS(st, 'wholeTbl')),
        firstRow: parsePartStyle(firstChildNS(st, 'firstRow')),
        lastRow: parsePartStyle(firstChildNS(st, 'lastRow')),
        firstCol: parsePartStyle(firstChildNS(st, 'firstCol')),
        lastCol: parsePartStyle(firstChildNS(st, 'lastCol')),
        band1H: parsePartStyle(firstChildNS(st, 'band1H')),
        band2H: parsePartStyle(firstChildNS(st, 'band2H')),
        band1V: parsePartStyle(firstChildNS(st, 'band1V')),
        band2V: parsePartStyle(firstChildNS(st, 'band2V')),
      });
    }
  }

  const resolveFillElement = async (
    fillEl: Element | null | undefined,
    partDir: string,
    relMap: Map<string, { type: string; target: string }>,
    themeColors: Record<string, string>,
    phClrOverride?: string
  ): Promise<ParsedBackground | undefined> => {
    if (!fillEl) return undefined;
    const tag = fillEl.localName;
    if (tag === 'noFill') return undefined;
    if (tag === 'blipFill') {
      const blip = firstChildNS(fillEl, 'blip');
      const rid = getAttrRel(blip, 'embed');
      if (rid && relMap.has(rid)) {
        const target = resolveZipTargetPath(partDir, relMap.get(rid)!.target);
        const imageUrl = await loadImageAsDataUrl(target);
        if (imageUrl) return { imageUrl };
      }
      return undefined;
    }
    if (tag === 'gradFill') {
      const gradient = extractGradientCss(fillEl, themeColors, phClrOverride);
      if (gradient) return { gradient };
      return undefined;
    }
    if (tag === 'solidFill') {
      const clr = resolveColorElement(fillEl, themeColors, phClrOverride);
      if (clr) return { color: hexToRgba(clr.hex, clr.alpha) };
      return undefined;
    }
    return undefined;
  };

  const extractBackground = async (
    doc: Document | null,
    partDir: string,
    relMap: Map<string, { type: string; target: string }>,
    theme: ParsedThemeData
  ): Promise<ParsedBackground | undefined> => {
    if (!doc) return undefined;
    const cSld = firstChildNS(doc.documentElement, 'cSld');
    const bg = firstChildNS(cSld, 'bg');
    if (!bg) return undefined;

    const bgPr = firstChildNS(bg, 'bgPr');
    if (bgPr) {
      const blipFill = firstChildNS(bgPr, 'blipFill');
      if (blipFill) {
        const res = await resolveFillElement(blipFill, partDir, relMap, theme.colors);
        if (res) return res;
      }
      const gradFill = firstChildNS(bgPr, 'gradFill');
      if (gradFill) {
        const res = await resolveFillElement(gradFill, partDir, relMap, theme.colors);
        if (res) return res;
      }
      const solidFill = firstChildNS(bgPr, 'solidFill');
      if (solidFill) {
        const res = await resolveFillElement(solidFill, partDir, relMap, theme.colors);
        if (res) return res;
      }
    }

    const bgRef = firstChildNS(bg, 'bgRef');
    if (bgRef) {
      const idx = parseInt(bgRef.getAttribute('idx') || '0', 10);
      const refClr = resolveColorElement(bgRef, theme.colors);
      if (idx >= 1001) {
        const fillStyle = theme.bgFillStyles[idx - 1001];
        const res = await resolveFillElement(fillStyle, theme.themeDir, theme.themeRels, theme.colors, refClr?.hex);
        if (res) return res;
      } else if (idx >= 1 && idx <= theme.fillStyles.length) {
        const fillStyle = theme.fillStyles[idx - 1];
        const res = await resolveFillElement(fillStyle, theme.themeDir, theme.themeRels, theme.colors, refClr?.hex);
        if (res) return res;
      }
      if (refClr) return { color: hexToRgba(refClr.hex, refClr.alpha) };
    }
    return undefined;
  };

  // 1. Presentation slide order & dimensions
  let orderedSlidePaths: string[] = [];
  let slideWEmu = DEFAULT_SLIDE_W_EMU;
  let slideHEmu = DEFAULT_SLIDE_H_EMU;

  const presDoc = await readXml('ppt/presentation.xml');
  const presRels = await readRels('ppt/presentation.xml');

  if (presDoc) {
    const sldSz = presDoc.getElementsByTagNameNS('*', 'sldSz')[0];
    if (sldSz) {
      const cx = parseFloat(sldSz.getAttribute('cx') || '0');
      const cy = parseFloat(sldSz.getAttribute('cy') || '0');
      if (cx > 0 && cy > 0) {
        slideWEmu = cx;
        slideHEmu = cy;
      }
    }

    const sldIds = Array.from(presDoc.getElementsByTagNameNS('*', 'sldId'));
    for (const sldId of sldIds) {
      const rid = getAttrRel(sldId, 'id');
      if (!rid) continue;
      const rel = presRels.get(rid);
      if (!rel) continue;
      const resolved = resolveZipTargetPath('ppt', rel.target);
      if (findZip(resolved)) {
        orderedSlidePaths.push(resolved);
      }
    }
  }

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

  const aspectRatio = slideWEmu / slideHEmu;
  const slideWidthPt = slideWEmu / EMU_PER_PT;
  const slideHeightPt = slideHEmu / EMU_PER_PT;

  // Cache layouts & masters
  interface LayoutCache {
    doc: Document | null;
    dir: string;
    rels: Map<string, { type: string; target: string }>;
    phMap: Map<string, PlaceholderInfo>;
    bg?: ParsedBackground;
    showMasterSp: boolean;
    masterPath?: string;
  }
  interface MasterCache {
    doc: Document | null;
    dir: string;
    rels: Map<string, { type: string; target: string }>;
    theme: ParsedThemeData;
    phMap: Map<string, PlaceholderInfo>;
    bg?: ParsedBackground;
    txDefaults: { title?: TextDefaults; body?: TextDefaults; other?: TextDefaults };
  }

  const masterCache = new Map<string, MasterCache>();
  const layoutCache = new Map<string, LayoutCache>();

  const loadMaster = async (masterPath: string): Promise<MasterCache> => {
    const key = masterPath.toLowerCase();
    if (masterCache.has(key)) return masterCache.get(key)!;
    const doc = await readXml(masterPath);
    const dir = getDirName(masterPath);
    const rels = await readRels(masterPath);

    let theme = defaultTheme;
    for (const rel of rels.values()) {
      if (rel.type.toLowerCase().includes('/theme')) {
        const themePath = resolveZipTargetPath(dir, rel.target);
        if (findZip(themePath)) {
          theme = await parseTheme(themePath);
          break;
        }
      }
    }

    const txStyles = doc ? firstChildNS(doc.documentElement, 'txStyles') : null;
    const titleLvl = firstChildNS(firstChildNS(txStyles, 'titleStyle'), 'lvl1pPr');
    const bodyLvl = firstChildNS(firstChildNS(txStyles, 'bodyStyle'), 'lvl1pPr');
    const otherLvl = firstChildNS(firstChildNS(txStyles, 'otherStyle'), 'lvl1pPr');

    const txDefaults = {
      title: parseTextDefaultsFromLevel(titleLvl, theme.colors, theme.fonts),
      body: parseTextDefaultsFromLevel(bodyLvl, theme.colors, theme.fonts),
      other: parseTextDefaultsFromLevel(otherLvl, theme.colors, theme.fonts),
    };

    const phMap = doc ? parsePlaceholderMap(doc, theme.colors, theme.fonts, txDefaults) : new Map();
    const bg = await extractBackground(doc, dir, rels, theme);

    const entry: MasterCache = { doc, dir, rels, theme, phMap, bg, txDefaults };
    masterCache.set(key, entry);
    return entry;
  };

  const loadLayout = async (layoutPath: string): Promise<LayoutCache> => {
    const key = layoutPath.toLowerCase();
    if (layoutCache.has(key)) return layoutCache.get(key)!;
    const doc = await readXml(layoutPath);
    const dir = getDirName(layoutPath);
    const rels = await readRels(layoutPath);

    let masterPath: string | undefined;
    for (const rel of rels.values()) {
      if (rel.type.toLowerCase().includes('/slidemaster')) {
        masterPath = resolveZipTargetPath(dir, rel.target);
        break;
      }
    }
    const master = masterPath ? await loadMaster(masterPath) : undefined;
    const theme = master?.theme || defaultTheme;
    const phMap = doc
      ? parsePlaceholderMap(doc, theme.colors, theme.fonts, master?.txDefaults)
      : new Map();
    const bg = await extractBackground(doc, dir, rels, theme);
    const showAttr = doc?.documentElement?.getAttribute('showMasterSp');
    const showMasterSp = showAttr !== '0' && showAttr !== 'false';

    const entry: LayoutCache = { doc, dir, rels, phMap, bg, showMasterSp, masterPath };
    layoutCache.set(key, entry);
    return entry;
  };

  const extractElementsFromSpTree = async (
    spTree: Element | null | undefined,
    opts: {
      partDir: string;
      relMap: Map<string, { type: string; target: string }>;
      theme: ParsedThemeData;
      themeColors: Record<string, string>;
      themeFonts: ThemeFonts;
      layoutPhMap?: Map<string, PlaceholderInfo>;
      masterPhMap?: Map<string, PlaceholderInfo>;
      masterTxDefaults?: { title?: TextDefaults; body?: TextDefaults; other?: TextDefaults };
      skipPlaceholders: boolean;
      zStart: number;
      slideNumber: number;
      idPrefix: string;
      groupStack?: GroupTransform[];
    }
  ): Promise<SlideElement[]> => {
    if (!spTree) return [];
    const results: SlideElement[] = [];
    const groupStack = opts.groupStack || [];
    let z = opts.zStart;

    for (const child of Array.from(spTree.childNodes)) {
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const el = child as Element;
      const local = el.localName;

      // Grouped shapes
      if (local === 'grpSp') {
        const grpSpPr = firstChildNS(el, 'grpSpPr');
        const xfrm = firstChildNS(grpSpPr, 'xfrm');
        const outer = parseTransform(xfrm, true);
        const chOff = firstChildNS(xfrm, 'chOff');
        const chExt = firstChildNS(xfrm, 'chExt');
        if (outer && chOff && chExt) {
          const g: GroupTransform = {
            x: outer.x,
            y: outer.y,
            w: outer.w,
            h: outer.h,
            chX: parseFloat(chOff.getAttribute('x') || '0'),
            chY: parseFloat(chOff.getAttribute('y') || '0'),
            chW: parseFloat(chExt.getAttribute('cx') || String(outer.w)),
            chH: parseFloat(chExt.getAttribute('cy') || String(outer.h)),
          };
          const nested = await extractElementsFromSpTree(el, {
            ...opts,
            zStart: z,
            groupStack: [...groupStack, g],
          });
          results.push(...nested);
          z += nested.length + 1;
        }
        continue;
      }

      // Picture
      if (local === 'pic') {
        const nvPicPr = firstChildNS(el, 'nvPicPr');
        const nvPr = firstChildNS(nvPicPr, 'nvPr');
        const ph = firstChildNS(nvPr, 'ph');
        if (opts.skipPlaceholders && ph) continue;

        const spPr = firstChildNS(el, 'spPr');
        const phInfo = ph
          ? lookupPlaceholder(
              ph.getAttribute('type') || '',
              ph.getAttribute('idx') || '',
              opts.layoutPhMap,
              opts.masterPhMap
            )
          : undefined;
        const rawRect = parseTransform(spPr) || phInfo?.rect;
        if (!rawRect || rawRect.w <= 0 || rawRect.h <= 0) continue;

        const blipFill = firstChildNS(el, 'blipFill');
        const blip = firstChildNS(blipFill, 'blip');
        const rid = getAttrRel(blip, 'embed');
        if (!rid || !opts.relMap.has(rid)) continue;
        const rel = opts.relMap.get(rid)!;
        if (!rel.type.toLowerCase().includes('/image')) continue;
        const target = resolveZipTargetPath(opts.partDir, rel.target);
        const src = await loadImageAsDataUrl(target);
        if (!src) continue;

        const rect = mapRectThroughGroups(rawRect, groupStack);
        const srcRect = firstChildNS(blipFill, 'srcRect');
        const crop = srcRect
          ? {
              l: clamp(parseFloat(srcRect.getAttribute('l') || '0') / 100000, 0, 0.49),
              t: clamp(parseFloat(srcRect.getAttribute('t') || '0') / 100000, 0, 0.49),
              r: clamp(parseFloat(srcRect.getAttribute('r') || '0') / 100000, 0, 0.49),
              b: clamp(parseFloat(srcRect.getAttribute('b') || '0') / 100000, 0, 0.49),
            }
          : undefined;
        const alphaMod = firstChildNS(blip, 'alphaModFix');
        const opacity = alphaMod
          ? clamp(parseFloat(alphaMod.getAttribute('amt') || '100000') / 100000, 0, 1)
          : undefined;

        const geom = firstChildNS(spPr, 'prstGeom')?.getAttribute('prst') || phInfo?.geom || undefined;
        const ln = firstChildNS(spPr, 'ln');
        const lnFill = firstChildNS(ln, 'noFill') ? undefined : resolveColorElement(firstChildNS(ln, 'solidFill'), opts.themeColors);
        const strokeWidthPt = ln?.getAttribute('w') ? parseFloat(ln.getAttribute('w')!) / EMU_PER_PT : undefined;

        const imgEl: SlideImageElement = {
          id: `${opts.idPrefix}_img_${z}`,
          kind: 'image',
          x: (rect.x / slideWEmu) * 100,
          y: (rect.y / slideHEmu) * 100,
          w: (rect.w / slideWEmu) * 100,
          h: (rect.h / slideHEmu) * 100,
          rotation: rect.rot,
          flipH: rect.flipH,
          flipV: rect.flipV,
          src,
          geom,
          crop: crop && (crop.l > 0 || crop.t > 0 || crop.r > 0 || crop.b > 0) ? crop : undefined,
          opacity,
          strokeColor: lnFill ? hexToRgba(lnFill.hex, lnFill.alpha) : undefined,
          strokeWidthPt,
          zIndex: z++,
        };
        results.push(imgEl);
        continue;
      }

      // Connector / straight line
      if (local === 'cxnSp') {
        if (opts.skipPlaceholders) {
          const ph = el.getElementsByTagNameNS('*', 'ph')[0];
          if (ph) continue;
        }
        const spPr = firstChildNS(el, 'spPr');
        const rawRect = parseTransform(spPr);
        if (!rawRect) continue;
        const rect = mapRectThroughGroups(rawRect, groupStack);
        const ln = firstChildNS(spPr, 'ln');
        if (firstChildNS(ln, 'noFill')) continue;
        const clr = resolveColorElement(firstChildNS(ln, 'solidFill'), opts.themeColors);
        const strokeWidthPt = ln?.getAttribute('w')
          ? Math.max(0.75, parseFloat(ln.getAttribute('w')!) / EMU_PER_PT)
          : 1.5;
        const headEnd = firstChildNS(ln, 'headEnd')?.getAttribute('type');
        const tailEnd = firstChildNS(ln, 'tailEnd')?.getAttribute('type');

        const lineEl: SlideLineElement = {
          id: `${opts.idPrefix}_ln_${z}`,
          kind: 'line',
          x: (rect.x / slideWEmu) * 100,
          y: (rect.y / slideHEmu) * 100,
          w: (rect.w / slideWEmu) * 100,
          h: (rect.h / slideHEmu) * 100,
          flipH: rect.flipH,
          flipV: rect.flipV,
          rotation: rect.rot,
          strokeColor: clr ? hexToRgba(clr.hex, clr.alpha) : '#475569',
          strokeWidthPt,
          strokeDash: parseDash(ln),
          headArrow: Boolean(headEnd && headEnd !== 'none'),
          tailArrow: Boolean(tailEnd && tailEnd !== 'none'),
          zIndex: z++,
        };
        results.push(lineEl);
        continue;
      }

      // Shape / TextBox
      if (local === 'sp') {
        const nvSpPr = firstChildNS(el, 'nvSpPr');
        const nvPr = firstChildNS(nvSpPr, 'nvPr');
        const ph = firstChildNS(nvPr, 'ph');
        if (opts.skipPlaceholders && ph) continue;

        const phType = ph?.getAttribute('type') || '';
        const phIdx = ph?.getAttribute('idx') || '';
        const phInfo = ph
          ? lookupPlaceholder(phType, phIdx, opts.layoutPhMap, opts.masterPhMap)
          : undefined;

        const spPr = firstChildNS(el, 'spPr');
        const rawRect = parseTransform(spPr) || phInfo?.rect;
        if (!rawRect || rawRect.w <= 0 || rawRect.h <= 0) continue;

        const rect = mapRectThroughGroups(rawRect, groupStack);
        const geom = firstChildNS(spPr, 'prstGeom')?.getAttribute('prst') || phInfo?.geom || 'rect';
        const customPath = parseCustGeomPath(spPr);

        // Fill (shape spPr: solid/grad/blip, fallback to p:style/a:fillRef + theme fillStyleLst)
        const spStyle = firstChildNS(el, 'style');
        let fillColor: string | undefined;
        let fillGradient: string | undefined;
        let fillImageUrl: string | undefined;
        let fillOpacity: number | undefined;
        const hasNoFill = Boolean(firstChildNS(spPr, 'noFill'));

        if (!hasNoFill) {
          const solidFill = firstChildNS(spPr, 'solidFill');
          const gradFill = firstChildNS(spPr, 'gradFill');
          const blipFill = firstChildNS(spPr, 'blipFill');
          if (solidFill) {
            const c = resolveColorElement(solidFill, opts.themeColors);
            if (c) {
              fillColor = c.hex;
              fillOpacity = c.alpha < 0.999 ? c.alpha : undefined;
            }
          } else if (gradFill) {
            fillGradient = extractGradientCss(gradFill, opts.themeColors);
          } else if (blipFill) {
            const res = await resolveFillElement(blipFill, opts.partDir, opts.relMap, opts.themeColors);
            if (res?.imageUrl) fillImageUrl = res.imageUrl;
          } else if (spStyle) {
            const fillRef = firstChildNS(spStyle, 'fillRef');
            const fillIdx = parseInt(fillRef?.getAttribute('idx') || '0', 10);
            if (fillRef && fillIdx > 0) {
              const refClr = resolveColorElement(fillRef, opts.themeColors);
              const themeFill =
                fillIdx >= 1001
                  ? opts.theme.bgFillStyles[fillIdx - 1001]
                  : opts.theme.fillStyles[fillIdx - 1];
              if (themeFill) {
                const resolved = await resolveFillElement(
                  themeFill,
                  opts.theme.themeDir,
                  opts.theme.themeRels,
                  opts.themeColors,
                  refClr?.hex
                );
                if (resolved?.gradient) fillGradient = resolved.gradient;
                else if (resolved?.imageUrl) fillImageUrl = resolved.imageUrl;
                else if (resolved?.color) fillColor = resolved.color;
              }
              if (!fillColor && !fillGradient && !fillImageUrl && refClr) {
                fillColor = refClr.hex;
                fillOpacity = refClr.alpha < 0.999 ? refClr.alpha : undefined;
              }
            }
          }
        }

        // Stroke
        const ln = firstChildNS(spPr, 'ln');
        let strokeColor: string | undefined;
        let strokeWidthPt: number | undefined;
        let strokeDash: 'solid' | 'dash' | 'dot' | undefined;
        if (ln && !firstChildNS(ln, 'noFill')) {
          const lc = resolveColorElement(firstChildNS(ln, 'solidFill'), opts.themeColors);
          if (lc) {
            strokeColor = hexToRgba(lc.hex, lc.alpha);
            strokeWidthPt = ln.getAttribute('w')
              ? Math.max(0.5, parseFloat(ln.getAttribute('w')!) / EMU_PER_PT)
              : 1;
            strokeDash = parseDash(ln);
          }
        }

        // Default text color from style/fontRef if present
        const fontRef = firstChildNS(spStyle, 'fontRef');
        const fontRefClr = resolveColorElement(fontRef, opts.themeColors);
        const styleDefColor = fontRefClr ? hexToRgba(fontRefClr.hex, fontRefClr.alpha) : undefined;

        // Text
        const txBody = firstChildNS(el, 'txBody');
        const bodyPr = firstChildNS(txBody, 'bodyPr');
        const vAlign = parseVAlign(bodyPr?.getAttribute('anchor')) || phInfo?.vAlign || (phType === 'title' || phType === 'ctrTitle' ? 'middle' : 'top');

        const toPt = (attr: string | null | undefined, fallback: number) =>
          attr && !Number.isNaN(parseFloat(attr)) ? parseFloat(attr) / EMU_PER_PT : fallback;
        const paddingPx: [number, number, number, number] = [
          toPt(bodyPr?.getAttribute('tIns'), 3.6),
          toPt(bodyPr?.getAttribute('rIns'), 7.2),
          toPt(bodyPr?.getAttribute('bIns'), 3.6),
          toPt(bodyPr?.getAttribute('lIns'), 7.2),
        ];

        const baseDefaults: TextDefaults = {
          fontSizePt:
            phInfo?.defaults?.fontSizePt ??
            (phType === 'title' || phType === 'ctrTitle'
              ? opts.masterTxDefaults?.title?.fontSizePt || 34
              : phType === 'subTitle'
              ? 20
              : opts.masterTxDefaults?.body?.fontSizePt || 18),
          color: phInfo?.defaults?.color,
          bold: phInfo?.defaults?.bold ?? (phType === 'title' || phType === 'ctrTitle' ? true : undefined),
          fontFamily: phInfo?.defaults?.fontFamily || opts.themeFonts.minor,
          align: phInfo?.defaults?.align,
        };

        const paragraphs = parseParagraphsRich(
          txBody,
          opts.themeColors,
          opts.themeFonts,
          baseDefaults,
          styleDefColor,
          opts.slideNumber
        );

        const boxShadow = extractEffectShadowCss(spPr, opts.themeColors);

        // Skip empty invisible boxes (no fill, no stroke, no text)
        if (!fillColor && !fillGradient && !fillImageUrl && !strokeColor && paragraphs.length === 0) {
          continue;
        }

        const shapeEl: SlideShapeElement = {
          id: `${opts.idPrefix}_sp_${z}`,
          kind: 'shape',
          x: (rect.x / slideWEmu) * 100,
          y: (rect.y / slideHEmu) * 100,
          w: (rect.w / slideWEmu) * 100,
          h: (rect.h / slideHEmu) * 100,
          rotation: rect.rot,
          flipH: rect.flipH,
          flipV: rect.flipV,
          geom,
          customPath,
          fillColor:
            fillColor && fillOpacity !== undefined
              ? hexToRgba(fillColor, fillOpacity)
              : fillColor,
          fillGradient,
          fillImageUrl,
          fillOpacity: undefined,
          strokeColor,
          strokeWidthPt,
          strokeDash,
          boxShadow,
          vAlign,
          paddingPx,
          paragraphs: paragraphs.length > 0 ? paragraphs : undefined,
          zIndex: z++,
        };
        results.push(shapeEl);
        continue;
      }

      // GraphicFrame (Tables)
      if (local === 'graphicFrame') {
        const tbl = el.getElementsByTagNameNS('*', 'tbl')[0];
        if (!tbl) continue;
        const rawRect = parseTransform(el);
        if (!rawRect || rawRect.w <= 0 || rawRect.h <= 0) continue;
        const rect = mapRectThroughGroups(rawRect, groupStack);

        const tblGrid = firstChildNS(tbl, 'tblGrid');
        const gridCols = childrenNS(tblGrid, 'gridCol');
        const rawColWidths = gridCols.map((c) => Math.max(1, parseFloat(c.getAttribute('w') || '1')));
        const totalColW = rawColWidths.reduce((a, b) => a + b, 0) || 1;
        const colWidths = rawColWidths.map((w) => (w / totalColW) * 100);

        const tblPr = firstChildNS(tbl, 'tblPr');
        const tblStyleId = (firstChildNS(tblPr, 'tableStyleId')?.textContent || '').trim().toLowerCase();
        const tblStyle = tblStyleId ? tableStylesMap.get(tblStyleId) : undefined;
        const flagOn = (attr: string) => tblPr?.getAttribute(attr) === '1' || tblPr?.getAttribute(attr) === 'true';
        const useFirstRow = flagOn('firstRow');
        const useLastRow = flagOn('lastRow');
        const useFirstCol = flagOn('firstCol');
        const useLastCol = flagOn('lastCol');
        const useBandRow = flagOn('bandRow');
        const useBandCol = flagOn('bandCol');

        const trNodes = childrenNS(tbl, 'tr');
        const rawRowHeights = trNodes.map((tr) => Math.max(1, parseFloat(tr.getAttribute('h') || '1')));
        const totalRowH = rawRowHeights.reduce((a, b) => a + b, 0) || 1;
        const totalRows = trNodes.length;
        const totalCols = gridCols.length;

        const rows = trNodes.map((tr, rIdx) => {
          const tcNodes = childrenNS(tr, 'tc');
          const cells: SlideTableCell[] = [];
          let colCursor = 0;
          for (const tc of tcNodes) {
            const gridSpan = parseInt(tc.getAttribute('gridSpan') || '1', 10);
            const rowSpan = parseInt(tc.getAttribute('rowSpan') || '1', 10);
            const cIdx = colCursor;
            colCursor += Math.max(1, gridSpan);
            if (tc.getAttribute('hMerge') === '1' || tc.getAttribute('vMerge') === '1') {
              continue;
            }

            // Resolve inherited tableStyle part colors in PowerPoint precedence order
            const styleFillLayers: Array<ParsedTablePartStyle | undefined> = [tblStyle?.wholeTbl];
            if (useBandRow && (!useFirstRow || rIdx > 0) && (!useLastRow || rIdx < totalRows - 1)) {
              const bandIdx = useFirstRow ? rIdx - 1 : rIdx;
              styleFillLayers.push(bandIdx % 2 === 0 ? tblStyle?.band1H : tblStyle?.band2H);
            }
            if (useBandCol && (!useFirstCol || cIdx > 0) && (!useLastCol || cIdx < totalCols - 1)) {
              const bandIdx = useFirstCol ? cIdx - 1 : cIdx;
              styleFillLayers.push(bandIdx % 2 === 0 ? tblStyle?.band1V : tblStyle?.band2V);
            }
            if (useFirstCol && cIdx === 0) styleFillLayers.push(tblStyle?.firstCol);
            if (useLastCol && cIdx === totalCols - 1) styleFillLayers.push(tblStyle?.lastCol);
            if (useFirstRow && rIdx === 0) styleFillLayers.push(tblStyle?.firstRow);
            if (useLastRow && rIdx === totalRows - 1) styleFillLayers.push(tblStyle?.lastRow);

            let inheritedFill: string | undefined;
            let inheritedBorder: string | undefined;
            let inheritedText: string | undefined;
            let inheritedBold: boolean | undefined;
            for (const layer of styleFillLayers) {
              if (!layer) continue;
              if (layer.fillColor) inheritedFill = layer.fillColor;
              if (layer.borderColor) inheritedBorder = layer.borderColor;
              if (layer.textColor) inheritedText = layer.textColor;
              if (layer.bold !== undefined) inheritedBold = layer.bold;
            }

            const tcPr = firstChildNS(tc, 'tcPr');
            const explicitNoFill = Boolean(firstChildNS(tcPr, 'noFill'));
            const fillClr = explicitNoFill
              ? undefined
              : resolveColorElement(firstChildNS(tcPr, 'solidFill'), opts.themeColors);
            const lnL = firstChildNS(tcPr, 'lnL') || firstChildNS(tcPr, 'lnB') || firstChildNS(tcPr, 'lnT');
            const borderClr = resolveColorElement(firstChildNS(lnL, 'solidFill'), opts.themeColors);
            const txBody = firstChildNS(tc, 'txBody');
            const effectiveFill = explicitNoFill
              ? undefined
              : fillClr
              ? hexToRgba(fillClr.hex, fillClr.alpha)
              : inheritedFill;
            const defaultCellTextColor =
              inheritedText || (effectiveFill && isDarkHexColor(effectiveFill) ? '#f8fafc' : undefined);
            const paragraphs = parseParagraphsRich(
              txBody,
              opts.themeColors,
              opts.themeFonts,
              { fontSizePt: 14, color: defaultCellTextColor },
              undefined,
              opts.slideNumber
            );
            cells.push({
              paragraphs,
              fillColor: effectiveFill,
              borderColor: borderClr ? hexToRgba(borderClr.hex, borderClr.alpha) : inheritedBorder,
              textColor: defaultCellTextColor,
              colSpan: gridSpan > 1 ? gridSpan : undefined,
              rowSpan: rowSpan > 1 ? rowSpan : undefined,
              vAlign: parseVAlign(tcPr?.getAttribute('anchor')) || 'middle',
              bold: (useFirstRow && rIdx === 0) || inheritedBold ? true : undefined,
            });
          }
          return {
            heightPct: (rawRowHeights[rIdx] / totalRowH) * 100,
            cells,
          };
        });

        const tableEl: SlideTableElement = {
          id: `${opts.idPrefix}_tbl_${z}`,
          kind: 'table',
          x: (rect.x / slideWEmu) * 100,
          y: (rect.y / slideHEmu) * 100,
          w: (rect.w / slideWEmu) * 100,
          h: (rect.h / slideHEmu) * 100,
          colWidths,
          rows,
          zIndex: z++,
        };
        results.push(tableEl);
      }
    }

    return results;
  };

  const slides: Slide[] = [];

  for (let idx = 0; idx < orderedSlidePaths.length; idx++) {
    const slidePath = orderedSlidePaths[idx];
    const doc = await readXml(slidePath);
    if (!doc) continue;

    const slideDir = getDirName(slidePath);
    const relMap = await readRels(slidePath);

    // Resolve layout → master → theme chain
    let layout: LayoutCache | undefined;
    let master: MasterCache | undefined;
    for (const rel of relMap.values()) {
      if (rel.type.toLowerCase().includes('/slidelayout')) {
        const layoutPath = resolveZipTargetPath(slideDir, rel.target);
        if (findZip(layoutPath)) {
          layout = await loadLayout(layoutPath);
          if (layout.masterPath) {
            master = await loadMaster(layout.masterPath);
          }
        }
        break;
      }
    }
    const theme = master?.theme || defaultTheme;

    // Background inheritance: slide → layout → master
    const slideBg = await extractBackground(doc, slideDir, relMap, theme);
    const effectiveBg = slideBg || layout?.bg || master?.bg;

    // Decorative background elements from master/layout (skip placeholder boxes)
    const showMasterOnSlide = doc.documentElement?.getAttribute('showMasterSp');
    const includeMasterShapes =
      showMasterOnSlide !== '0' && showMasterOnSlide !== 'false' && layout?.showMasterSp !== false;

    const allElements: SlideElement[] = [];

    if (includeMasterShapes && master?.doc) {
      const masterTree = firstChildNS(firstChildNS(master.doc.documentElement, 'cSld'), 'spTree');
      const mEls = await extractElementsFromSpTree(masterTree, {
        partDir: master.dir,
        relMap: master.rels,
        theme,
        themeColors: theme.colors,
        themeFonts: theme.fonts,
        skipPlaceholders: true,
        zStart: 1,
        slideNumber: idx + 1,
        idPrefix: `s${idx}_m`,
      });
      allElements.push(...mEls);
    }

    if (layout?.doc && showMasterOnSlide !== '0' && showMasterOnSlide !== 'false') {
      const layoutTree = firstChildNS(firstChildNS(layout.doc.documentElement, 'cSld'), 'spTree');
      const lEls = await extractElementsFromSpTree(layoutTree, {
        partDir: layout.dir,
        relMap: layout.rels,
        theme,
        themeColors: theme.colors,
        themeFonts: theme.fonts,
        skipPlaceholders: true,
        zStart: 100,
        slideNumber: idx + 1,
        idPrefix: `s${idx}_l`,
      });
      allElements.push(...lEls);
    }

    // Actual slide shapes, images, tables, connectors
    const slideTree = firstChildNS(firstChildNS(doc.documentElement, 'cSld'), 'spTree');
    const sEls = await extractElementsFromSpTree(slideTree, {
      partDir: slideDir,
      relMap,
      theme,
      themeColors: theme.colors,
      themeFonts: theme.fonts,
      layoutPhMap: layout?.phMap,
      masterPhMap: master?.phMap,
      masterTxDefaults: master?.txDefaults,
      skipPlaceholders: false,
      zStart: 200,
      slideNumber: idx + 1,
      idPrefix: `s${idx}`,
    });
    allElements.push(...sEls);

    // Also extract plain summary fields for Whiteboard Send / Quiz / Outline mode
    let slideTitle = '';
    let slideSubtitle = '';
    const bullets: string[] = [];
    const shapes = Array.from(doc.getElementsByTagNameNS('*', 'sp'));
    for (const sp of shapes) {
      let inTbl = false;
      let p = sp.parentElement;
      while (p) {
        if (p.localName === 'tbl') {
          inTbl = true;
          break;
        }
        p = p.parentElement;
      }
      if (inTbl) continue;
      const ph = sp.getElementsByTagNameNS('*', 'ph')[0];
      const phType = ph?.getAttribute('type') || '';
      const paras = extractPlainParagraphs(sp);
      if (paras.length === 0) continue;
      if ((phType === 'title' || phType === 'ctrTitle') && !slideTitle) {
        slideTitle = paras.join(' ');
      } else if (phType === 'subTitle' && !slideSubtitle) {
        slideSubtitle = paras.join(' ');
      } else {
        bullets.push(...paras);
      }
    }

    const tablesPlain: string[][][] = [];
    for (const el of sEls) {
      if (el.kind === 'table') {
        tablesPlain.push(
          el.rows.map((r) => r.cells.map((c) => paragraphsToPlainStrings(c.paragraphs).join(' ')))
        );
      }
    }

    const cleanBullets = bullets.filter((line) => line !== slideTitle && line !== slideSubtitle);
    if (!slideTitle && cleanBullets.length > 0) slideTitle = cleanBullets.shift() || `Slide ${idx + 1}`;
    if (!slideTitle) slideTitle = `Slide ${idx + 1}`;

    const imageUrls = sEls
      .filter((e): e is SlideImageElement => e.kind === 'image')
      .map((e) => e.src);

    // Speaker notes
    let notes = '';
    for (const rel of relMap.values()) {
      if (rel.type.toLowerCase().includes('/notesslide')) {
        const notesPath = resolveZipTargetPath(slideDir, rel.target);
        const notesDoc = await readXml(notesPath);
        if (notesDoc) {
          const noteParas = extractPlainParagraphs(notesDoc).filter(
            (line) => !/^\d+$/.test(line.trim())
          );
          if (noteParas.length > 0) notes = noteParas.join('\n');
        }
        break;
      }
    }

    // Slide transition (slide → fallback layout)
    const parseSlideTransition = (xmlDoc: Document | null | undefined): SlideTransition | undefined => {
      if (!xmlDoc) return undefined;
      const root = xmlDoc.documentElement;
      // Search direct child <p:transition> or inside <mc:AlternateContent><mc:Choice>/<mc:Fallback>
      let transEl = firstChildNS(root, 'transition');
      if (!transEl) {
        const alt = firstChildNS(root, 'AlternateContent');
        const choice = firstChildNS(alt, 'Choice');
        const fallback = firstChildNS(alt, 'Fallback');
        transEl = firstChildNS(choice, 'transition') || firstChildNS(fallback, 'transition');
      }
      if (!transEl) return undefined;

      const spd = (transEl.getAttribute('spd') || 'med').toLowerCase();
      let durationMs = spd === 'slow' ? 1000 : spd === 'fast' ? 350 : 650;
      const durAttr =
        transEl.getAttribute('p14:dur') ||
        transEl.getAttributeNS('http://schemas.microsoft.com/office/powerpoint/2010/main', 'dur') ||
        transEl.getAttribute('dur');
      if (durAttr && !Number.isNaN(parseInt(durAttr, 10))) {
        durationMs = clamp(parseInt(durAttr, 10), 150, 4000);
      }

      const advClickAttr = transEl.getAttribute('advClick');
      const advanceOnClick = advClickAttr !== '0' && advClickAttr !== 'false';
      const advTmAttr = transEl.getAttribute('advTm');
      const advanceAfterMs =
        advTmAttr && !Number.isNaN(parseInt(advTmAttr, 10)) && parseInt(advTmAttr, 10) >= 0
          ? parseInt(advTmAttr, 10)
          : undefined;

      const effectNode = Array.from(transEl.childNodes).find(
        (n) => n.nodeType === Node.ELEMENT_NODE && (n as Element).localName !== 'sndAc' && (n as Element).localName !== 'extLst'
      ) as Element | undefined;

      if (!effectNode) {
        return { type: 'fade', durationMs, advanceAfterMs, advanceOnClick };
      }

      const tag = effectNode.localName.toLowerCase();
      const rawDir = (effectNode.getAttribute('dir') || effectNode.getAttribute('orient') || '').toLowerCase();
      let dir: SlideTransition['dir'];
      if (rawDir === 'l' || rawDir === 'r' || rawDir === 'u' || rawDir === 'd') dir = rawDir;
      else if (rawDir === 'horz') dir = 'horz';
      else if (rawDir === 'vert') dir = 'vert';
      else if (rawDir === 'in' || rawDir === 'out') dir = rawDir;
      else if (rawDir === 'lu' || rawDir === 'ld') dir = 'l';
      else if (rawDir === 'ru' || rawDir === 'rd') dir = 'r';

      const map: Record<string, SlideTransitionType> = {
        fade: 'fade',
        push: 'push',
        wipe: 'wipe',
        split: 'split',
        reveal: 'reveal',
        morph: 'zoom',
        cut: 'cut',
        cover: 'cover',
        pull: 'uncover',
        zoom: 'zoom',
        dissolve: 'dissolve',
        blinds: 'blinds',
        checker: 'checker',
        circle: 'circle',
        diamond: 'diamond',
        plus: 'plus',
        random: 'random',
        strips: 'wipe',
        comb: 'blinds',
        wedge: 'circle',
        wheel: 'circle',
        newsflash: 'zoom',
        randombar: 'blinds',
      };

      const type: SlideTransitionType = map[tag] || 'fade';
      return { type, dir, durationMs, advanceAfterMs, advanceOnClick };
    };

    const transition = parseSlideTransition(doc) || parseSlideTransition(layout?.doc);

    slides.push({
      id: `slide_${idx + 1}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: slideTitle,
      subtitle: slideSubtitle || undefined,
      bullets: cleanBullets,
      tables: tablesPlain.length > 0 ? tablesPlain : undefined,
      imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
      backgroundColor: effectiveBg?.color || '#ffffff',
      backgroundGradient: effectiveBg?.gradient,
      backgroundImage: effectiveBg?.imageUrl,
      elements: allElements.length > 0 ? allElements : undefined,
      slideWidthPt,
      slideHeightPt,
      notes: notes || undefined,
      transition,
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
    fileName: file.name,
    fileSize: file.size,
    layoutVersion: 2,
  };
}
