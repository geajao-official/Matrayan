// Ink Pulse toggle (<tg-ink>) custom element.
// Matte drafting paper pill where a magnetic ink droplet glides across leaving a fading calligraphic ribbon & ripple ring.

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

export function registerInkToggle() {
  if (typeof window === 'undefined' || typeof customElements === 'undefined') return;
  if (customElements.get('tg-ink')) return;

  class InkToggleElement extends HTMLElement {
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
    private p = 0;
    private ripple = 0;
    private trail: Array<{ x: number; y: number; life: number }> = [];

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
            :host { display: block; position: relative; overflow: hidden; contain: content; background: #e8e4dc; -webkit-tap-highlight-color: transparent; }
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
        this.ripple = 1;
        this.dispatchEvent(new CustomEvent('change', { detail: { checked: this.checked }, bubbles: true }));
      }
    }

    toggle() {
      this.checked = !this.checked;
    }

    private tick(s: number, dt: number) {
      const ctx = this.ctx;
      if (!ctx) return;

      const targetX = this.checked ? XR : XL;
      const acc = -220 * (this.kx - targetX) - 18 * this.kv;
      this.kv += acc * dt;
      this.kx += this.kv * dt;
      this.p = clamp((this.kx - XL) / (XR - XL), 0, 1);
      this.ripple = Math.max(0, this.ripple - dt * 1.9);

      const ky = TR.y + TR.h / 2;
      if (Math.abs(this.kv) > 12) {
        this.trail.push({ x: this.kx, y: ky + Math.sin(s * 12) * 3, life: 1 });
      }
      for (const pt of this.trail) pt.life -= dt * 2.2;
      this.trail = this.trail.filter((pt) => pt.life > 0);

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = this.p > 0.5 ? '#161b26' : '#e8e4dc';
      ctx.fillRect(0, 0, W, H);

      // Matte outer bezel
      const bz = ctx.createLinearGradient(0, TR.y - 14, 0, TR.y + TR.h + 14);
      bz.addColorStop(0, this.p > 0.5 ? '#334155' : '#ffffff');
      bz.addColorStop(1, this.p > 0.5 ? '#0f172a' : '#cfc9bc');
      pill(ctx, TR.x - 14, TR.y - 14, TR.w + 28, TR.h + 28);
      ctx.fillStyle = bz;
      ctx.fill();

      ctx.save();
      pill(ctx, TR.x, TR.y, TR.w, TR.h);
      ctx.clip();

      // Track surface transitions from warm paper to deep royal indigo ink
      const trackG = ctx.createLinearGradient(0, TR.y, 0, TR.y + TR.h);
      trackG.addColorStop(
        0,
        `rgb(${Math.round(lerp(245, 23, this.p))}, ${Math.round(lerp(241, 31, this.p))}, ${Math.round(lerp(232, 66, this.p))})`
      );
      trackG.addColorStop(
        1,
        `rgb(${Math.round(lerp(230, 15, this.p))}, ${Math.round(lerp(224, 23, this.p))}, ${Math.round(lerp(212, 48, this.p))})`
      );
      ctx.fillStyle = trackG;
      ctx.fillRect(TR.x, TR.y, TR.w, TR.h);

      // Ruled notebook faint lines
      ctx.strokeStyle = this.p > 0.5 ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.18)';
      ctx.lineWidth = 1.4;
      for (let ly = TR.y + 26; ly < TR.y + TR.h; ly += 26) {
        ctx.beginPath();
        ctx.moveTo(TR.x, ly);
        ctx.lineTo(TR.x + TR.w, ly);
        ctx.stroke();
      }

      // Calligraphic ink ribbon behind moving droplet
      for (const pt of this.trail) {
        ctx.fillStyle = `rgba(99, 102, 241, ${pt.life * 0.45})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.life * 26, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expanding ink ripple ring on toggle
      if (this.ripple > 0.01) {
        const rr = KR + (1 - this.ripple) * 95;
        ctx.strokeStyle = this.p > 0.5
          ? `rgba(129, 140, 248, ${this.ripple * 0.85})`
          : `rgba(30, 41, 59, ${this.ripple * 0.55})`;
        ctx.lineWidth = 5 * this.ripple;
        ctx.beginPath();
        ctx.arc(this.kx, ky, rr, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Squash & stretch droplet knob
      const stretch = clamp(Math.abs(this.kv) / 1400, 0, 0.28);
      ctx.save();
      ctx.translate(this.kx, ky);
      ctx.scale(1 + stretch, 1 - stretch * 0.55);

      ctx.shadowColor = this.p > 0.5 ? 'rgba(99, 102, 241, 0.65)' : 'rgba(15, 23, 42, 0.25)';
      ctx.shadowBlur = 16;
      const kg = ctx.createRadialGradient(-12, -14, 4, 0, 0, KR);
      if (this.p > 0.45) {
        kg.addColorStop(0, '#c7d2fe');
        kg.addColorStop(0.45, '#6366f1');
        kg.addColorStop(1, '#312e81');
      } else {
        kg.addColorStop(0, '#ffffff');
        kg.addColorStop(0.7, '#d6d3d1');
        kg.addColorStop(1, '#57534e');
      }
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.arc(0, 0, KR, 0, Math.PI * 2);
      ctx.fill();

      // Tiny fountain pen nib silhouette inside droplet
      ctx.shadowBlur = 0;
      ctx.fillStyle = this.p > 0.45 ? 'rgba(255,255,255,0.9)' : 'rgba(28,25,23,0.75)';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(14, 6);
      ctx.lineTo(0, 22);
      ctx.lineTo(-14, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = this.p > 0.45 ? '#312e81' : '#f5f5f4';
      ctx.beginPath();
      ctx.arc(0, 4, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();

      pill(ctx, TR.x + 0.5, TR.y + 0.5, TR.w - 1, TR.h - 1);
      ctx.strokeStyle = this.p > 0.5 ? 'rgba(165, 180, 252, 0.55)' : 'rgba(120, 113, 108, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  customElements.define('tg-ink', InkToggleElement);
}
