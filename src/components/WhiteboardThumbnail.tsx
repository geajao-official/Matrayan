import React, { useEffect, useRef } from 'react';
import { WhiteboardPage, Stroke, BackgroundType } from '../types';

interface WhiteboardThumbnailProps {
  page: WhiteboardPage;
  className?: string;
}

const REF_WIDTH = 1280;
const REF_HEIGHT = 720;

export const WhiteboardThumbnail: React.FC<WhiteboardThumbnailProps> = ({
  page,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    // 1. Draw scaled background
    drawThumbBackground(ctx, width, height, page.background);
    if (page.customBackground) {
      const bgImg = new Image();
      bgImg.onload = () => {
        ctx.drawImage(bgImg, 0, 0, width, height);
        ctx.save();
        ctx.scale(Math.min(width / REF_WIDTH, height / REF_HEIGHT), Math.min(width / REF_WIDTH, height / REF_HEIGHT));
        page.strokes.forEach((stroke) => drawThumbStroke(ctx, stroke));
        ctx.restore();
      };
      bgImg.src = page.customBackground;
    }

    // Compute bounds so drawings fit neatly even on larger screens
    let maxX = REF_WIDTH;
    let maxY = REF_HEIGHT;
    page.strokes.forEach((s) => {
      s.points.forEach((p) => {
        if (p.x + 40 > maxX) maxX = p.x + 40;
        if (p.y + 40 > maxY) maxY = p.y + 40;
      });
    });
    page.stickyNotes.forEach((n) => {
      if (n.x + n.width + 20 > maxX) maxX = n.x + n.width + 20;
      if (n.y + n.height + 20 > maxY) maxY = n.y + n.height + 20;
    });

    const scale = Math.min(width / maxX, height / maxY);

    ctx.save();
    ctx.scale(scale, scale);

    // 2. Draw strokes
    page.strokes.forEach((stroke) => {
      drawThumbStroke(ctx, stroke);
    });

    // 3. Draw miniature sticky notes
    page.stickyNotes.forEach((note) => {
      const noteBg =
        note.color === 'yellow'
          ? '#fef3c7'
          : note.color === 'blue'
          ? '#e0f2fe'
          : note.color === 'pink'
          ? '#ffe4e6'
          : '#d1fae5';
      const noteBorder =
        note.color === 'yellow'
          ? '#f59e0b'
          : note.color === 'blue'
          ? '#0ea5e9'
          : note.color === 'pink'
          ? '#f43f5e'
          : '#10b981';

      ctx.fillStyle = noteBg;
      ctx.strokeStyle = noteBorder;
      ctx.lineWidth = 4;
      ctx.fillRect(note.x, note.y, note.width, note.height);
      ctx.strokeRect(note.x, note.y, note.width, note.height);

      // Represent text lines cleanly inside sticky note preview
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      const lines = Math.min(4, Math.max(1, note.text.split('\n').length));
      for (let i = 0; i < lines; i++) {
        ctx.fillRect(
          note.x + 16,
          note.y + 24 + i * 24,
          Math.max(40, note.width - 40 - (i % 2) * 30),
          10
        );
      }
    });

    ctx.restore();
  }, [page]);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={180}
      className={`w-full h-full object-cover block ${className}`}
    />
  );
};

function drawThumbBackground(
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
    grad.addColorStop(0, 'rgba(0, 106, 78, 0.45)');
    grad.addColorStop(1, 'rgba(0, 40, 26, 0.85)');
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
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(24, height);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(147, 197, 253, 0.6)';
    for (let y = 16; y < height; y += 12) {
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
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.35)';
    ctx.lineWidth = 0.75;
    for (let x = 0; x < width; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 16) {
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
  ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
  for (let x = 8; x < width; x += 14) {
    for (let y = 8; y < height; y += 14) {
      ctx.beginPath();
      ctx.arc(x, y, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawThumbStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  if (stroke.points.length === 0) return;

  ctx.save();
  if (stroke.tool === 'highlighter') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = Math.max(4, stroke.size * 2.5);
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = stroke.opacity;
    ctx.lineWidth = Math.max(2, stroke.size);
  }

  ctx.strokeStyle = stroke.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.shape && stroke.points.length >= 2) {
    const p1 = stroke.points[0];
    const p2 = stroke.points[1];
    switch (stroke.shape) {
      case 'line':
      case 'arrow':
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        break;
      case 'rectangle':
        ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
        break;
      case 'circle': {
        const rx = Math.abs(p2.x - p1.x) / 2;
        const ry = Math.abs(p2.y - p1.y) / 2;
        const cx = Math.min(p1.x, p2.x) + rx;
        const cy = Math.min(p1.y, p2.y) + ry;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'triangle':
        ctx.beginPath();
        ctx.moveTo((p1.x + p2.x) / 2, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p1.x, p2.y);
        ctx.closePath();
        ctx.stroke();
        break;
      case 'coordinate': {
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        ctx.beginPath();
        ctx.moveTo(p1.x, midY);
        ctx.lineTo(p2.x, midY);
        ctx.moveTo(midX, p1.y);
        ctx.lineTo(midX, p2.y);
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
    return;
  }

  if (stroke.points.length === 1) {
    const p = stroke.points[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2, stroke.size / 2), 0, Math.PI * 2);
    ctx.fillStyle = stroke.color;
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.stroke();
  }
  ctx.restore();
}
