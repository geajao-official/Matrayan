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

interface DesktopAppBridge {
  isDesktop: boolean;
  platform: string;
  openBooksFolder?: () => Promise<string>;
  openSongsFolder?: () => Promise<string>;
}

interface Window {
  desktopApp?: DesktopAppBridge;
}
