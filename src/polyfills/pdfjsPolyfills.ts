// Compatibility polyfills for ES2025/ES2026 APIs used by pdfjs-dist v6+
// when running inside Electron 33 (Chromium 130) or older desktop browsers.
// Safe to import in both the main window and Web Workers.

(() => {
  const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));

  // Uint8Array.prototype.toHex
  const u8Proto = Uint8Array.prototype as unknown as Record<string, unknown>;
  if (typeof u8Proto.toHex !== 'function') {
    Object.defineProperty(Uint8Array.prototype, 'toHex', {
      configurable: true,
      writable: true,
      value: function toHex(this: Uint8Array): string {
        let out = '';
        for (let i = 0; i < this.length; i++) {
          out += HEX[this[i]];
        }
        return out;
      },
    });
  }

  // Uint8Array.fromHex
  const u8Ctor = Uint8Array as unknown as Record<string, unknown>;
  if (typeof u8Ctor.fromHex !== 'function') {
    Object.defineProperty(Uint8Array, 'fromHex', {
      configurable: true,
      writable: true,
      value: function fromHex(str: string): Uint8Array {
        if (typeof str !== 'string') {
          throw new TypeError('Uint8Array.fromHex requires a string');
        }
        if (str.length % 2 !== 0) {
          throw new SyntaxError('Hex string must have even length');
        }
        const out = new Uint8Array(str.length / 2);
        for (let i = 0; i < out.length; i++) {
          const byte = parseInt(str.slice(i * 2, i * 2 + 2), 16);
          if (Number.isNaN(byte)) {
            throw new SyntaxError('Invalid hex character');
          }
          out[i] = byte;
        }
        return out;
      },
    });
  }

  // Uint8Array.prototype.toBase64
  if (typeof u8Proto.toBase64 !== 'function') {
    Object.defineProperty(Uint8Array.prototype, 'toBase64', {
      configurable: true,
      writable: true,
      value: function toBase64(
        this: Uint8Array,
        options?: { alphabet?: 'base64' | 'base64url'; omitPadding?: boolean }
      ): string {
        const CHUNK = 0x8000;
        const parts: string[] = [];
        for (let i = 0; i < this.length; i += CHUNK) {
          parts.push(String.fromCharCode(...this.subarray(i, i + CHUNK)));
        }
        let b64 = btoa(parts.join(''));
        if (options?.alphabet === 'base64url') {
          b64 = b64.replace(/\+/g, '-').replace(/\//g, '_');
        }
        if (options?.omitPadding) {
          b64 = b64.replace(/=+$/, '');
        }
        return b64;
      },
    });
  }

  // Uint8Array.fromBase64
  if (typeof u8Ctor.fromBase64 !== 'function') {
    Object.defineProperty(Uint8Array, 'fromBase64', {
      configurable: true,
      writable: true,
      value: function fromBase64(
        str: string,
        options?: { alphabet?: 'base64' | 'base64url' }
      ): Uint8Array {
        let normalized = str.replace(/\s+/g, '');
        if (options?.alphabet === 'base64url') {
          normalized = normalized.replace(/-/g, '+').replace(/_/g, '/');
        }
        const pad = normalized.length % 4;
        if (pad) {
          normalized += '='.repeat(4 - pad);
        }
        const bin = atob(normalized);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          out[i] = bin.charCodeAt(i);
        }
        return out;
      },
    });
  }

  // Map.prototype.getOrInsert / getOrInsertComputed
  const mapProto = Map.prototype as unknown as Record<string, unknown>;
  if (typeof mapProto.getOrInsert !== 'function') {
    Object.defineProperty(Map.prototype, 'getOrInsert', {
      configurable: true,
      writable: true,
      value: function getOrInsert<K, V>(this: Map<K, V>, key: K, defaultValue: V): V {
        if (this.has(key)) {
          return this.get(key) as V;
        }
        this.set(key, defaultValue);
        return defaultValue;
      },
    });
  }
  if (typeof mapProto.getOrInsertComputed !== 'function') {
    Object.defineProperty(Map.prototype, 'getOrInsertComputed', {
      configurable: true,
      writable: true,
      value: function getOrInsertComputed<K, V>(
        this: Map<K, V>,
        key: K,
        callback: (key: K) => V
      ): V {
        if (this.has(key)) {
          return this.get(key) as V;
        }
        const val = callback(key);
        this.set(key, val);
        return val;
      },
    });
  }

  // WeakMap.prototype.getOrInsert / getOrInsertComputed
  const weakMapProto = WeakMap.prototype as unknown as Record<string, unknown>;
  if (typeof weakMapProto.getOrInsert !== 'function') {
    Object.defineProperty(WeakMap.prototype, 'getOrInsert', {
      configurable: true,
      writable: true,
      value: function getOrInsert<K extends object, V>(
        this: WeakMap<K, V>,
        key: K,
        defaultValue: V
      ): V {
        if (this.has(key)) {
          return this.get(key) as V;
        }
        this.set(key, defaultValue);
        return defaultValue;
      },
    });
  }
  if (typeof weakMapProto.getOrInsertComputed !== 'function') {
    Object.defineProperty(WeakMap.prototype, 'getOrInsertComputed', {
      configurable: true,
      writable: true,
      value: function getOrInsertComputed<K extends object, V>(
        this: WeakMap<K, V>,
        key: K,
        callback: (key: K) => V
      ): V {
        if (this.has(key)) {
          return this.get(key) as V;
        }
        const val = callback(key);
        this.set(key, val);
        return val;
      },
    });
  }

  // Math.sumPrecise (Shewchuk-style Kahan compensation)
  const mathObj = Math as unknown as Record<string, unknown>;
  if (typeof mathObj.sumPrecise !== 'function') {
    Object.defineProperty(Math, 'sumPrecise', {
      configurable: true,
      writable: true,
      value: function sumPrecise(items: Iterable<number>): number {
        let sum = 0;
        let comp = 0;
        for (const raw of items) {
          const val = Number(raw);
          if (Number.isNaN(val)) return NaN;
          const y = val - comp;
          const t = sum + y;
          comp = t - sum - y;
          sum = t;
        }
        return sum;
      },
    });
  }

  // Promise.withResolvers
  const promiseCtor = Promise as unknown as Record<string, unknown>;
  if (typeof promiseCtor.withResolvers !== 'function') {
    Object.defineProperty(Promise, 'withResolvers', {
      configurable: true,
      writable: true,
      value: function withResolvers<T>() {
        let resolve!: (value: T | PromiseLike<T>) => void;
        let reject!: (reason?: unknown) => void;
        const promise = new Promise<T>((res, rej) => {
          resolve = res;
          reject = rej;
        });
        return { promise, resolve, reject };
      },
    });
  }

  // Promise.try
  if (typeof promiseCtor.try !== 'function') {
    Object.defineProperty(Promise, 'try', {
      configurable: true,
      writable: true,
      value: function promiseTry<T, A extends unknown[]>(
        callback: (...args: A) => T | PromiseLike<T>,
        ...args: A
      ): Promise<T> {
        return new Promise<T>((resolve, reject) => {
          try {
            resolve(callback(...args));
          } catch (err) {
            reject(err);
          }
        });
      },
    });
  }

  // Array.prototype.findLast
  const arrProto = Array.prototype as unknown as Record<string, unknown>;
  if (typeof arrProto.findLast !== 'function') {
    Object.defineProperty(Array.prototype, 'findLast', {
      configurable: true,
      writable: true,
      value: function findLast<T>(
        this: T[],
        predicate: (value: T, index: number, array: T[]) => unknown,
        thisArg?: unknown
      ): T | undefined {
        for (let i = this.length - 1; i >= 0; i--) {
          if (predicate.call(thisArg, this[i], i, this)) {
            return this[i];
          }
        }
        return undefined;
      },
    });
  }
})();

export {};
