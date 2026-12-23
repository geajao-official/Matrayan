export interface GeneratedBoardBg {
  dataUrl: string;
  isDark: boolean;
  label: string;
}

export type OfflineBgStyleId =
  | 'aurora-slate'
  | 'blueprint'
  | 'isometric'
  | 'coordinate'
  | 'music-staff'
  | 'warm-parchment'
  | 'geometric-mesh'
  | 'galaxy-dark';

export const OFFLINE_BG_STYLES: { id: OfflineBgStyleId; label: string; isDark: boolean }[] = [
  { id: 'aurora-slate', label: 'Aurora Dark', isDark: true },
  { id: 'blueprint', label: 'Blueprint', isDark: true },
  { id: 'galaxy-dark', label: 'Deep Space', isDark: true },
  { id: 'isometric', label: 'Isometric', isDark: false },
  { id: 'coordinate', label: 'Graph Axes', isDark: false },
  { id: 'music-staff', label: 'Music Staff', isDark: false },
  { id: 'warm-parchment', label: 'Parchment', isDark: false },
  { id: 'geometric-mesh', label: 'Soft Mesh', isDark: false },
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededRand(seed: number): () => number {
  let s = seed || 1234567;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates a crisp offline classroom background image locally on an HTML canvas
 * based on a chosen preset style or natural-language keyword prompt.
 */
export function generateOfflineBoardBackground(
  styleOrPrompt: OfflineBgStyleId | string,
  customPrompt?: string
): GeneratedBoardBg {
  const width = 1280;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const promptText = (customPrompt || '').toLowerCase().trim();
  let style: OfflineBgStyleId = 'aurora-slate';

  const presetIds = new Set(OFFLINE_BG_STYLES.map((s) => s.id));
  if (presetIds.has(styleOrPrompt as OfflineBgStyleId)) {
    style = styleOrPrompt as OfflineBgStyleId;
  }

  // Keyword detection when user enters a prompt in Offline AI box
  if (promptText) {
    if (/blue|blueprint|tech|circuit|cyber|future/.test(promptText)) style = 'blueprint';
    else if (/space|star|galaxy|night|cosmos|dark/.test(promptText)) style = 'galaxy-dark';
    else if (/music|staff|note|song|piano/.test(promptText)) style = 'music-staff';
    else if (/graph|axis|axes|math|plot|coord/.test(promptText)) style = 'coordinate';
    else if (/iso|3d|cube|angle|geometry/.test(promptText)) style = 'isometric';
    else if (/paper|warm|book|cream|vintage|parchment/.test(promptText)) style = 'warm-parchment';
    else if (/mesh|light|pastel|clean|modern|soft/.test(promptText)) style = 'geometric-mesh';
    else if (/aurora|chalk|board|green|slate/.test(promptText)) style = 'aurora-slate';
  }

  const rand = seededRand(hashString(`${style}:${promptText || 'default'}:${Date.now() % 1000}`));
  let isDark = false;

  if (style === 'aurora-slate') {
    isDark = true;
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#07111e');
    bg.addColorStop(0.5, '#0b1e29');
    bg.addColorStop(1, '#08181f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 4; i++) {
      const gx = rand() * width;
      const gy = rand() * height;
      const r = 240 + rand() * 320;
      const g = ctx.createRadialGradient(gx, gy, 10, gx, gy, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(16, 185, 129, 0.16)' : 'rgba(56, 189, 248, 0.14)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }

    // subtle slate dust
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 1600; i++) {
      ctx.fillRect(rand() * width, rand() * height, 1.5, 1.5);
    }
  } else if (style === 'blueprint') {
    isDark = true;
    ctx.fillStyle = '#0a2540';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1.4;
    for (let x = 0; x <= width; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += 120) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (style === 'galaxy-dark') {
    isDark = true;
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#05060f');
    g.addColorStop(0.55, '#0f1024');
    g.addColorStop(1, '#091522');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 3; i++) {
      const gx = rand() * width;
      const gy = rand() * height;
      const neb = ctx.createRadialGradient(gx, gy, 15, gx, gy, 360);
      neb.addColorStop(0, i === 0 ? 'rgba(99,102,241,0.18)' : i === 1 ? 'rgba(14,165,233,0.14)' : 'rgba(168,85,247,0.12)');
      neb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, width, height);
    }

    for (let i = 0; i < 240; i++) {
      const s = 0.6 + rand() * 1.9;
      ctx.fillStyle = `rgba(255,255,255,${0.25 + rand() * 0.7})`;
      ctx.beginPath();
      ctx.arc(rand() * width, rand() * height, s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'isometric') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
    ctx.lineWidth = 1;
    const step = 42;
    for (let x = -height; x < width + height; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height * 0.577, height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, height);
      ctx.lineTo(x + height * 0.577, 0);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += step * 0.866) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (style === 'coordinate') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let x = 0; x <= width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.moveTo(width / 2, 0);
    ctx.lineTo(width / 2, height);
    ctx.stroke();
  } else if (style === 'music-staff') {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
    ctx.lineWidth = 1.2;
    for (let base = 76; base < height - 50; base += 116) {
      for (let line = 0; line < 5; line++) {
        const y = base + line * 12;
        ctx.beginPath();
        ctx.moveTo(56, y);
        ctx.lineTo(width - 56, y);
        ctx.stroke();
      }
    }
  } else if (style === 'warm-parchment') {
    const g = ctx.createRadialGradient(width / 2, height / 2, 120, width / 2, height / 2, 860);
    g.addColorStop(0, '#fdfaf3');
    g.addColorStop(1, '#efe4ce');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(120, 90, 50, 0.04)';
    for (let i = 0; i < 1800; i++) {
      ctx.fillRect(rand() * width, rand() * height, 2, 2);
    }
  } else {
    // geometric-mesh
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#f8fafc');
    g.addColorStop(0.5, '#eef2ff');
    g.addColorStop(1, '#f0f9ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.08)';
    ctx.lineWidth = 1.2;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 24; i++) {
      pts.push([rand() * width, rand() * height]);
    }
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < 320) {
          ctx.beginPath();
          ctx.moveTo(pts[i][0], pts[i][1]);
          ctx.lineTo(pts[j][0], pts[j][1]);
          ctx.stroke();
        }
      }
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.86),
    isDark,
    label: OFFLINE_BG_STYLES.find((s) => s.id === style)?.label || 'Generated',
  };
}

/** Resize a user-selected local image file so it fits comfortably in localStorage. */
export function loadLocalBackgroundImage(file: File): Promise<{ dataUrl: string; isDark: boolean }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxW = 1440;
        const maxH = 900;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, w, h);

        // Estimate average brightness to pick white or black default ink
        const sample = ctx.getImageData(0, 0, Math.min(w, 64), Math.min(h, 64)).data;
        let lum = 0;
        const pxCount = sample.length / 4;
        for (let i = 0; i < sample.length; i += 4) {
          lum += 0.299 * sample[i] + 0.587 * sample[i + 1] + 0.114 * sample[i + 2];
        }
        const avgLum = pxCount > 0 ? lum / pxCount : 255;

        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.82),
          isDark: avgLum < 128,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
