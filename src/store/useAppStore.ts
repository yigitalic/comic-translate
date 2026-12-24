import { create } from 'zustand';
import {
  AppSettings,
  Bubble,
  BubbleStyle,
  ComicPage,
  createDefaultBubbleStyle,
  GlossaryTerm,
  TermCategory,
  TermMode,
  Universe,
} from '../types/comic';
import { DEFAULT_GLOSSARY_TERMS } from '../data/defaultGlossary';
import { applyGlossaryRulesToText, normalizeBubbleNumbering } from '../utils/numbering';
import { loadImageDimensions, renderPdfBase64ToImages } from '../utils/pdfLoader';
import { sampleBubbleBackgroundColor } from '../utils/typesetting';
import { LoadedMediaResult } from '../types/electron';

const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  model: 'gemini-3.8-flash',
  universe: 'marvel',
  numberingFormat: 'short',
  defaultFontFamily: 'Comic Neue',
  defaultUppercase: true,
  readingDirection: 'ltr',
  autoApplyGlossary: true,
};

export type CanvasViewMode = 'translated' | 'original' | 'overlay';

interface AppState {
  projectTitle: string;
  pages: ComicPage[];
  activePageId: string | null;
  selectedBubbleId: string | null;
  viewMode: CanvasViewMode;
  showPanelBoxes: boolean;
  showBubbleNumbers: boolean;

  settings: AppSettings;
  glossary: GlossaryTerm[];

  isLoadingFiles: boolean;
  isBatchProcessing: boolean;
  statusMessage: string | null;

  // Initialization
  initApp: () => Promise<void>;
  setGlossaryFromSync: (terms: GlossaryTerm[]) => void;

  // Settings
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;

  // Media / Project
  loadMediaResult: (media: LoadedMediaResult) => Promise<void>;
  setActivePage: (pageId: string) => void;
  setSelectedBubble: (bubbleId: string | null) => void;
  setViewMode: (mode: CanvasViewMode) => void;
  setShowPanelBoxes: (show: boolean) => void;
  setShowBubbleNumbers: (show: boolean) => void;
  setStatusMessage: (msg: string | null) => void;

  // Bubble CRUD
  addManualBubble: (pageId: string, bbox: { x: number; y: number; width: number; height: number }) => void;
  updateBubble: (pageId: string, bubbleId: string, patch: Partial<Bubble>) => void;
  updateBubbleStyle: (pageId: string, bubbleId: string, stylePatch: Partial<BubbleStyle>) => void;
  deleteBubble: (pageId: string, bubbleId: string) => void;

  // AI Operations
  analyzePage: (pageId: string) => Promise<void>;
  analyzeAllPages: () => Promise<void>;
  retranslatePageWithGlossary: (pageId: string) => Promise<void>;

  // Glossary CRUD
  addGlossaryTerm: (term: Omit<GlossaryTerm, 'id' | 'createdAt'>) => Promise<void>;
  updateGlossaryTerm: (id: string, patch: Partial<GlossaryTerm>) => Promise<void>;
  deleteGlossaryTerm: (id: string) => Promise<void>;
  applyGlossaryToAllPagesLocally: () => void;

