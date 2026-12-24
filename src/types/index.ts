export type ViewMode = 'home' | 'whiteboard' | 'nctb' | 'pdf' | 'pptx' | 'lab' | 'quiz' | 'split' | 'settings' | 'secret-player';

export type ToolType =
  | 'pen'
  | 'calligraphy'
  | 'highlighter'
  | 'eraser'
  | 'laser'
  | 'shape'
  | 'text'
  | 'sticky'
  | 'select';

export type ShapeType =
  | 'line'
  | 'arrow'
  | 'doubleArrow'
  | 'rectangle'
  | 'roundedRect'
  | 'square'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'diamond'
  | 'parallelogram'
  | 'trapezoid'
  | 'pentagon'
  | 'hexagon'
  | 'star'
  | 'heart'
  | 'coordinate'
  | 'numberLine'
  | 'grid';

export type BackgroundType =
  | 'plain-white'
  | 'ruled-notebook'
  | 'math-grid'
  | 'dot-grid'
  | 'blackboard'
  | 'green-chalkboard';

export type UITheme = 'light' | 'semi-dark' | 'dark' | 'future';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface Stroke {
  id: string;
  tool: ToolType;
  color: string;
  size: number;
  opacity: number;
  points: Point[];
  shape?: ShapeType;
  text?: string;
  fill?: boolean;
}

export interface StickyNote {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  color: 'yellow' | 'blue' | 'pink' | 'green';
}

export interface CanvasImage {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  src: string;
  title?: string;
}

export interface WhiteboardPage {
  id: string;
  title: string;
  strokes: Stroke[];
  stickyNotes: StickyNote[];
  images: CanvasImage[];
  background: BackgroundType;
  customBackground?: string;
  customBackgroundIsDark?: boolean;
  createdAt: number;
}

export type NCTBGrade = 'Class 7' | 'Class 8' | 'Class 9-10';

export interface NCTBChapter {
  id: string;
  number: number;
  titleBangla: string;
  titleEnglish: string;
  summary: string;
  sections: {
    heading: string;
    content: string;
    formulas?: string[];
    keyPoints?: string[];
    exampleProblem?: {
      question: string;
      solution: string;
    };
  }[];
  questions: {
    type: 'creative' | 'mcq';
    stem: string;
    options?: string[];
    answer?: string;
    solutionSteps?: string[];
  }[];
}

export interface NCTBBook {
  id: string;
  grade: NCTBGrade;
  titleBangla: string;
  titleEnglish: string;
  category: 'core' | 'science' | 'commerce' | 'humanities' | 'religion';
  coverGradient: string;
  accentColor: string;
  description: string;
  chaptersCount: number;
  chapters: NCTBChapter[];
}

export interface SlideTextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  fontSizePt?: number;
  fontFamily?: string;
  highlight?: string;
  baseline?: number; // superscript/subscript %
}

export interface SlideTextParagraph {
  runs: SlideTextRun[];
  align?: 'left' | 'center' | 'right' | 'justify';
  bullet?: string | null; // null = explicitly no bullet
  indentLevel?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  lineSpacing?: number; // multiplier e.g. 1.2
}

export interface SlideTableCell {
  paragraphs: SlideTextParagraph[];
  fillColor?: string;
  borderColor?: string;
  textColor?: string;
  colSpan?: number;
  rowSpan?: number;
  vAlign?: 'top' | 'middle' | 'bottom';
  bold?: boolean;
}

export interface SlideShapeElement {
  id: string;
  kind: 'shape';
  x: number; // % of slide width
  y: number; // % of slide height
  w: number; // % of slide width
  h: number; // % of slide height
  rotation?: number; // deg
  flipH?: boolean;
  flipV?: boolean;
  geom?: string; // OOXML prstGeom e.g. rect, roundRect, ellipse, triangle
  customPath?: { d: string; viewW: number; viewH: number }; // OOXML a:custGeom SVG path
  fillColor?: string;
  fillGradient?: string;
  fillImageUrl?: string;
  fillOpacity?: number;
  strokeColor?: string;
  strokeWidthPt?: number;
  strokeDash?: 'solid' | 'dash' | 'dot';
  boxShadow?: string;
  vAlign?: 'top' | 'middle' | 'bottom';
  paddingPx?: [number, number, number, number]; // [top, right, bottom, left] scaled at 96dpi pt
  paragraphs?: SlideTextParagraph[];
  zIndex: number;
}

