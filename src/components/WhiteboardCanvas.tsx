import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Stroke,
  Point,
  ToolType,
  ShapeType,
  BackgroundType,
  StickyNote,
  WhiteboardPage,
} from '../types';
import { X, GripHorizontal } from 'lucide-react';

interface WhiteboardCanvasProps {
  page: WhiteboardPage;
  onUpdatePage: (updated: WhiteboardPage) => void;
  currentTool: ToolType;
  currentColor: string;
  currentSize: number;
  currentShape: ShapeType;
  palmRejection: boolean;
  autoLine?: boolean;
  autoShape?: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onPushHistory: (page: WhiteboardPage) => void;
  isActiveCanvas?: boolean;
}

function isDarkBoard(bg: BackgroundType): boolean {
  return bg === 'blackboard' || bg === 'green-chalkboard';
}

function rdpSimplify(pts: Point[], epsilon: number): Point[] {
  if (pts.length <= 2) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  let maxDist = 0;
  let index = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = distToSegment(pts[i].x, pts[i].y, first.x, first.y, last.x, last.y);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(pts.slice(0, index + 1), epsilon);
    const right = rdpSimplify(pts.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

/**
 * Recognizes near-straight underlines/strokes for Auto-Line without disturbing handwriting.
 */
function detectAutoLine(pts: Point[]): { p1: Point; p2: Point } | null {
  if (pts.length < 4) return null;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const chord = Math.hypot(last.x - first.x, last.y - first.y);
  if (chord < 68) return null;

  let pathLen = 0;
  let maxDev = 0;
  for (let i = 1; i < pts.length; i++) {
    pathLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const d = distToSegment(pts[i].x, pts[i].y, first.x, first.y, last.x, last.y);
    if (d > maxDev) maxDev = d;
  }

  // Reject loopy handwriting or zig-zags
  if (pathLen > chord * 1.13) return null;
  if (maxDev > Math.max(10, chord * 0.085)) return null;

  const dx = last.x - first.x;
  const dy = last.y - first.y;
  // Snap near-horizontal underlines dead-flat
  if (Math.abs(dy) <= Math.max(14, Math.abs(dx) * 0.11)) {
    const avgY = (first.y + last.y) / 2;
    return { p1: { x: first.x, y: avgY }, p2: { x: last.x, y: avgY } };
  }
  // Snap near-vertical divider lines dead-vertical
  if (Math.abs(dx) <= Math.max(14, Math.abs(dy) * 0.11)) {
    const avgX = (first.x + last.x) / 2;
    return { p1: { x: avgX, y: first.y }, p2: { x: avgX, y: last.y } };
  }
  return { p1: first, p2: last };
}

function getPolygonVertices(shape: ShapeType, p1: Point, p2: Point): Point[] | null {
  const minX = Math.min(p1.x, p2.x);
  const maxX = Math.max(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const maxY = Math.max(p1.y, p2.y);
  const w = maxX - minX;
  const h = maxY - minY;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  switch (shape) {
    case 'rectangle':
      return [
        { x: minX, y: minY },
        { x: maxX, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ];
    case 'square': {
      const side = Math.max(w, h);
      const sx = p2.x >= p1.x ? p1.x : p1.x - side;
      const sy = p2.y >= p1.y ? p1.y : p1.y - side;
      return [
        { x: sx, y: sy },
        { x: sx + side, y: sy },
        { x: sx + side, y: sy + side },
        { x: sx, y: sy + side },
      ];
    }
    case 'triangle':
      return [
        { x: cx, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ];
    case 'diamond':
      return [
        { x: cx, y: minY },
        { x: maxX, y: cy },
        { x: cx, y: maxY },
        { x: minX, y: cy },
      ];
    case 'parallelogram': {
      const shift = w * 0.22;
      return [
        { x: minX + shift, y: minY },
        { x: maxX, y: minY },
        { x: maxX - shift, y: maxY },
        { x: minX, y: maxY },
      ];
    }
    case 'trapezoid': {
      const inset = w * 0.18;
      return [
        { x: minX + inset, y: minY },
        { x: maxX - inset, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ];
    }
    case 'pentagon':
    case 'hexagon': {
      const n = shape === 'pentagon' ? 5 : 6;
      const rx = w / 2;
      const ry = h / 2;
      const verts: Point[] = [];
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
        verts.push({ x: cx + Math.cos(ang) * rx, y: cy + Math.sin(ang) * ry });
      }
      return verts;
    }
    case 'star': {
      const rx = w / 2;
      const ry = h / 2;
      const verts: Point[] = [];
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const scale = i % 2 === 0 ? 1 : 0.42;
        verts.push({
          x: cx + Math.cos(ang) * rx * scale,
          y: cy + Math.sin(ang) * ry * scale,
        });
      }
      return verts;
    }
    default:
      return null;
  }
}

function getHeartPoints(p1: Point, p2: Point, steps = 40): Point[] {
  const minX = Math.min(p1.x, p2.x);
  const maxX = Math.max(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const maxY = Math.max(p1.y, p2.y);
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const cx = (minX + maxX) / 2;
  const cy = minY + h * 0.44;
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    pts.push({
      x: cx + (hx / 32) * w,
      y: cy + (hy / 29) * h,
    });
  }
  return pts;
}

/**
 * Counts radial distance oscillations (peaks/valleys) around the centroid — detects stars offline.
 */
function countRadialPeaks(pts: Point[], cx: number, cy: number): { peaks: number; valleys: number; stdRatio: number } {
  const step = Math.max(1, Math.floor(pts.length / 48));
  const radii: number[] = [];
  for (let i = 0; i < pts.length; i += step) {
    radii.push(Math.hypot(pts[i].x - cx, pts[i].y - cy));
  }
  if (radii.length < 10) return { peaks: 0, valleys: 0, stdRatio: 0 };
  const mean = radii.reduce((a, b) => a + b, 0) / radii.length;
  const std = Math.sqrt(radii.reduce((a, r) => a + (r - mean) ** 2, 0) / radii.length);
  const stdRatio = mean > 0 ? std / mean : 0;

  // Circular smoothing
  const sm = radii.map((_, i) => {
    const prev = radii[(i - 1 + radii.length) % radii.length];
    const curr = radii[i];
    const next = radii[(i + 1) % radii.length];
    return (prev + curr * 2 + next) / 4;
  });

  let peaks = 0;
  let valleys = 0;
  const amp = mean * 0.12;
  for (let i = 0; i < sm.length; i++) {
    const prev = sm[(i - 1 + sm.length) % sm.length];
    const curr = sm[i];
    const next = sm[(i + 1) % sm.length];
    if (curr > prev && curr > next && curr > mean + amp) peaks++;
    if (curr < prev && curr < next && curr < mean - amp) valleys++;
  }
  return { peaks, valleys, stdRatio };
}

/**
 * Resamples and merges consecutive near-duplicate simplified corners.
 */
function extractCleanCorners(pts: Point[], diag: number): Point[] {
  let simplified = rdpSimplify(pts, Math.max(9, diag * 0.068));
  if (
    simplified.length > 2 &&
    Math.hypot(
      simplified[0].x - simplified[simplified.length - 1].x,
      simplified[0].y - simplified[simplified.length - 1].y
    ) < Math.max(22, diag * 0.16)
  ) {
    simplified = simplified.slice(0, -1);
  }
  // Drop very obtuse nearly-collinear points (> 156 deg)
  const filtered: Point[] = [];
  const n = simplified.length;
  if (n <= 3) return simplified;
  for (let i = 0; i < n; i++) {
    const pPrev = simplified[(i - 1 + n) % n];
    const pCurr = simplified[i];
    const pNext = simplified[(i + 1) % n];
    const v1x = pPrev.x - pCurr.x;
    const v1y = pPrev.y - pCurr.y;
    const v2x = pNext.x - pCurr.x;
    const v2y = pNext.y - pCurr.y;
    const m1 = Math.hypot(v1x, v1y);
    const m2 = Math.hypot(v2x, v2y);
    if (m1 < 1 || m2 < 1) continue;
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
    const angleDeg = (Math.acos(cos) * 180) / Math.PI;
    if (angleDeg < 156) {
      filtered.push(pCurr);
    }
  }
  return filtered.length >= 3 ? filtered : simplified;
}

/**
 * Comprehensive offline Auto-Shape recognizer:
 * line, arrow, doubleArrow, circle, ellipse, square, rectangle, diamond,
 * parallelogram, trapezoid, triangle, pentagon, hexagon, star, heart.
 */
function detectAutoShape(pts: Point[]): { shape: ShapeType; p1: Point; p2: Point } | null {
  if (pts.length < 5) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let pathLen = 0;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      pathLen += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    }
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const diag = Math.hypot(width, height);
  if (diag < 28) return null;

  const first = pts[0];
  const last = pts[pts.length - 1];
  const endGap = Math.hypot(last.x - first.x, last.y - first.y);
  const isClosed = endGap <= Math.max(40, diag * 0.36) && pathLen >= diag * 1.38;

  if (!isClosed) {
    const line = detectAutoLine(pts);
    if (line) return { shape: 'line', p1: line.p1, p2: line.p2 };

    const chord = Math.hypot(last.x - first.x, last.y - first.y);
    let maxDev = 0;
    for (let i = 1; i < pts.length; i++) {
      maxDev = Math.max(maxDev, distToSegment(pts[i].x, pts[i].y, first.x, first.y, last.x, last.y));
    }
    if (chord > 32 && maxDev <= Math.max(16, chord * 0.14) && pathLen <= chord * 1.25) {
      return { shape: 'line', p1: first, p2: last };
    }

    // Arrow / double-arrow heuristic
    if (pts.length > 10 && pathLen > 48) {
      const startBarbLen = Math.hypot(pts[Math.floor(pts.length * 0.18)].x - first.x, pts[Math.floor(pts.length * 0.18)].y - first.y);
      const shaftStartIdx = Math.floor(pts.length * 0.2);
      const shaftEndIdx = Math.floor(pts.length * 0.72);
      const tip = pts[shaftEndIdx];
      const shaftLen = Math.hypot(tip.x - first.x, tip.y - first.y);
      const endBarbDist = Math.hypot(last.x - tip.x, last.y - tip.y);

      if (shaftLen > 36 && endBarbDist > 10 && endBarbDist < shaftLen * 0.5) {
        let shaftMaxDev = 0;
        for (let i = 1; i < shaftEndIdx; i++) {
          shaftMaxDev = Math.max(
            shaftMaxDev,
            distToSegment(pts[i].x, pts[i].y, first.x, first.y, tip.x, tip.y)
          );
        }
        if (shaftMaxDev < shaftLen * 0.15) {
          // Check if user doubled back near start too
          const startHook = pts[shaftStartIdx];
          if (startBarbLen > 8 && Math.hypot(startHook.x - first.x, startHook.y - first.y) < shaftLen * 0.4 && shaftMaxDev > 6) {
            return { shape: 'doubleArrow', p1: startHook, p2: tip };
          }
          return { shape: 'arrow', p1: first, p2: tip };
        }
      }
    }
    return null;
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = Math.max(1, width / 2);
  const ry = Math.max(1, height / 2);
  const aspect = width / Math.max(1, height);

  const p1 = { x: minX, y: minY };
  const p2 = { x: maxX, y: maxY };

  // Measure fit to ellipse
  let radialErrSum = 0;
  for (const p of pts) {
    const norm = Math.hypot((p.x - cx) / rx, (p.y - cy) / ry);
    radialErrSum += Math.abs(norm - 1);
  }
  const avgRadialErr = radialErrSum / pts.length;

  // Star detection (concave multi-pointed radial oscillation)
  const { peaks, valleys, stdRatio } = countRadialPeaks(pts, cx, cy);
  if (peaks >= 4 && peaks <= 7 && valleys >= 3 && stdRatio >= 0.2) {
    return { shape: 'star', p1, p2 };
  }

  // Heart detection: upper center dip + single bottom point + strong left/right symmetry
  const topBandPts = pts.filter((p) => p.y < minY + height * 0.35 && Math.abs(p.x - cx) < width * 0.18);
  const topCenterDip = topBandPts.some((p) => p.y > minY + height * 0.11);
  const leftUpper = pts.some((p) => p.x < cx - width * 0.18 && p.y < minY + height * 0.28);
  const rightUpper = pts.some((p) => p.x > cx + width * 0.18 && p.y < minY + height * 0.28);
  const bottomPts = pts.filter((p) => p.y > maxY - height * 0.14);
  const bottomSpread =
    bottomPts.length > 0
      ? Math.max(...bottomPts.map((p) => p.x)) - Math.min(...bottomPts.map((p) => p.x))
      : width;
  if (topCenterDip && leftUpper && rightUpper && bottomSpread < width * 0.28 && avgRadialErr > 0.14 && aspect > 0.65 && aspect < 1.5) {
    return { shape: 'heart', p1, p2 };
  }

  const corners = extractCleanCorners(pts, diag);

  // Triangle (3 distinct corners)
  if (corners.length === 3 && avgRadialErr > 0.12) {
    return { shape: 'triangle', p1, p2 };
  }

  // Quadrilaterals (4 corners): distinguish diamond, parallelogram, trapezoid, square, rectangle
  if (corners.length === 4) {
    // 1. Diamond: corners near edge midpoints (top, right, bottom, left)
    let midHits = 0;
    const midTol = Math.max(16, diag * 0.17);
    for (const c of corners) {
      const nearTop = Math.hypot(c.x - cx, c.y - minY) < midTol;
      const nearBot = Math.hypot(c.x - cx, c.y - maxY) < midTol;
      const nearLeft = Math.hypot(c.x - minX, c.y - cy) < midTol;
      const nearRight = Math.hypot(c.x - maxX, c.y - cy) < midTol;
      if (nearTop || nearBot || nearLeft || nearRight) midHits++;
    }
    if (midHits >= 3 && avgRadialErr > 0.1) {
      return { shape: 'diamond', p1, p2 };
    }

    // Order corners by angle around centroid
    const ordered = [...corners].sort(
      (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)
    );
    const sideAngle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
    const diffDeg = (ang1: number, ang2: number) => {
      let d = Math.abs(((ang1 - ang2) * 180) / Math.PI) % 180;
      if (d > 90) d = 180 - d;
      return d;
    };

    // Sort top pair and bottom pair for trapezoid / parallelogram test
    const byY = [...corners].sort((a, b) => a.y - b.y);
    const topPair = byY.slice(0, 2).sort((a, b) => a.x - b.x);
    const botPair = byY.slice(2, 4).sort((a, b) => a.x - b.x);
    const topW = Math.hypot(topPair[1].x - topPair[0].x, topPair[1].y - topPair[0].y);
    const botW = Math.hypot(botPair[1].x - botPair[0].x, botPair[1].y - botPair[0].y);
    const topFlat = Math.abs(topPair[1].y - topPair[0].y) < height * 0.2;
    const botFlat = Math.abs(botPair[1].y - botPair[0].y) < height * 0.2;

    if (topFlat && botFlat && topW > 0 && botW > 0) {
      const ratio = Math.min(topW, botW) / Math.max(topW, botW);
      if (ratio < 0.78) {
        return { shape: 'trapezoid', p1, p2 };
      }
      const leftSlant = topPair[0].x - botPair[0].x;
      const rightSlant = topPair[1].x - botPair[1].x;
      if (Math.abs(leftSlant) > width * 0.12 && Math.sign(leftSlant) === Math.sign(rightSlant)) {
        return { shape: 'parallelogram', p1, p2 };
      }
    }

    const oppParallel =
      diffDeg(sideAngle(ordered[0], ordered[1]), sideAngle(ordered[3], ordered[2])) < 18 &&
      diffDeg(sideAngle(ordered[1], ordered[2]), sideAngle(ordered[0], ordered[3])) < 18;

    let edgeHits = 0;
    const tol = Math.max(14, Math.min(width, height) * 0.19);
    for (const p of pts) {
      const nearH = Math.abs(p.y - minY) < tol || Math.abs(p.y - maxY) < tol;
      const nearV = Math.abs(p.x - minX) < tol || Math.abs(p.x - maxX) < tol;
      if (nearH || nearV) edgeHits++;
    }
    if ((edgeHits / pts.length > 0.68 || oppParallel) && avgRadialErr > 0.1) {
      if (aspect >= 0.8 && aspect <= 1.25) {
        return { shape: 'square', p1, p2 };
      }
      return { shape: 'rectangle', p1, p2 };
    }
  }

  // Pentagon (5 corners)
  if (corners.length === 5 && avgRadialErr > 0.09) {
    return { shape: 'pentagon', p1, p2 };
  }

  // Hexagon (6 corners)
  if (corners.length === 6 && avgRadialErr > 0.08) {
    return { shape: 'hexagon', p1, p2 };
  }

  // Circle vs Ellipse
  if (avgRadialErr <= 0.22) {
    if (aspect >= 0.78 && aspect <= 1.28) {
      return { shape: 'circle', p1, p2 };
    }
    return { shape: 'ellipse', p1, p2 };
  }

  // Fallback rectangle / square
  if (corners.length >= 4 && corners.length <= 5) {
    return { shape: aspect >= 0.8 && aspect <= 1.25 ? 'square' : 'rectangle', p1, p2 };
  }

  return null;
}

interface LaserPoint {
  x: number;
  y: number;
  time: number;
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function isPointNearStroke(x: number, y: number, stroke: Stroke, radius: number): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;
  const hitRadius = radius + (stroke.tool === 'highlighter' ? stroke.size * 1.25 : stroke.size * 0.5);

  if (stroke.shape && pts.length >= 2) {
    const p1 = pts[0];
    const p2 = pts[1];
    const poly = getPolygonVertices(stroke.shape, p1, p2);
    if (poly) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        if (distToSegment(x, y, a.x, a.y, b.x, b.y) <= hitRadius) return true;
      }
      return false;
    }
    switch (stroke.shape) {
      case 'line':
      case 'arrow':
      case 'doubleArrow':
      case 'numberLine':
        return distToSegment(x, y, p1.x, p1.y, p2.x, p2.y) <= hitRadius;
      case 'roundedRect': {
        const minX = Math.min(p1.x, p2.x);
        const maxX = Math.max(p1.x, p2.x);
        const minY = Math.min(p1.y, p2.y);
        const maxY = Math.max(p1.y, p2.y);
        return (
          distToSegment(x, y, minX, minY, maxX, minY) <= hitRadius ||
          distToSegment(x, y, maxX, minY, maxX, maxY) <= hitRadius ||
          distToSegment(x, y, maxX, maxY, minX, maxY) <= hitRadius ||
          distToSegment(x, y, minX, maxY, minX, minY) <= hitRadius
        );
      }
      case 'circle':
      case 'ellipse': {
        const rx = Math.max(1, Math.abs(p2.x - p1.x) / 2);
        const ry = Math.max(1, Math.abs(p2.y - p1.y) / 2);
        const cx = Math.min(p1.x, p2.x) + rx;
        const cy = Math.min(p1.y, p2.y) + ry;
        const norm = Math.hypot((x - cx) / rx, (y - cy) / ry);
        return Math.abs(norm - 1) <= hitRadius / Math.min(rx, ry) + 0.12;
      }
      case 'heart': {
        const hPts = getHeartPoints(p1, p2, 32);
        for (let i = 1; i < hPts.length; i++) {
          if (distToSegment(x, y, hPts[i - 1].x, hPts[i - 1].y, hPts[i].x, hPts[i].y) <= hitRadius) {
            return true;
          }
        }
        return false;
      }
      case 'coordinate':
      case 'grid': {
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        return (
          distToSegment(x, y, p1.x, midY, p2.x, midY) <= hitRadius ||
          distToSegment(x, y, midX, p1.y, midX, p2.y) <= hitRadius
        );
      }
    }
  }

  if (pts.length === 1) {
    return Math.hypot(pts[0].x - x, pts[0].y - y) <= hitRadius;
  }

  for (let i = 1; i < pts.length; i++) {
    if (distToSegment(x, y, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) <= hitRadius) {
      return true;
    }
  }
  return false;
}

export const WhiteboardCanvas: React.FC<WhiteboardCanvasProps> = ({
  page,
  onUpdatePage,
  currentTool,
  currentColor,
  currentSize,
  currentShape,
  palmRejection,
  autoLine = true,
  autoShape = false,
  onPushHistory,
  isActiveCanvas = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  const latestPageRef = useRef<WhiteboardPage>(page);
  latestPageRef.current = page;

  const isDrawing = useRef(false);
  const hasErasedInGesture = useRef(false);
  const currentStroke = useRef<Stroke | null>(null);
  const laserTrail = useRef<LaserPoint[]>([]);
  const laserAnimRef = useRef<number | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const [textInputPos, setTextInputPos] = useState<{ x: number; y: number } | null>(null);
  const [textInputVal, setTextInputVal] = useState('');

  // Render background, images, and strokes
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const activePage = latestPageRef.current;
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;

    if (width <= 0 || height <= 0) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    // 1. Background (preset or custom local / offline-generated image)
    drawBackground(ctx, width, height, activePage.background);
    if (activePage.customBackground) {
      let bgImg = imageCacheRef.current.get(activePage.customBackground);
      if (!bgImg) {
        bgImg = new Image();
        bgImg.src = activePage.customBackground;
        bgImg.onload = () => renderCanvas();
        imageCacheRef.current.set(activePage.customBackground, bgImg);
      }
      if (bgImg.complete && bgImg.naturalWidth > 0) {
        const scale = Math.max(width / bgImg.naturalWidth, height / bgImg.naturalHeight);
        const dw = bgImg.naturalWidth * scale;
        const dh = bgImg.naturalHeight * scale;
        const dx = (width - dw) / 2;
        const dy = (height - dh) / 2;
        ctx.drawImage(bgImg, dx, dy, dw, dh);
      }
    }

    // 2. Images (cached so strokes don't flicker them)
    activePage.images.forEach((img) => {
      let domImg = imageCacheRef.current.get(img.src);
      if (!domImg) {
        domImg = new Image();
        domImg.src = img.src;
        domImg.onload = () => renderCanvas();
        imageCacheRef.current.set(img.src, domImg);
      }
      if (domImg.complete && domImg.naturalWidth > 0) {
        ctx.drawImage(domImg, img.x, img.y, img.width, img.height);
      }
    });

    // 3. Strokes
    const darkBg =
      activePage.customBackground && typeof activePage.customBackgroundIsDark === 'boolean'
        ? activePage.customBackgroundIsDark
        : isDarkBoard(activePage.background);
    activePage.strokes.forEach((stroke) => {
      drawStroke(ctx, stroke, darkBg);
    });

    ctx.restore();
  }, []);

  // Re-render whenever page content changes
  useEffect(() => {
    renderCanvas();
  }, [page, renderCanvas]);

  // ResizeObserver keeps canvas sharp during window resize, sidebar toggle, and split-view drag
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const overlay = overlayCanvasRef.current;
    if (!container || !canvas || !overlay) return;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        canvas.style.width = `${rect.width}px`;
        canvas.style.height = `${rect.height}px`;
      }

      if (overlay.width !== targetW || overlay.height !== targetH) {
        overlay.width = targetW;
        overlay.height = targetH;
        overlay.style.width = `${rect.width}px`;
        overlay.style.height = `${rect.height}px`;
      }

      renderCanvas();
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    return () => ro.disconnect();
  }, [renderCanvas]);

  // Clean up laser RAF loop on unmount
  useEffect(() => {
    return () => {
      if (laserAnimRef.current !== null) {
        cancelAnimationFrame(laserAnimRef.current);
      }
    };
  }, []);

  const startLaserAnimation = useCallback(() => {
    const overlay = overlayCanvasRef.current;
    if (!overlay) return;
    const ctx = overlay.getContext('2d');
    if (!ctx) return;

    const animate = () => {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, overlay.width, overlay.height);

      const now = performance.now();
      laserTrail.current = laserTrail.current.filter((p) => now - p.time < 600);

      ctx.save();
      ctx.scale(dpr, dpr);

      if (laserTrail.current.length > 1) {
        for (let i = 1; i < laserTrail.current.length; i++) {
          const p1 = laserTrail.current[i - 1];
          const p2 = laserTrail.current[i];
          const age = now - p2.time;
          const alpha = Math.max(0, 1 - age / 600);

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(220, 38, 38, ${alpha})`;
          ctx.lineWidth = Math.max(1, 6 * alpha);
          ctx.lineCap = 'round';
          ctx.shadowColor = '#ef4444';
          ctx.shadowBlur = 10 * alpha;
          ctx.stroke();
        }
      }

      if (laserTrail.current.length > 0) {
        const last = laserTrail.current[laserTrail.current.length - 1];
        ctx.beginPath();
        ctx.arc(last.x, last.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 16;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(last.x, last.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
        ctx.fill();
      }

      ctx.restore();

      if (laserTrail.current.length > 0) {
        laserAnimRef.current = requestAnimationFrame(animate);
      } else {
        laserAnimRef.current = null;
      }
    };

    if (!laserAnimRef.current) {
      laserAnimRef.current = requestAnimationFrame(animate);
    }
  }, []);

  const drawOverlayPreview = () => {
    const overlay = overlayCanvasRef.current;
    if (!overlay || !currentStroke.current) return;
    const ctx = overlay.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, overlay.width, overlay.height);

    ctx.save();
    ctx.scale(dpr, dpr);
    const activeP = latestPageRef.current;
    const isDarkNow =
      activeP.customBackground && typeof activeP.customBackgroundIsDark === 'boolean'
        ? activeP.customBackgroundIsDark
        : isDarkBoard(activeP.background);
    drawStroke(ctx, currentStroke.current, isDarkNow);
    ctx.restore();
  };

  const eraseAtPoint = (x: number, y: number) => {
    const activePage = latestPageRef.current;
    const eraserRadius = 22;
    const remaining = activePage.strokes.filter(
      (stroke) => !isPointNearStroke(x, y, stroke, eraserRadius)
    );

    if (remaining.length !== activePage.strokes.length) {
      if (!hasErasedInGesture.current) {
        onPushHistory(activePage);
        hasErasedInGesture.current = true;
      }
      const nextPage = { ...activePage, strokes: remaining };
      latestPageRef.current = nextPage;
      onUpdatePage(nextPage);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (palmRejection && e.pointerType === 'touch') return;

    const overlay = overlayCanvasRef.current;
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pressure = e.pressure && e.pressure > 0 ? e.pressure : 0.5;

    if (currentTool === 'text') {
      const clampedX = Math.max(12, Math.min(rect.width - 240, x));
      const clampedY = Math.max(12, Math.min(rect.height - 110, y));
      setTextInputPos({ x: clampedX, y: clampedY });
      setTextInputVal('');
      return;
    }

    if (currentTool === 'sticky') {
      const activePage = latestPageRef.current;
      const newSticky: StickyNote = {
        id: `sticky_${Date.now()}`,
        x: Math.max(16, Math.min(Math.max(16, rect.width - 210), x - 95)),
        y: Math.max(16, Math.min(Math.max(16, rect.height - 170), y - 75)),
        width: 190,
        height: 150,
        text: '',
        color: 'yellow',
      };
      onPushHistory(activePage);
      onUpdatePage({
        ...activePage,
        stickyNotes: [...activePage.stickyNotes, newSticky],
      });
      return;
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }

    if (currentTool === 'laser') {
      isDrawing.current = true;
      laserTrail.current.push({ x, y, time: performance.now() });
      startLaserAnimation();
      return;
    }

    if (currentTool === 'eraser') {
      isDrawing.current = true;
      hasErasedInGesture.current = false;
      eraseAtPoint(x, y);
      return;
    }

    isDrawing.current = true;
    const isHighlighter = currentTool === 'highlighter';
    currentStroke.current = {
      id: `stroke_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      tool: currentTool,
      color: currentColor,
      size: currentSize,
      opacity: isHighlighter ? 0.35 : 1,
      points: [{ x, y, pressure }],
      shape: currentTool === 'shape' ? currentShape : undefined,
    };

    drawOverlayPreview();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    if (palmRejection && e.pointerType === 'touch') return;

    const overlay = overlayCanvasRef.current;
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pressure = e.pressure && e.pressure > 0 ? e.pressure : 0.5;

    if (currentTool === 'laser') {
      laserTrail.current.push({ x, y, time: performance.now() });
      startLaserAnimation();
      return;
    }

    if (currentTool === 'eraser') {
      eraseAtPoint(x, y);
      return;
    }

    if (currentStroke.current) {
      if (currentTool === 'shape') {
        if (currentStroke.current.points.length === 1) {
          currentStroke.current.points.push({ x, y, pressure });
        } else {
          currentStroke.current.points[1] = { x, y, pressure };
        }
      } else {
        currentStroke.current.points.push({ x, y, pressure });
      }
      drawOverlayPreview();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    hasErasedInGesture.current = false;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (currentStroke.current && currentStroke.current.points.length > 0) {
      let stroke = currentStroke.current;
      currentStroke.current = null;

      // Smart freehand recognition for pen & highlighter (never modifies explicit shape tool)
      if (!stroke.shape && (stroke.tool === 'pen' || stroke.tool === 'highlighter')) {
        if (autoShape) {
          const detected = detectAutoShape(stroke.points);
          if (detected) {
            stroke = {
              ...stroke,
              shape: detected.shape,
              points: [detected.p1, detected.p2],
            };
          }
        } else if (autoLine) {
          const line = detectAutoLine(stroke.points);
          if (line) {
            stroke = {
              ...stroke,
              shape: 'line',
              points: [line.p1, line.p2],
            };
          }
        }
      }

      const activePage = latestPageRef.current;
      onPushHistory(activePage);
      onUpdatePage({
        ...activePage,
        strokes: [...activePage.strokes, stroke],
      });
    }

    const overlay = overlayCanvasRef.current;
    if (overlay && currentTool !== 'laser') {
      const ctx = overlay.getContext('2d');
      if (ctx) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, overlay.width, overlay.height);
      }
    }
  };

  const handleStickyChange = (id: string, newText: string) => {
    const activePage = latestPageRef.current;
    onUpdatePage({
      ...activePage,
      stickyNotes: activePage.stickyNotes.map((s) =>
        s.id === id ? { ...s, text: newText } : s
      ),
    });
  };

  const handleStickyDelete = (id: string) => {
    const activePage = latestPageRef.current;
    onPushHistory(activePage);
    onUpdatePage({
      ...activePage,
      stickyNotes: activePage.stickyNotes.filter((s) => s.id !== id),
    });
  };

  const handleStickyColorChange = (id: string, color: StickyNote['color']) => {
    const activePage = latestPageRef.current;
    onUpdatePage({
      ...activePage,
      stickyNotes: activePage.stickyNotes.map((s) =>
        s.id === id ? { ...s, color } : s
      ),
    });
  };

  const submitTextInput = () => {
    if (!textInputPos || !textInputVal.trim()) {
      setTextInputPos(null);
      setTextInputVal('');
      return;
    }

    const activePage = latestPageRef.current;
    const newSticky: StickyNote = {
      id: `text_${Date.now()}`,
      x: textInputPos.x,
      y: textInputPos.y,
      width: Math.min(340, Math.max(170, textInputVal.length * 9 + 32)),
      height: 100,
      text: textInputVal.trim(),
      color: 'blue',
    };

    onPushHistory(activePage);
    onUpdatePage({
      ...activePage,
      stickyNotes: [...activePage.stickyNotes, newSticky],
    });

    setTextInputPos(null);
    setTextInputVal('');
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none bg-neutral-100"
    >
      {/* Background & Main Drawing Canvas */}
      <canvas
        ref={canvasRef}
        data-whiteboard-canvas={isActiveCanvas ? 'main' : undefined}
        className="absolute inset-0 z-10 touch-canvas"
      />

      {/* Interactive Overlay Canvas */}
      <canvas
        ref={overlayCanvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`absolute inset-0 z-20 touch-canvas ${
          currentTool === 'eraser'
            ? 'cursor-cell'
            : currentTool === 'text'
            ? 'cursor-text'
            : 'cursor-crosshair'
        }`}
      />

      {/* Sticky Notes Layer */}
      {page.stickyNotes.map((s) => {
        const bgColors: Record<StickyNote['color'], string> = {
          yellow: 'bg-[#fef9c3] text-neutral-900 border-[#fde047]',
          blue: 'bg-[#f0f9ff] text-neutral-900 border-[#bae6fd]',
          pink: 'bg-[#fff1f2] text-neutral-900 border-[#fecdd3]',
          green: 'bg-[#f0fdf4] text-neutral-900 border-[#bbf7d0]',
        };

        return (
          <div
            key={s.id}
            style={{
              position: 'absolute',
              left: `${s.x}px`,
              top: `${s.y}px`,
              width: `${s.width}px`,
            }}
            className={`z-25 rounded-lg border p-2.5 shadow-sm ${bgColors[s.color]}`}
          >
            <div className="flex items-center justify-between border-b border-black/10 pb-1.5 mb-1.5">
              <div
                className="cursor-move flex items-center gap-1 text-xs opacity-60 hover:opacity-100 touch-none"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  const startX = e.clientX;
                  const startY = e.clientY;
                  const origX = s.x;
                  const origY = s.y;
                  let pushedHistory = false;

                  const handleMove = (ev: PointerEvent) => {
                    const dx = ev.clientX - startX;
                    const dy = ev.clientY - startY;
                    if (!pushedHistory && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
                      onPushHistory(latestPageRef.current);
                      pushedHistory = true;
                    }
                    const containerRect = containerRef.current?.getBoundingClientRect();
                    const maxX = containerRect ? Math.max(0, containerRect.width - s.width) : 2000;
                    const maxY = containerRect ? Math.max(0, containerRect.height - 60) : 2000;
                    const active = latestPageRef.current;
                    onUpdatePage({
                      ...active,
                      stickyNotes: active.stickyNotes.map((note) =>
                        note.id === s.id
                          ? {
                              ...note,
                              x: Math.max(0, Math.min(maxX, origX + dx)),
                              y: Math.max(0, Math.min(maxY, origY + dy)),
                            }
                          : note
                      ),
                    });
                  };

                  const handleUp = () => {
                    window.removeEventListener('pointermove', handleMove);
                    window.removeEventListener('pointerup', handleUp);
                    window.removeEventListener('pointercancel', handleUp);
                  };

                  window.addEventListener('pointermove', handleMove);
                  window.addEventListener('pointerup', handleUp);
                  window.addEventListener('pointercancel', handleUp);
                }}
              >
                <GripHorizontal className="w-3.5 h-3.5" />
                <span className="font-medium text-[10px]">Note</span>
              </div>

              <div className="flex items-center gap-1">
                {(['yellow', 'blue', 'pink', 'green'] as const).map((clr) => (
                  <button
                    key={clr}
                    type="button"
                    onClick={() => handleStickyColorChange(s.id, clr)}
                    className={`w-2.5 h-2.5 rounded-full border border-black/20 ${
                      clr === 'yellow'
                        ? 'bg-amber-400'
                        : clr === 'blue'
                        ? 'bg-sky-400'
                        : clr === 'pink'
                        ? 'bg-rose-400'
                        : 'bg-emerald-400'
                    }`}
                    title={`Color: ${clr}`}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => handleStickyDelete(s.id)}
                  className="p-0.5 rounded hover:bg-black/10 text-black/60 hover:text-black ml-1"
                  title="Remove note"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>

            <textarea
              value={s.text}
              onChange={(e) => handleStickyChange(s.id, e.target.value)}
              className="w-full bg-transparent resize-none text-xs leading-relaxed focus:outline-none font-medium select-text"
              rows={4}
              placeholder="Write a note..."
            />
          </div>
        );
      })}

      {/* Text Tool Input */}
      {textInputPos && (
        <div
          style={{
            position: 'absolute',
            left: `${textInputPos.x}px`,
            top: `${textInputPos.y}px`,
          }}
          className="z-30 bg-white border border-neutral-300 rounded-lg p-2 shadow-lg flex flex-col gap-2 w-56"
        >
          <input
            type="text"
            autoFocus
            value={textInputVal}
            onChange={(e) => setTextInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitTextInput();
              if (e.key === 'Escape') {
                setTextInputPos(null);
                setTextInputVal('');
              }
            }}
            placeholder="Type note..."
            className="bg-neutral-50 border border-neutral-200 rounded px-2.5 py-1.5 text-xs text-neutral-900 focus:outline-none focus:border-neutral-900"
          />
          <div className="flex justify-end gap-1">
            <button
              type="button"
              onClick={() => {
                setTextInputPos(null);
                setTextInputVal('');
              }}
              className="px-2.5 py-1 text-xs text-neutral-600 hover:text-neutral-900"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submitTextInput}
              className="px-3 py-1 text-xs bg-neutral-900 text-white rounded-md font-medium hover:bg-neutral-800"
            >
              Add
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bgType: BackgroundType
) {
  if (bgType === 'green-chalkboard') {
    ctx.fillStyle = '#004d38';
    ctx.fillRect(0, 0, width, height);
    const grad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      width * 0.1,
      width / 2,
      height / 2,
      width * 0.7
    );
    grad.addColorStop(0, 'rgba(0, 106, 78, 0.4)');
    grad.addColorStop(1, 'rgba(0, 45, 30, 0.8)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (bgType === 'blackboard') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (bgType === 'plain-white') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (bgType === 'ruled-notebook') {
    ctx.fillStyle = '#fdfbf7';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(80, 0);
    ctx.lineTo(80, height);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(147, 197, 253, 0.6)';
    ctx.lineWidth = 1;
    for (let y = 60; y < height; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    return;
  }

  if (bgType === 'math-grid') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(199, 210, 254, 0.4)';
    ctx.lineWidth = 0.8;
    for (let x = 0; x < width; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(129, 140, 248, 0.5)';
    ctx.lineWidth = 1.2;
    for (let x = 0; x < width; x += 100) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 100) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    return;
  }

  // dot-grid
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
  const step = 28;
  for (let x = step / 2; x < width; x += step) {
    for (let y = step / 2; y < height; y += step) {
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, isDarkBg: boolean = false) {
  if (stroke.points.length === 0) return;

  ctx.save();

  if (stroke.tool === 'highlighter') {
    // Use screen/source-over on dark blackboards so highlighter glows visibly instead of disappearing
    ctx.globalCompositeOperation = isDarkBg ? 'screen' : 'multiply';
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = stroke.color;
    ctx.globalAlpha = isDarkBg ? 0.38 : 0.35;
    ctx.lineWidth = stroke.size * 2.5;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color;
    ctx.globalAlpha = stroke.opacity;
  }

  if (stroke.shape && stroke.points.length >= 2) {
    const p1 = stroke.points[0];
    const p2 = stroke.points[1];
    ctx.lineWidth = stroke.size;

    const drawArrowHead = (from: Point, to: Point) => {
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      const headLen = stroke.size * 3.2 + 8;
      ctx.beginPath();
      ctx.moveTo(to.x, to.y);
      ctx.lineTo(
        to.x - headLen * Math.cos(angle - Math.PI / 6),
        to.y - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        to.x - headLen * Math.cos(angle + Math.PI / 6),
        to.y - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fillStyle = stroke.color;
      ctx.fill();
    };

    const poly = getPolygonVertices(stroke.shape, p1, p2);
    if (poly) {
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i].x, poly[i].y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      return;
    }

    switch (stroke.shape) {
      case 'line':
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        break;

      case 'arrow':
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        drawArrowHead(p1, p2);
        break;

      case 'doubleArrow':
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        drawArrowHead(p1, p2);
        drawArrowHead(p2, p1);
        break;

      case 'roundedRect': {
        const minX = Math.min(p1.x, p2.x);
        const minY = Math.min(p1.y, p2.y);
        const w = Math.abs(p2.x - p1.x);
        const h = Math.abs(p2.y - p1.y);
        const r = Math.min(18, w / 4, h / 4);
        ctx.beginPath();
        ctx.roundRect(minX, minY, w, h, r);
        ctx.stroke();
        break;
      }

      case 'circle': {
        const r = Math.max(Math.abs(p2.x - p1.x), Math.abs(p2.y - p1.y)) / 2;
        const cx = (p1.x + p2.x) / 2;
        const cy = (p1.y + p2.y) / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'ellipse': {
        const rx = Math.abs(p2.x - p1.x) / 2;
        const ry = Math.abs(p2.y - p1.y) / 2;
        const cx = Math.min(p1.x, p2.x) + rx;
        const cy = Math.min(p1.y, p2.y) + ry;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'heart': {
        const hPts = getHeartPoints(p1, p2, 48);
        ctx.beginPath();
        ctx.moveTo(hPts[0].x, hPts[0].y);
        for (let i = 1; i < hPts.length; i++) {
          ctx.lineTo(hPts[i].x, hPts[i].y);
        }
        ctx.closePath();
        ctx.stroke();
        break;
      }

      case 'coordinate': {
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        ctx.beginPath();
        ctx.moveTo(p1.x, midY);
        ctx.lineTo(p2.x, midY);
        ctx.moveTo(midX, p1.y);
        ctx.lineTo(midX, p2.y);
        ctx.stroke();

        ctx.font = '12px monospace';
        ctx.fillStyle = stroke.color;
        ctx.fillText('X', p2.x - 14, midY - 6);
        ctx.fillText('Y', midX + 6, p1.y + 14);
        ctx.fillText('O (0,0)', midX + 6, midY + 16);
        break;
      }

      case 'numberLine': {
        const y = (p1.y + p2.y) / 2;
        ctx.beginPath();
        ctx.moveTo(p1.x, y);
        ctx.lineTo(p2.x, y);
        ctx.stroke();
        drawArrowHead({ x: p1.x, y }, { x: p2.x, y });
        drawArrowHead({ x: p2.x, y }, { x: p1.x, y });
        const len = Math.abs(p2.x - p1.x);
        const ticks = Math.max(4, Math.min(12, Math.floor(len / 44)));
        const startX = Math.min(p1.x, p2.x) + 16;
        const span = Math.max(20, len - 32);
        ctx.font = '10px monospace';
        ctx.fillStyle = stroke.color;
        ctx.textAlign = 'center';
        for (let i = 0; i <= ticks; i++) {
          const tx = startX + (span * i) / ticks;
          ctx.beginPath();
          ctx.moveTo(tx, y - 6);
          ctx.lineTo(tx, y + 6);
          ctx.stroke();
          ctx.fillText(String(i - Math.floor(ticks / 2)), tx, y + 18);
        }
        ctx.textAlign = 'left';
        break;
      }

      case 'grid': {
        const minX = Math.min(p1.x, p2.x);
        const maxX = Math.max(p1.x, p2.x);
        const minY = Math.min(p1.y, p2.y);
        const maxY = Math.max(p1.y, p2.y);
        const step = 30;
        ctx.beginPath();
        for (let x = minX; x <= maxX; x += step) {
          ctx.moveTo(x, minY);
          ctx.lineTo(x, maxY);
        }
        for (let y = minY; y <= maxY; y += step) {
          ctx.moveTo(minX, y);
          ctx.lineTo(maxX, y);
        }
        ctx.stroke();
        ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);
        break;
      }
    }

    ctx.restore();
    return;
  }

  // Single dot
  if (stroke.points.length === 1) {
    const p = stroke.points[0];
    const pressure = p.pressure ?? 0.5;
    const size =
      stroke.tool === 'highlighter' ? stroke.size * 2.5 : stroke.size * (0.4 + pressure * 1.2);
    ctx.beginPath();
    ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2);
    ctx.fillStyle = stroke.color;
    ctx.fill();
    ctx.restore();
    return;
  }

  // Highlighter uses a single path so multiply opacity never double-darkens joints
  if (stroke.tool === 'highlighter') {
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length - 1; i++) {
      const xc = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
      const yc = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
      ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, xc, yc);
    }
    const last = stroke.points[stroke.points.length - 1];
    const prev = stroke.points[stroke.points.length - 2];
    ctx.quadraticCurveTo(prev.x, prev.y, last.x, last.y);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Pressure-sensitive pen: stroke each smoothed segment with its real pressure width
  let prevMid: Point = stroke.points[0];
  for (let i = 1; i < stroke.points.length - 1; i++) {
    const curr = stroke.points[i];
    const next = stroke.points[i + 1];
    const mid: Point = {
      x: (curr.x + next.x) / 2,
      y: (curr.y + next.y) / 2,
    };
    const pressure = curr.pressure ?? 0.5;
    ctx.lineWidth = Math.max(1, stroke.size * (0.5 + pressure * 1.0));
    ctx.beginPath();
    ctx.moveTo(prevMid.x, prevMid.y);
    ctx.quadraticCurveTo(curr.x, curr.y, mid.x, mid.y);
    ctx.stroke();
    prevMid = mid;
  }

  const last = stroke.points[stroke.points.length - 1];
  const prev = stroke.points[stroke.points.length - 2];
  ctx.lineWidth = Math.max(1, stroke.size * (0.5 + (last.pressure ?? 0.5) * 1.0));
  ctx.beginPath();
  ctx.moveTo(prevMid.x, prevMid.y);
  ctx.quadraticCurveTo(prev.x, prev.y, last.x, last.y);
  ctx.stroke();

  ctx.restore();
}