  // Project Save / Load
  serializeProject: () => string;
  restoreProject: (jsonStr: string) => void;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

async function persistGlossary(terms: GlossaryTerm[]): Promise<void> {
  if (window.electronAPI) {
    await window.electronAPI.saveGlossary(terms);
  } else {
    localStorage.setItem('cr_glossary', JSON.stringify(terms));
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  projectTitle: 'Yeni Çizgi Roman Projesi',
  pages: [],
  activePageId: null,
  selectedBubbleId: null,
  viewMode: 'translated',
  showPanelBoxes: false,
  showBubbleNumbers: true,

  settings: DEFAULT_SETTINGS,
  glossary: DEFAULT_GLOSSARY_TERMS,

  isLoadingFiles: false,
  isBatchProcessing: false,
  statusMessage: null,

  initApp: async () => {
    try {
      if (window.electronAPI) {
        const [savedSettings, savedGlossary] = await Promise.all([
          window.electronAPI.getSettings(),
          window.electronAPI.getGlossary(),
        ]);
        const glossary =
          savedGlossary && savedGlossary.length > 0 ? savedGlossary : DEFAULT_GLOSSARY_TERMS;
        if (!savedGlossary || savedGlossary.length === 0) {
          await window.electronAPI.saveGlossary(glossary);
        }
        set({
          settings: { ...DEFAULT_SETTINGS, ...savedSettings },
          glossary,
        });
      } else {
        const sRaw = localStorage.getItem('cr_settings');
        const gRaw = localStorage.getItem('cr_glossary');
        set({
          settings: sRaw ? { ...DEFAULT_SETTINGS, ...JSON.parse(sRaw) } : DEFAULT_SETTINGS,
          glossary: gRaw ? JSON.parse(gRaw) : DEFAULT_GLOSSARY_TERMS,
        });
      }
    } catch (err) {
      console.error('initApp failed:', err);
    }
  },

  setGlossaryFromSync: (terms) => {
    set({ glossary: terms });
    if (get().settings.autoApplyGlossary) {
      get().applyGlossaryToAllPagesLocally();
    }
  },

  updateSettings: async (partial) => {
    const next = { ...get().settings, ...partial };
    set({ settings: next });
    if (window.electronAPI) {
      await window.electronAPI.saveSettings(next);
    } else {
      localStorage.setItem('cr_settings', JSON.stringify(next));
    }
  },

  loadMediaResult: async (media) => {
    set({ isLoadingFiles: true, statusMessage: 'Sayfalar yükleniyor...' });
    try {
      let rawImages: { name: string; dataUrl: string; width?: number; height?: number }[] = [];

      if (media.type === 'pdf' && media.pdfBase64) {
        set({ statusMessage: 'PDF sayfaları yüksek çözünürlüğe dönüştürülüyor...' });
        rawImages = await renderPdfBase64ToImages(media.pdfBase64);
      } else if (media.images) {
        rawImages = media.images;
      }

      const loadedPages: ComicPage[] = [];
      for (let i = 0; i < rawImages.length; i++) {
        const item = rawImages[i];
        let width = item.width ?? 0;
        let height = item.height ?? 0;
        if (!width || !height) {
          const dims = await loadImageDimensions(item.dataUrl);
          width = dims.width;
          height = dims.height;
        }
        loadedPages.push({
          id: makeId('page'),
          pageNumber: i + 1,
          name: item.name,
          imageDataUrl: item.dataUrl,
          width,
          height,
          panels: [],
          bubbles: [],
          status: 'idle',
        });
      }

      set({
        projectTitle: media.title || 'Çizgi Roman Projesi',
        pages: loadedPages,
        activePageId: loadedPages[0]?.id ?? null,
        selectedBubbleId: null,
        isLoadingFiles: false,
        statusMessage: `${loadedPages.length} sayfa yüklendi.`,
      });
    } catch (err) {
      set({
        isLoadingFiles: false,
        statusMessage: `Yükleme hatası: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  },

  setActivePage: (pageId) => set({ activePageId: pageId, selectedBubbleId: null }),
  setSelectedBubble: (bubbleId) => set({ selectedBubbleId: bubbleId }),
  setViewMode: (mode) => set({ viewMode: mode }),
  setShowPanelBoxes: (show) => set({ showPanelBoxes: show }),
  setShowBubbleNumbers: (show) => set({ showBubbleNumbers: show }),
  setStatusMessage: (msg) => set({ statusMessage: msg }),

  addManualBubble: (pageId, bbox) => {
    const { pages, settings } = get();
    const target = pages.find((p) => p.id === pageId);
    if (!target) return;

    const maxPanel = target.bubbles.reduce((m, b) => Math.max(m, b.panelNumber), 1);
    const newBubble: Bubble = {
      id: makeId('bub'),
      pageNumber: target.pageNumber,
      panelNumber: maxPanel,
      bubbleIndex: target.bubbles.length + 1,
      type: 'speech',
      bbox,
      originalText: '',
      translatedText: 'Yeni balon metni',
      detectedTerms: [],
      style: createDefaultBubbleStyle('speech', settings.defaultFontFamily, settings.defaultUppercase),
      approved: false,
    };

    const updatedBubbles = normalizeBubbleNumbering([...target.bubbles, newBubble], target.pageNumber);
    set({
      pages: pages.map((p) => (p.id === pageId ? { ...p, bubbles: updatedBubbles } : p)),
      selectedBubbleId: newBubble.id,
    });
  },

  updateBubble: (pageId, bubbleId, patch) => {
    set((state) => ({
      pages: state.pages.map((p) => {
        if (p.id !== pageId) return p;
        const updated = p.bubbles.map((b) => (b.id === bubbleId ? { ...b, ...patch } : b));
        const shouldRenumber = patch.panelNumber !== undefined || patch.bubbleIndex !== undefined;
        return {
          ...p,
          bubbles: shouldRenumber ? normalizeBubbleNumbering(updated, p.pageNumber) : updated,
        };
      }),
    }));
  },

  updateBubbleStyle: (pageId, bubbleId, stylePatch) => {
    set((state) => ({
      pages: state.pages.map((p) => {
        if (p.id !== pageId) return p;
        return {
          ...p,
          bubbles: p.bubbles.map((b) =>
            b.id === bubbleId ? { ...b, style: { ...b.style, ...stylePatch } } : b
          ),
        };
      }),
    }));
  },

  deleteBubble: (pageId, bubbleId) => {
    set((state) => ({
      pages: state.pages.map((p) => {
        if (p.id !== pageId) return p;
        const filtered = p.bubbles.filter((b) => b.id !== bubbleId);
        return { ...p, bubbles: normalizeBubbleNumbering(filtered, p.pageNumber) };
      }),
      selectedBubbleId: state.selectedBubbleId === bubbleId ? null : state.selectedBubbleId,
    }));
  },

  analyzePage: async (pageId) => {
    const { pages, settings, glossary } = get();
    const page = pages.find((p) => p.id === pageId);
    if (!page) return;

    if (!window.electronAPI) {
      set({ statusMessage: 'AI analizi Electron masaüstü uygulamasında çalışır.' });
      return;
    }

    if (!settings.geminiApiKey.trim()) {
      set({ statusMessage: 'Lütfen önce Ayarlar penceresinden Gemini API anahtarınızı girin.' });
      return;
    }

    set({
      pages: pages.map((p) => (p.id === pageId ? { ...p, status: 'analyzing', error: undefined } : p)),
      statusMessage: `${page.pageNumber}. sayfa analiz ediliyor ve çevriliyor...`,
    });

    try {
      const result = await window.electronAPI.analyzePage({
        apiKey: settings.geminiApiKey,
        model: settings.model,
        imageDataUrl: page.imageDataUrl,
        pageNumber: page.pageNumber,
        universe: settings.universe,
        readingDirection: settings.readingDirection,
        glossary: glossary.map((g) => ({
          source: g.source,
          target: g.target,
          mode: g.mode,
          universe: g.universe,
          category: g.category,
          notes: g.notes,
        })),
      });

      // Load image once to sample accurate interior bubble colors
      const { img } = await loadImageDimensions(page.imageDataUrl);

      const panels = result.panels.map((pnl) => {
        const [ymin, xmin, ymax, xmax] = pnl.box_2d;
        return {
          panelNumber: pnl.panelNumber,
          bbox: {
            x: Math.max(0, xmin),
            y: Math.max(0, ymin),
            width: Math.max(10, xmax - xmin),
            height: Math.max(10, ymax - ymin),
          },
        };
      });

      // Collect new unknown special terms for the Glossary window
      const existingLower = new Set(get().glossary.map((g) => g.source.trim().toLowerCase()));
      const newPendingTerms: GlossaryTerm[] = [];

      const rawBubbles: Bubble[] = result.bubbles.map((b) => {
        const [ymin, xmin, ymax, xmax] = b.box_2d;
        const bbox = {
          x: Math.max(0, Math.min(990, xmin)),
          y: Math.max(0, Math.min(990, ymin)),
          width: Math.max(20, Math.min(1000 - xmin, xmax - xmin)),
          height: Math.max(16, Math.min(1000 - ymin, ymax - ymin)),
        };

        const style = createDefaultBubbleStyle(
          b.type,
          settings.defaultFontFamily,
          settings.defaultUppercase
        );
        if (style.maskEnabled) {
          style.fillColor = sampleBubbleBackgroundColor(img, bbox);
        }

        const termNames: string[] = [];
        for (const dt of b.detectedTerms || []) {
          const clean = dt.term?.trim();
          if (!clean) continue;
          termNames.push(clean);
          const lower = clean.toLowerCase();
          if (!existingLower.has(lower)) {
            existingLower.add(lower);
            newPendingTerms.push({
              id: makeId('term'),
              source: clean,
              target: clean,
              mode: 'pending',
              universe: settings.universe,
              category: dt.category || 'other',
              notes: `${page.pageNumber}. sayfada otomatik tespit edildi.`,
              createdAt: Date.now(),
            });
          }
        }

        const deterministicTranslation = applyGlossaryRulesToText(b.translatedText, get().glossary);

        return {
          id: makeId('bub'),
          pageNumber: page.pageNumber,
          panelNumber: Math.max(1, b.panelNumber || 1),
          bubbleIndex: Math.max(1, b.bubbleIndex || 1),
          type: b.type,
          bbox,
          originalText: b.originalText,
          translatedText: deterministicTranslation,
          detectedTerms: termNames,
          style,
          approved: false,
        };
      });

      const normalizedBubbles = normalizeBubbleNumbering(rawBubbles, page.pageNumber);

      if (newPendingTerms.length > 0) {
        const updatedGlossary = [...newPendingTerms, ...get().glossary];
        set({ glossary: updatedGlossary });
        await persistGlossary(updatedGlossary);
      }

      set((state) => ({
        pages: state.pages.map((p) =>
          p.id === pageId
            ? { ...p, panels, bubbles: normalizedBubbles, status: 'done', error: undefined }
            : p
        ),
        statusMessage:
          newPendingTerms.length > 0
            ? `${page.pageNumber}. sayfa tamamlandı (${normalizedBubbles.length} balon, ${newPendingTerms.length} yeni özel terim yakalandı).`
            : `${page.pageNumber}. sayfa tamamlandı (${normalizedBubbles.length} balon).`,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set((state) => ({
        pages: state.pages.map((p) =>
          p.id === pageId ? { ...p, status: 'error', error: msg } : p
        ),
        statusMessage: `Hata (${page.pageNumber}. sayfa): ${msg}`,
      }));
    }
  },

  analyzeAllPages: async () => {
    const { pages } = get();
    if (pages.length === 0) return;
    set({ isBatchProcessing: true });
    for (const p of pages) {
      if (p.status !== 'done') {
        await get().analyzePage(p.id);
      }
    }
    set({ isBatchProcessing: false, statusMessage: 'Tüm sayfaların analizi tamamlandı.' });
  },

  retranslatePageWithGlossary: async (pageId) => {
    const { pages, settings, glossary } = get();
    const page = pages.find((p) => p.id === pageId);
    if (!page || page.bubbles.length === 0 || !window.electronAPI) return;

    set({
      pages: pages.map((p) => (p.id === pageId ? { ...p, status: 'translating' } : p)),
      statusMessage: `${page.pageNumber}. sayfa güncel sözlükle yeniden çevriliyor...`,
    });

    try {
      const res = await window.electronAPI.retranslateBubbles({
        apiKey: settings.geminiApiKey,
        model: settings.model,
        universe: settings.universe,
        glossary: glossary.map((g) => ({
          source: g.source,
          target: g.target,
          mode: g.mode,
          universe: g.universe,
          category: g.category,
          notes: g.notes,
        })),
        bubbles: page.bubbles.map((b) => ({
          id: b.id,
          type: b.type,
          originalText: b.originalText,
        })),
      });

      const map = new Map(res.map((r) => [r.id, r.translatedText]));
      set((state) => ({
        pages: state.pages.map((p) =>
          p.id === pageId
            ? {
                ...p,
                status: 'done',
                bubbles: p.bubbles.map((b) => ({
                  ...b,
                  translatedText: applyGlossaryRulesToText(
                    map.get(b.id) ?? b.translatedText,
                    glossary
                  ),
                })),
              }
            : p
        ),
        statusMessage: `${page.pageNumber}. sayfa güncel terimlerle yeniden çevrildi.`,
      }));
    } catch (err) {
      set((state) => ({
        pages: state.pages.map((p) => (p.id === pageId ? { ...p, status: 'done' } : p)),
        statusMessage: `Yeniden çeviri hatası: ${err instanceof Error ? err.message : String(err)}`,
      }));
    }
  },

  addGlossaryTerm: async (term) => {
    const newTerm: GlossaryTerm = {
      ...term,
      id: makeId('term'),
      createdAt: Date.now(),
    };
    const next = [newTerm, ...get().glossary];
    set({ glossary: next });
    await persistGlossary(next);
    if (get().settings.autoApplyGlossary) {
      get().applyGlossaryToAllPagesLocally();
    }
  },

  updateGlossaryTerm: async (id, patch) => {
    const next = get().glossary.map((t) => (t.id === id ? { ...t, ...patch } : t));
    set({ glossary: next });
    await persistGlossary(next);
    if (get().settings.autoApplyGlossary) {
      get().applyGlossaryToAllPagesLocally();
    }
  },

  deleteGlossaryTerm: async (id) => {
    const next = get().glossary.filter((t) => t.id !== id);
    set({ glossary: next });
    await persistGlossary(next);
  },

  applyGlossaryToAllPagesLocally: () => {
    const { glossary, pages } = get();
    set({
      pages: pages.map((p) => ({
        ...p,
        bubbles: p.bubbles.map((b) => ({
          ...b,
          translatedText: applyGlossaryRulesToText(b.translatedText, glossary),
        })),
      })),
    });
  },

  serializeProject: () => {
    const { projectTitle, pages, settings } = get();
    return JSON.stringify(
      {
        version: 1,
        projectTitle,
        universe: settings.universe,
        savedAt: Date.now(),
        pages,
      },
      null,
      2
    );
  },

  restoreProject: (jsonStr) => {
    const parsed = JSON.parse(jsonStr);
    if (!Array.isArray(parsed.pages)) {
      throw new Error('Geçersiz proje dosyası.');
    }
    set({
      projectTitle: parsed.projectTitle || 'Yüklenen Proje',
      pages: parsed.pages,
      activePageId: parsed.pages[0]?.id ?? null,
      selectedBubbleId: null,
      statusMessage: `Proje yüklendi (${parsed.pages.length} sayfa).`,
    });
  },
}));

export type { Universe, TermCategory, TermMode };
