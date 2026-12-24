// Aurora Borealis toggle (<tg-aurora>) custom element.
// Frosted Nordic sky over pine mountains: calm twilight off, flowing emerald/cyan/violet northern lights & lake reflection on.

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const W = 360;
const H = 220;
const TR = { x: 30, y: 45, w: 300, h: 130 };
const KR = 52;
const XL = TR.x + 14 + KR;
const XR = TR.x + TR.w - 14 - KR;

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

export function registerAuroraToggle() {
  if (typeof window === 'undefined' || typeof customElements === 'undefined') return;
  if (customElements.get('tg-aurora')) return;

  class AuroraToggleElement extends HTMLElement {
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

    private p = 0;
    private kx = XL;
    private kv = 0;
    private stars: Array<{ x: number; y: number; r: number; ph: number; sp: number }> = [];

    constructor() {
      super();
      this.root = this.attachShadow({ mode: 'open' });
      this.stars = Array.from({ length: 42 }, (_, i) => ({
        x: TR.x + ((i * 71 + 19) % TR.w),
        y: TR.y + 8 + ((i * 43) % 68),
        r: 0.7 + (i % 3) * 0.55,
        ph: i * 1.7,
        sp: 0.8 + (i % 4) * 0.5,
      }));
    }

    connectedCallback() {
      if (!this._built) {
        if (this.getAttribute('data-initial-checked') === '1' && !this.hasAttribute('checked')) {
          this.toggleAttribute('checked', true);
        }
        this.root.innerHTML = `
          <style>
            :host { display: block; position: relative; overflow: hidden; contain: content; background: #070d1f; -webkit-tap-highlight-color: transparent; }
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
        this.p = this.checked ? 1 : 0;
        this.kx = this.checked ? XR : XL;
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
      this.p += (target - this.p) * Math.min(1, dt * 4.5);
      const kxTarget = this.checked ? XR : XL;
      const acc = -160 * (this.kx - kxTarget) - 18 * this.kv;
      this.kv += acc * dt;
      this.kx += this.kv * dt;

      const p = clamp(this.p, 0, 1);

      ctx.clearRect(0, 0, W, H);

      // Outer backdrop
      ctx.fillStyle = '#060c1d';
      ctx.fillRect(0, 0, W, H);

      // Outer glass rim bezel
      const bz = ctx.createLinearGradient(0, TR.y - 14, 0, TR.y + TR.h + 14);
      bz.addColorStop(0, p > 0.4 ? '#2c6f75' : '#2a3754');
      bz.addColorStop(0.5, '#0c162b');
      bz.addColorStop(1, p > 0.4 ? '#4c2c7a' : '#1b2640');
      pill(ctx, TR.x - 14, TR.y - 14, TR.w + 28, TR.h + 28);
      ctx.fillStyle = bz;
      ctx.fill();

      ctx.save();
      pill(ctx, TR.x, TR.y, TR.w, TR.h);
      ctx.clip();

      // Nordic sky gradient
      const sky = ctx.createLinearGradient(0, TR.y, 0, TR.y + TR.h);
      sky.addColorStop(0, p > 0.05 ? '#041226' : '#0f172a');
      sky.addColorStop(0.65, `rgba(${Math.round(lerp(28, 12, p))}, ${Math.round(lerp(42, 62, p))}, ${Math.round(lerp(72, 78, p))}, 1)`);
      sky.addColorStop(1, '#081b2d');
      ctx.fillStyle = sky;
      ctx.fillRect(TR.x, TR.y, TR.w, TR.h);

      // Stars
      for (const st of this.stars) {
        const tw = 0.55 + 0.45 * Math.sin(s * st.sp + st.ph);
        ctx.fillStyle = `rgba(220, 240, 255, ${(0.35 + p * 0.55) * tw})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flowing Aurora ribbons when active
      if (p > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bands = [
          { col: '34, 211, 153', yOff: 34, freq: 0.026, amp: 13, sp: 1.5, ph: 0 },
          { col: '56, 189, 248', yOff: 46, freq: 0.021, amp: 16, sp: 1.1, ph: 2.1 },
          { col: '167, 139, 250', yOff: 28, freq: 0.032, amp: 11, sp: 1.9, ph: 4.3 },
        ];
        for (const b of bands) {
          for (let x = TR.x; x <= TR.x + TR.w; x += 4) {
            const wave =
              Math.sin(x * b.freq + s * b.sp + b.ph) * b.amp +
              Math.cos(x * b.freq * 1.7 - s * 0.9 + b.ph) * (b.amp * 0.4);
            const hCol = 32 + 16 * Math.sin(x * 0.05 + s * 2 + b.ph);
            const yTop = TR.y + b.yOff + wave - hCol * 0.65;
            const gCol = ctx.createLinearGradient(0, yTop, 0, yTop + hCol);
            gCol.addColorStop(0, `rgba(${b.col}, 0)`);
            gCol.addColorStop(0.55, `rgba(${b.col}, ${0.34 * p})`);
            gCol.addColorStop(1, `rgba(${b.col}, 0)`);
            ctx.fillStyle = gCol;
            ctx.fillRect(x, yTop, 5, hCol);
          }
        }
        ctx.restore();
      }

      // Distant mountain range silhouette
      ctx.fillStyle = '#091523';
      ctx.beginPath();
      ctx.moveTo(TR.x, TR.y + TR.h - 26);
      ctx.lineTo(TR.x + 48, TR.y + 72);
      ctx.lineTo(TR.x + 95, TR.y + 94);
      ctx.lineTo(TR.x + 152, TR.y + 62);
      ctx.lineTo(TR.x + 218, TR.y + 96);
      ctx.lineTo(TR.x + 266, TR.y + 70);
      ctx.lineTo(TR.x + TR.w, TR.y + 92);
      ctx.lineTo(TR.x + TR.w, TR.y + TR.h);
      ctx.lineTo(TR.x, TR.y + TR.h);
      ctx.closePath();
      ctx.fill();

      // Lake mirror reflection band
      const lakeY = TR.y + TR.h - 28;
      const lakeG = ctx.createLinearGradient(0, lakeY, 0, TR.y + TR.h);
      lakeG.addColorStop(0, `rgba(${Math.round(lerp(18, 22, p))}, ${Math.round(lerp(32, 95, p))}, ${Math.round(lerp(56, 108, p))}, 0.92)`);
      lakeG.addColorStop(1, '#040a14');
      ctx.fillStyle = lakeG;
      ctx.fillRect(TR.x, lakeY, TR.w, 30);

      // Subtle sound-wave bars reflecting in lake when music is ON
      if (p > 0.08) {
        for (let i = 0; i < 16; i++) {
          const rx = TR.x + 18 + i * 17;
          const barH = (3 + 12 * Math.abs(Math.sin(s * 3.4 + i * 0.7))) * p;
          ctx.fillStyle = `rgba(94, 234, 212, ${0.42 * p})`;
          ctx.fillRect(rx, lakeY + 2, 5, barH);
        }
      }

      // Floating glowing glass crystal orb knob
      const ky = TR.y + TR.h / 2;
      ctx.save();
      ctx.shadowColor = p > 0.4 ? 'rgba(52, 211, 153, 0.75)' : 'rgba(148, 163, 184, 0.35)';
      ctx.shadowBlur = 18;
      const kg = ctx.createRadialGradient(this.kx - 14, ky - 16, 4, this.kx, ky, KR);
      kg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      kg.addColorStop(0.35, p > 0.4 ? 'rgba(167, 243, 208, 0.85)' : 'rgba(203, 213, 225, 0.85)');
      kg.addColorStop(0.75, p > 0.4 ? 'rgba(20, 184, 166, 0.7)' : 'rgba(71, 85, 105, 0.8)');
      kg.addColorStop(1, p > 0.4 ? 'rgba(109, 40, 217, 0.75)' : 'rgba(30, 41, 59, 0.9)');
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.arc(this.kx, ky, KR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Tiny equalizer/music bars inside orb
      const barBase = ky + 14;
      for (let i = -1; i <= 1; i++) {
        const bx = this.kx + i * 11;
        const bh = p > 0.15 ? 8 + 18 * Math.abs(Math.sin(s * (4 + i) + i * 1.4)) * p : 6;
        ctx.fillStyle = p > 0.3 ? 'rgba(6, 78, 59, 0.8)' : 'rgba(15, 23, 42, 0.65)';
        ctx.beginPath();
        ctx.roundRect(bx - 3, barBase - bh, 6, bh, 3);
        ctx.fill();
      }

      // Glossy top crescent on orb
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(this.kx - 14, ky - 22, 16, 7, -0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Outer luminous rim
      pill(ctx, TR.x + 0.5, TR.y + 0.5, TR.w - 1, TR.h - 1);
      ctx.strokeStyle = p > 0.4 ? 'rgba(94, 234, 212, 0.65)' : 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  customElements.define('tg-aurora', AuroraToggleElement);
}
