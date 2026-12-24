export type Universe = 'marvel' | 'dc' | 'general';

export type BubbleType = 'speech' | 'thought' | 'narration' | 'shout' | 'whisper' | 'sfx';

export type NumberingFormat = 'short' | 'full'; // short: 7.9.1 | full: S07-P09-B01

export type TermMode = 'keep' | 'translate' | 'pending';

export type TermCategory = 'character' | 'location' | 'organization' | 'power_tech' | 'other';

export interface BoundingBox {
  /** 0..1000 normalized coordinates relative to page dimensions */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BubbleStyle {
  fillColor: string;
  textColor: string;
  fontFamily: string;
  /** 0 means auto-fit to bubble bounds */
  fontSize: number;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  uppercase: boolean;
  shape: 'ellipse' | 'rect';
  maskEnabled: boolean;
  maskOpacity: number;
  strokeColor: string;
  strokeWidth: number;
  lineHeight: number;
}

export interface Bubble {
  id: string;
  pageNumber: number;
  panelNumber: number;
  bubbleIndex: number;
  type: BubbleType;
  bbox: BoundingBox;
  originalText: string;
  translatedText: string;
  detectedTerms: string[];
  style: BubbleStyle;
  approved: boolean;
}

export interface PanelBox {
  panelNumber: number;
  bbox: BoundingBox;
}

export interface ComicPage {
  id: string;
  pageNumber: number;
  name: string;
  imageDataUrl: string;
  width: number;
  height: number;
  panels: PanelBox[];
  bubbles: Bubble[];
  status: 'idle' | 'analyzing' | 'translating' | 'done' | 'error';
  error?: string;
}

export interface GlossaryTerm {
  id: string;
  source: string;
  target: string;
  mode: TermMode;
  universe: Universe;
  category: TermCategory;
  notes?: string;
  createdAt: number;
}

export interface AppSettings {
  geminiApiKey: string;
  model: string;
  universe: Universe;
  numberingFormat: NumberingFormat;
  defaultFontFamily: string;
  defaultUppercase: boolean;
  readingDirection: 'ltr' | 'rtl';
  autoApplyGlossary: boolean;
}

export interface LoadedImageFile {
  name: string;
  dataUrl: string;
}

export interface ProjectSummary {
  title: string;
  universe: Universe;
  pageCount: number;
  updatedAt: number;
}

export const BUBBLE_TYPE_LABELS: Record<BubbleType, string> = {
  speech: 'Konuşma',
  thought: 'Düşünce',
  narration: 'Anlatıcı',
  shout: 'Bağırma',
  whisper: 'Fısıltı',
  sfx: 'SFX',
};

export const CATEGORY_LABELS: Record<TermCategory, string> = {
  character: 'Karakter',
  location: 'Mekan',
  organization: 'Örgüt / Ekip',
  power_tech: 'Güç / Teknoloji',
  other: 'Diğer',
};

export const UNIVERSE_LABELS: Record<Universe, string> = {
  marvel: 'Marvel',
  dc: 'DC',
  general: 'Genel',
};

export function createDefaultBubbleStyle(type: BubbleType, fontFamily = 'Comic Neue', uppercase = true): BubbleStyle {
  const isNarration = type === 'narration';
  const isSfx = type === 'sfx';
  const isShout = type === 'shout';
  return {
    fillColor: isNarration ? '#FFF4C2' : '#FFFFFF',
    textColor: '#111111',
    fontFamily: isSfx ? 'Bangers' : fontFamily,
    fontSize: 0,
    fontWeight: isShout || isSfx ? 'bold' : 'bold',
    fontStyle: type === 'thought' || type === 'whisper' ? 'italic' : 'normal',
    uppercase: isNarration ? false : uppercase,
    shape: isNarration ? 'rect' : 'ellipse',
    maskEnabled: !isSfx,
    maskOpacity: 1,
    strokeColor: isSfx ? '#FFFFFF' : 'transparent',
    strokeWidth: isSfx ? 3 : 0,
    lineHeight: 1.15,
  };
}
