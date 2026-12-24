// Precision Brass Drafting toggle (<tg-brass>) custom element.
// Engraved millimeter ruler scale inside a brushed-steel track with a rotating brass precision gear knob.

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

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

export function registerBrassToggle() {
  if (typeof window === 'undefined' || typeof customElements === 'undefined') return;
  if (customElements.get('tg-brass')) return;

  class BrassToggleElement extends HTMLElement {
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

    private kx = XL;
    private kv = 0;
    private angle = 0;
    private p = 0;

    constructor() {
      super();
      this.root = this.attachShadow({ mode: 'open' });
    }

    connectedCallback() {
      if (!this._built) {
        if (this.getAttribute('data-initial-checked') === '1' && !this.hasAttribute('checked')) {
          this.toggleAttribute('checked', true);
        }
        this.root.innerHTML = `
          <style>
            :host { display: block; position: relative; overflow: hidden; contain: content; background: #1c1b18; -webkit-tap-highlight-color: transparent; }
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
        this.tick(dt / 1000);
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

    private tick(dt: number) {
      const ctx = this.ctx;
      if (!ctx) return;

      const targetX = this.checked ? XR : XL;
      const prevX = this.kx;
      const acc = -195 * (this.kx - targetX) - 19 * this.kv;
      this.kv += acc * dt;
      this.kx += this.kv * dt;
      this.angle += (this.kx - prevX) / KR;
      this.p = clamp((this.kx - XL) / (XR - XL), 0, 1);

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#1d1c19';
      ctx.fillRect(0, 0, W, H);

      // Machined gunmetal bezel
      const bz = ctx.createLinearGradient(0, TR.y - 14, 0, TR.y + TR.h + 14);
      bz.addColorStop(0, '#57534e');
      bz.addColorStop(0.5, '#292524');
      bz.addColorStop(1, '#44403c');
      pill(ctx, TR.x - 14, TR.y - 14, TR.w + 28, TR.h + 28);
      ctx.fillStyle = bz;
      ctx.fill();

      ctx.save();
      pill(ctx, TR.x, TR.y, TR.w, TR.h);
      ctx.clip();

      // Track recessed warm parchment / dark blueprint background
      const trackG = ctx.createLinearGradient(0, TR.y, 0, TR.y + TR.h);
      if (this.p > 0.5) {
        trackG.addColorStop(0, '#123133');
        trackG.addColorStop(1, '#1e4a47');
      } else {
        trackG.addColorStop(0, '#2c2925');
        trackG.addColorStop(1, '#3d3932');
      }
      ctx.fillStyle = trackG;
      ctx.fillRect(TR.x, TR.y, TR.w, TR.h);

      // Illuminated amber/teal progress track behind gear
      const progG = ctx.createLinearGradient(TR.x, 0, this.kx, 0);
      progG.addColorStop(0, '#0f766e');
      progG.addColorStop(1, '#2dd4bf');
      ctx.fillStyle = progG;
      ctx.globalAlpha = this.p * 0.48;
      ctx.fillRect(TR.x, TR.y, this.kx - TR.x, TR.h);
      ctx.globalAlpha = 1;

      // Engraved drafting millimeter ticks along bottom and top
      for (let i = 0; i <= 24; i++) {
        const tx = TR.x + 18 + (i / 24) * (TR.w - 36);
        const major = i % 4 === 0;
        const th = major ? 20 : 10;
        ctx.strokeStyle = tx < this.kx ? 'rgba(153, 246, 228, 0.72)' : 'rgba(214, 211, 209, 0.35)';
        ctx.lineWidth = major ? 2.2 : 1.3;
        ctx.beginPath();
        ctx.moveTo(tx, TR.y + TR.h - th);
        ctx.lineTo(tx, TR.y + TR.h);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(tx, TR.y);
        ctx.lineTo(tx, TR.y + th * 0.6);
        ctx.stroke();
      }

      // Rotating brass precision gear knob
      const ky = TR.y + TR.h / 2;
      ctx.save();
      ctx.translate(this.kx, ky);

      // Cast shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(0, 6, KR - 2, 0, Math.PI * 2);
      ctx.fill();

      // Rotate teeth
      ctx.rotate(this.angle);
      const teeth = 14;
      const outerR = KR;
      const innerR = KR - 7;
      const gearG = ctx.createRadialGradient(-12, -14, 4, 0, 0, outerR);
      gearG.addColorStop(0, '#f8e3a1');
      gearG.addColorStop(0.5, '#c79a44');
      gearG.addColorStop(1, '#6f4f1c');
      ctx.fillStyle = gearG;
      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2;
        const a1 = ((i + 0.25) / teeth) * Math.PI * 2;
        const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
        const a3 = ((i + 0.75) / teeth) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
      }
      ctx.closePath();
      ctx.fill();

      // Machined inner dial
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(0, 0, KR - 14, 0, Math.PI * 2);
      ctx.fill();

      // Crosshair spokes
      ctx.strokeStyle = '#d6a952';
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.lineTo(Math.cos(a) * (KR - 14), Math.sin(a) * (KR - 14));
        ctx.stroke();
      }
      ctx.restore();

      // Center jewel indicator (glows emerald when locked ON, warm amber when OFF)
      ctx.save();
      ctx.shadowColor = this.p > 0.5 ? '#2dd4bf' : '#f59e0b';
      ctx.shadowBlur = this.p > 0.5 ? 16 : 6;
      ctx.fillStyle = this.p > 0.5 ? '#5eead4' : '#78716c';
      ctx.beginPath();
      ctx.arc(this.kx, ky, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(this.kx - 3.5, ky - 3.5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Top inner shadow
      const sh = ctx.createLinearGradient(0, TR.y, 0, TR.y + 18);
      sh.addColorStop(0, 'rgba(0,0,0,0.42)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(TR.x, TR.y, TR.w, 18);

      ctx.restore();

      pill(ctx, TR.x + 0.5, TR.y + 0.5, TR.w - 1, TR.h - 1);
      ctx.strokeStyle = this.p > 0.5 ? 'rgba(94, 234, 212, 0.55)' : 'rgba(214, 169, 82, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  customElements.define('tg-brass', BrassToggleElement);
}
