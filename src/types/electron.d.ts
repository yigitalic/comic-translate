import { AppSettings, GlossaryTerm } from './comic';

export interface LoadedMediaResult {
  type: 'images' | 'pdf';
  title: string;
  images?: { name: string; dataUrl: string }[];
  pdfBase64?: string;
}

export interface AnalyzePageResponse {
  panels: {
    panelNumber: number;
    box_2d: [number, number, number, number];
  }[];
  bubbles: {
    panelNumber: number;
    bubbleIndex: number;
    type: 'speech' | 'thought' | 'narration' | 'shout' | 'whisper' | 'sfx';
    box_2d: [number, number, number, number];
    originalText: string;
    translatedText: string;
    detectedTerms: {
      term: string;
      category: 'character' | 'location' | 'organization' | 'power_tech' | 'other';
    }[];
  }[];
}

export interface ElectronAPI {
  openFolder: () => Promise<LoadedMediaResult | null>;
  openFiles: () => Promise<LoadedMediaResult | null>;
  exportImages: (
    pages: { name: string; dataUrl: string }[]
  ) => Promise<{ success: boolean; outputPath?: string }>;
  exportCbz: (
    title: string,
    pages: { name: string; dataUrl: string }[]
  ) => Promise<{ success: boolean; outputPath?: string }>;
  exportPdf: (
    title: string,
    pages: { name: string; dataUrl: string }[]
  ) => Promise<{ success: boolean; outputPath?: string }>;
  exportScript: (
    title: string,
    content: string
  ) => Promise<{ success: boolean; outputPath?: string }>;
  saveProject: (
    title: string,
    jsonContent: string
  ) => Promise<{ success: boolean; outputPath?: string }>;
  loadProject: () => Promise<string | null>;
  getSettings: () => Promise<AppSettings>;
  saveSettings: (settings: AppSettings) => Promise<AppSettings>;
  getGlossary: () => Promise<GlossaryTerm[] | null>;
  saveGlossary: (terms: GlossaryTerm[]) => Promise<boolean>;
  openGlossaryWindow: () => Promise<boolean>;
  onGlossaryUpdated: (callback: (terms: GlossaryTerm[]) => void) => () => void;
  analyzePage: (payload: unknown) => Promise<AnalyzePageResponse>;
  retranslateBubbles: (
    payload: unknown
  ) => Promise<{ id: string; translatedText: string }[]>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};