export interface SlideImageElement {
  id: string;
  kind: 'image';
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  flipH?: boolean;
  flipV?: boolean;
  src: string;
  geom?: string;
  crop?: { l: number; t: number; r: number; b: number }; // 0..1 fractions
  opacity?: number;
  strokeColor?: string;
  strokeWidthPt?: number;
  zIndex: number;
}

export interface SlideTableElement {
  id: string;
  kind: 'table';
  x: number;
  y: number;
  w: number;
  h: number;
  colWidths: number[]; // % of table width
  rows: Array<{ heightPct: number; cells: SlideTableCell[] }>;
  zIndex: number;
}

export interface SlideLineElement {
  id: string;
  kind: 'line';
  x: number;
  y: number;
  w: number;
  h: number;
  flipH?: boolean;
  flipV?: boolean;
  rotation?: number;
  strokeColor?: string;
  strokeWidthPt?: number;
  strokeDash?: 'solid' | 'dash' | 'dot';
  headArrow?: boolean;
  tailArrow?: boolean;
  zIndex: number;
}

export type SlideElement =
  | SlideShapeElement
  | SlideImageElement
  | SlideTableElement
  | SlideLineElement;

export type SlideTransitionType =
  | 'none'
  | 'fade'
  | 'push'
  | 'wipe'
  | 'split'
  | 'reveal'
  | 'cut'
  | 'cover'
  | 'uncover'
  | 'zoom'
  | 'dissolve'
  | 'blinds'
  | 'checker'
  | 'circle'
  | 'diamond'
  | 'plus'
  | 'random';

export interface SlideTransition {
  type: SlideTransitionType;
  dir?: 'l' | 'r' | 'u' | 'd' | 'horz' | 'vert' | 'in' | 'out';
  durationMs: number;
  advanceAfterMs?: number;
  advanceOnClick?: boolean;
}

export interface Slide {
  id: string;
  title: string;
  subtitle?: string;
  bullets: string[];
  equation?: string;
  diagramType?: 'forces' | 'triangle' | 'cell' | 'atom' | 'chart';
  imageUrls?: string[];
  tables?: string[][][];
  notes?: string;
  bgGradient?: string;
  backgroundColor?: string;
  backgroundImage?: string;
  backgroundGradient?: string;
  elements?: SlideElement[];
  slideWidthPt?: number; // real slide width in points (default 960pt / 720pt)
  slideHeightPt?: number;
  transition?: SlideTransition;
}

export interface UploadedBook {
  id: string;
  title: string;
  grade: NCTBGrade;
  subject: string;
  fileName: string;
  fileSize: number;
  uploadedAt: number;
  isBundled?: boolean;
  bundledUrl?: string;
}

export interface SlideDeck {
  id: string;
  title: string;
  grade: string;
  subject: string;
  slides: Slide[];
  aspectRatio?: number;
  fileName?: string;
  sourceFilePath?: string;
  fileSize?: number;
  layoutVersion?: number;
}

export interface ClassroomTimer {
  isRunning: boolean;
  duration: number; // in seconds
  timeLeft: number;
  mode: 'timer' | 'stopwatch';
}

export interface Student {
  id: string;
  roll: number;
  nameBangla: string;
  nameEnglish: string;
}

export type QuizQuestionType = 'mcq' | 'multi_mcq' | 'cq' | 'fill' | 'truefalse' | 'short';
export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface CQPart {
  label: string; // ক / খ / গ / ঘ or a / b / c / d
  level: string; // জ্ঞানমূলক / অনুধাবনমূলক / প্রয়োগমূলক / উচ্চতর দক্ষতা
  marks: number; // 1 / 2 / 3 / 4
  question: string;
  answer: string;
}

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  options?: string[];
  correctIndex?: number;
  answer: string;
  hint?: string;
  explanation: string;
  sourceSentence: string;
  stem?: string; // উদ্দীপক for CQ / stem-based MCQ
  statements?: string[]; // i, ii, iii for multi_mcq
  cqParts?: CQPart[]; // ক, খ, গ, ঘ for NCTB Creative Question
  isBangla?: boolean;
  pdfPage?: number;
  bookPage?: number;
  concept?: string;
}

export interface SavedQuiz {
  id: string;
  title: string;
  sourceName: string;
  sourceType: 'book' | 'pdf' | 'text';
  pageRange?: string;
  difficulty: QuizDifficulty;
  engineLabel: string;
  questions: QuizQuestion[];
  keyConcepts: string[];
  createdAt: number;
  bestScore?: number;
  attempts: number;
}
