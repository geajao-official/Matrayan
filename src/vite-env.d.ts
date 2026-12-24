/// <reference types="vite/client" />

declare module 'pdfjs-dist/build/pdf.worker.min.mjs?url' {
  const src: string;
  export default src;
}

declare module 'pdfjs-dist/build/pdf.worker.min.mjs' {}

declare module '*?worker&url' {
  const src: string;
  export default src;
}

interface PowerPointOpenPayload {
  fileName?: string;
  filePath?: string;
  bytes?: ArrayBuffer | Uint8Array;
  startSlideShow?: boolean;
}

interface PowerPointOpenResult {
  ok: boolean;
  mode?: 'powerpoint' | 'default-app';
  path?: string;
  error?: string;
}

interface DesktopAppBridge {
  isDesktop: boolean;
  platform: string;
  openBooksFolder?: () => Promise<string>;
  openSongsFolder?: () => Promise<string>;
  checkPowerPoint?: () => Promise<{ available: boolean; executablePath: string | null }>;
  pickPowerPointFile?: () => Promise<{
    filePath: string;
    fileName: string;
    fileSize: number;
  } | null>;
  readPresentationFile?: (
    filePath: string
  ) => Promise<{ fileName: string; bytes: ArrayBuffer } | null>;
  openInPowerPoint?: (payload: PowerPointOpenPayload) => Promise<PowerPointOpenResult>;
}

interface Window {
  desktopApp?: DesktopAppBridge;
}
