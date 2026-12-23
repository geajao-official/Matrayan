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
