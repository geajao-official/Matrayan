// Polyfilled PDF.js worker entry so pdfjs-dist v6 runs cleanly in Electron 33 (Chromium 130)
// and older browsers without missing toHex/getOrInsert/sumPrecise/base64 errors.
import '../polyfills/pdfjsPolyfills';
import 'pdfjs-dist/build/pdf.worker.min.mjs';
