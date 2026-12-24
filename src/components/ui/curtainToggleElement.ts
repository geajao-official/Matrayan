// Velvet Stage Curtain toggle (<tg-curtain>) custom element.
// Two pleated crimson curtains glide open/shut inside a brushed-brass bezel with swinging gold tassels.

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const W = 360;
const H = 220;
const TR = { x: 30, y: 45, w: 300, h: 130 };

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
}

export function registerCurtainToggle() {
  if (typeof window === 'undefined' || typeof customElements === 'undefined') return;
  if (customElements.get('tg-curtain')) return;

  class CurtainToggleElement extends HTMLElement {
    static observedAttributes = ['checked'];
    private root: ShadowRoot;
    private scale = 1;
    private dpr = 1;
    private _raf = 0;
    private _last = 0;
    private _built = false;
    private _ro: ResizeObserver | null = null;
    private cv: HTMLCanvasElement | null = null;
    private ctx: CanvasRenderingContext2D | null = null;

    private close = 0; // 0 = open, 1 = closed
    private vel = 0;
    private sway = 0;
    private swayVel = 0;
    private motes: Array<{ x: number; y: number; r: number; sp: number; ph: number }> = [];

    constructor() {
      super();
      this.root = this.attachShadow({ mode: 'open' });
      this.motes = Array.from({ length: 18 }, (_, i) => ({
        x: TR.x + ((i * 53) % TR.w),
        y: TR.y + ((i * 37) % TR.h),
        r: 1 + (i % 3) * 0.7,
        sp: 0.5 + (i % 5) * 0.22,
        ph: i * 1.1,
      }));
    }

    connectedCallback() {
      if (!this._built) {
        if (this.getAttribute('data-initial-checked') === '1' && !this.hasAttribute('checked')) {
          this.toggleAttribute('checked', true);
        }
        this.root.innerHTML = `
          <style>
            :host { display: block; position: relative; overflow: hidden; contain: content; background: #1e1314; -webkit-tap-highlight-color: transparent; }
            .stage { position: absolute; left: 50%; top: 50%; width: ${W}px; height: ${H}px; transform: translate(-50%, -50%) scale(var(--s, 1)); transform-origin: 50% 50%; }
            canvas { position: absolute; left: 0; top: 0; display: block; }
            .hit { position: absolute; inset: 0; cursor: pointer; }
          </style>
          <div class="stage"><canvas></canvas><div class="hit" data-hit></div></div>`;
        this.root.addEventListener('click', (e) => {
          if (e.composedPath().some((n) => n instanceof Element && n.hasAttribute('data-hit'))) {
            this.toggle();
          }
        });
        this._built = true;
        this.cv = this.root.querySelector('canvas');
        this.close = this.checked ? 1 : 0;
      }

      if (typeof ResizeObserver !== 'undefined') {
        this._ro = new ResizeObserver(() => this._fit());
        this._ro.observe(this);
      }
      this._fit();
      requestAnimationFrame(() => this._fit());

      const loop = (t: number) => {
        const dt = this._last ? Math.min(t - this._last, 64) : 16;
        this._last = t;
        this.tick(t / 1000, dt / 1000);
        this._raf = requestAnimationFrame(loop);
      };
      this._raf = requestAnimationFrame(loop);
    }

    disconnectedCallback() {
      cancelAnimationFrame(this._raf);
      this._ro?.disconnect();
      this._ro = null;
      this._last = 0;
    }

    private _fit() {
      const r = this.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const fillAttr = parseFloat(this.getAttribute('fill') || '');
      this.scale = Math.min(r.width / W, r.height / H) * (Number.isFinite(fillAttr) ? fillAttr : 1.14);
      this.style.setProperty('--s', String(this.scale));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (this.cv) {
        const k = Math.max(0.05, this.scale * this.dpr);
        this.cv.width = Math.max(1, Math.round(W * k));
        this.cv.height = Math.max(1, Math.round(H * k));
        this.cv.style.width = `${W}px`;
        this.cv.style.height = `${H}px`;
        const ctx = this.cv.getContext('2d');
        if (ctx) {
          ctx.setTransform(k, 0, 0, k, 0, 0);
          this.ctx = ctx;
        }
      }
    }

    get checked(): boolean {
      return this.hasAttribute('checked');
    }

    set checked(v: boolean) {
      this.toggleAttribute('checked', Boolean(v));
    }

    attributeChangedCallback(name: string, oldV: string | null, newV: string | null) {
      if (name === 'checked' && this._built && (oldV === null) !== (newV === null)) {
        this.swayVel += (this.checked ? 1 : -1) * 4.5;
        this.dispatchEvent(new CustomEvent('change', { detail: { checked: this.checked }, bubbles: true }));
      }
    }

    toggle() {
      this.checked = !this.checked;
    }

    private tick(s: number, dt: number) {
      const ctx = this.ctx;
      if (!ctx) return;

      const target = this.checked ? 1 : 0;
      const kSpring = 95;
      const damp = 14;
      const acc = -kSpring * (this.close - target) - damp * this.vel;
      this.vel += acc * dt;
      this.close = clamp(this.close + this.vel * dt, -0.05, 1.06);

      const sAcc = -40 * this.sway - 5.2 * this.swayVel - this.vel * 1.4;
      this.swayVel += sAcc * dt;
      this.sway += this.swayVel * dt;

      const p = clamp(this.close, 0, 1);

      ctx.clearRect(0, 0, W, H);

      // Warm dark backdrop
      const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 220);
      bg.addColorStop(0, p > 0.5 ? '#2b1216' : '#33221a');
      bg.addColorStop(1, '#0f090a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Brushed brass outer bezel
      const bz = ctx.createLinearGradient(0, TR.y - 14, 0, TR.y + TR.h + 14);
      bz.addColorStop(0, '#d8b46c');
      bz.addColorStop(0.28, '#8a6429');
      bz.addColorStop(0.55, '#593e18');
      bz.addColorStop(1, '#b89248');
      pill(ctx, TR.x - 14, TR.y - 14, TR.w + 28, TR.h + 28);
      ctx.fillStyle = bz;
      ctx.fill();

      // Clip inner stage track
      ctx.save();
      pill(ctx, TR.x, TR.y, TR.w, TR.h);
      ctx.clip();

      // Stage interior warm glow
      const stageG = ctx.createRadialGradient(W / 2, TR.y + TR.h * 0.65, 10, W / 2, TR.y + TR.h * 0.5, 190);
      stageG.addColorStop(0, `rgba(255, 214, 128, ${lerp(0.95, 0.16, p)})`);
      stageG.addColorStop(0.5, `rgba(180, 96, 40, ${lerp(0.45, 0.08, p)})`);
      stageG.addColorStop(1, '#120b0d');
      ctx.fillStyle = stageG;
      ctx.fillRect(TR.x, TR.y, TR.w, TR.h);

      // Wooden stage floor plank
      ctx.fillStyle = '#3b2416';
      ctx.fillRect(TR.x, TR.y + TR.h - 22, TR.w, 24);
      ctx.fillStyle = 'rgba(255, 200, 120, 0.25)';
      ctx.fillRect(TR.x, TR.y + TR.h - 22, TR.w, 2);

      // Floating dust motes in spotlight
      for (const m of this.motes) {
        const mx = m.x + Math.sin(s * m.sp + m.ph) * 6;
        const my = m.y + Math.cos(s * m.sp * 0.8 + m.ph) * 5;
        ctx.fillStyle = `rgba(255, 232, 175, ${(0.25 + 0.4 * Math.sin(s * 2 + m.ph)) * (1 - p * 0.7)})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Left & right velvet curtains
      const drawPanel = (side: -1 | 1) => {
        const panelW = lerp(52, TR.w / 2 + 8, p);
        const startX = side === -1 ? TR.x : TR.x + TR.w - panelW;
        const swayOffset = Math.sin(this.sway) * 8 * side;

        const folds = 6;
        const foldW = panelW / folds;
        for (let i = 0; i < folds; i++) {
          const x0 = startX + i * foldW;
          const xMid = x0 + foldW * 0.5;
          const fg = ctx.createLinearGradient(x0, 0, x0 + foldW, 0);
          fg.addColorStop(0, '#4f0c18');
          fg.addColorStop(0.32, '#a3162d');
          fg.addColorStop(0.55, '#d12640');
          fg.addColorStop(0.85, '#6b1020');
          fg.addColorStop(1, '#3b0711');

          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.moveTo(x0, TR.y - 4);
          ctx.lineTo(x0 + foldW + 1, TR.y - 4);
          ctx.quadraticCurveTo(
            xMid + swayOffset * (0.4 + 0.25 * (i % 2)),
            TR.y + TR.h * 0.55,
            x0 + foldW + 1 + swayOffset * 0.5,
            TR.y + TR.h + 4
          );
          ctx.lineTo(x0 + swayOffset * 0.5, TR.y + TR.h + 4);
          ctx.quadraticCurveTo(
            x0 + swayOffset * (0.35 + 0.25 * (i % 2)),
            TR.y + TR.h * 0.55,
            x0,
            TR.y - 4
          );
          ctx.closePath();
          ctx.fill();
        }

        // Gold hem trim on inner edge
        const hemX = side === -1 ? startX + panelW - 4 : startX;
        const hg = ctx.createLinearGradient(hemX, 0, hemX + 4, 0);
        hg.addColorStop(0, '#9e7226');
        hg.addColorStop(0.5, '#f7d97e');
        hg.addColorStop(1, '#8c611b');
        ctx.fillStyle = hg;
        ctx.fillRect(hemX, TR.y, 4.5, TR.h);

        // Gold tie-back tassel that swings gently
        const knotX = side === -1 ? startX + panelW - 16 : startX + 16;
        const knotY = TR.y + TR.h * 0.62;
        const swing = Math.sin(s * 2.1 + side) * 2 + this.sway * 10;
        ctx.strokeStyle = '#f2cc6b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(side === -1 ? TR.x : TR.x + TR.w, knotY - 12);
        ctx.quadraticCurveTo(knotX, knotY + 4, knotX + swing * 0.25, knotY);
        ctx.stroke();

        ctx.fillStyle = '#f7d97e';
        ctx.beginPath();
        ctx.arc(knotX + swing * 0.25, knotY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c9932e';
        ctx.beginPath();
        ctx.moveTo(knotX + swing * 0.25 - 4, knotY + 5);
        ctx.lineTo(knotX + swing * 0.25 + 4, knotY + 5);
        ctx.lineTo(knotX + swing * 0.8 + 6, knotY + 22);
        ctx.lineTo(knotX + swing * 0.8 - 6, knotY + 22);
        ctx.closePath();
        ctx.fill();
      };

      drawPanel(-1);
      drawPanel(1);

      // Top scalloped valance
      const valG = ctx.createLinearGradient(0, TR.y, 0, TR.y + 30);
      valG.addColorStop(0, '#690d1e');
      valG.addColorStop(0.7, '#9e192f');
      valG.addColorStop(1, '#4a0714');
      ctx.fillStyle = valG;
      ctx.beginPath();
      ctx.moveTo(TR.x, TR.y);
      ctx.lineTo(TR.x + TR.w, TR.y);
      ctx.lineTo(TR.x + TR.w, TR.y + 20);
      for (let i = 5; i >= 0; i--) {
        const sx = TR.x + (i * TR.w) / 6;
        ctx.quadraticCurveTo(sx + TR.w / 12, TR.y + 36, sx, TR.y + 18);
      }
      ctx.closePath();
      ctx.fill();

      // Gold valance braid
      ctx.strokeStyle = '#f2cc6b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(TR.x, TR.y + 18);
      for (let i = 0; i < 6; i++) {
        const sx = TR.x + (i * TR.w) / 6;
        ctx.quadraticCurveTo(sx + TR.w / 12, TR.y + 36, sx + TR.w / 6, TR.y + 18);
      }
      ctx.stroke();

      // Inner top shadow for depth
      const sh = ctx.createLinearGradient(0, TR.y, 0, TR.y + 16);
      sh.addColorStop(0, 'rgba(0,0,0,0.45)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(TR.x, TR.y, TR.w, 16);

      ctx.restore();

      // Rim highlight
      pill(ctx, TR.x + 0.5, TR.y + 0.5, TR.w - 1, TR.h - 1);
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  customElements.define('tg-curtain', CurtainToggleElement);
}
