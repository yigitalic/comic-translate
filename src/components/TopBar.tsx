import React from 'react';
import {
  BookMarked,
  Download,
  FolderOpen,
  FilePlus2,
  Loader2,
  Save,
  Settings,
  Sparkles,
  Layers,
  FolderArchive,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { UNIVERSE_LABELS, Universe } from '../types/comic';

interface TopBarProps {
  onOpenSettings: () => void;
  onOpenExport: () => void;
  onOpenGlossaryFallback: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  onOpenSettings,
  onOpenExport,
  onOpenGlossaryFallback,
}) => {
  const {
    projectTitle,
    pages,
    activePageId,
    settings,
    glossary,
    isLoadingFiles,
    isBatchProcessing,
    loadMediaResult,
    updateSettings,
    analyzePage,
    analyzeAllPages,
    serializeProject,
    restoreProject,
    setStatusMessage,
  } = useAppStore();

  const activePage = pages.find((p) => p.id === activePageId);
  const pendingTermsCount = glossary.filter((g) => g.mode === 'pending').length;

  const handleOpenFiles = async () => {
    if (!window.electronAPI) return;
    const res = await window.electronAPI.openFiles();
    if (res) await loadMediaResult(res);
  };

  const handleOpenFolder = async () => {
    if (!window.electronAPI) return;
    const res = await window.electronAPI.openFolder();
    if (res) await loadMediaResult(res);
  };

  const handleSaveProject = async () => {
    if (!window.electronAPI || pages.length === 0) return;
    const res = await window.electronAPI.saveProject(projectTitle, serializeProject());
    if (res.success) {
      setStatusMessage(`Proje kaydedildi: ${res.outputPath}`);
    }
  };

  const handleLoadProject = async () => {
    if (!window.electronAPI) return;
    const content = await window.electronAPI.loadProject();
    if (content) {
      try {
        restoreProject(content);
      } catch (err) {
        setStatusMessage(`Proje açma hatası: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };

  const handleOpenGlossary = async () => {
    if (window.electronAPI) {
      await window.electronAPI.openGlossaryWindow();
    } else {
      onOpenGlossaryFallback();
    }
  };

  const isAnalyzingActive = activePage?.status === 'analyzing' || activePage?.status === 'translating';

  return (
    <header className="h-14 border-b border-slate-800 bg-slate-900/95 px-3 flex items-center justify-between gap-2 select-none shrink-0">
      {/* Left: Brand & File actions */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-2 pr-2 border-r border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold text-sm">
            ÇR
          </div>
          <div className="hidden xl:block leading-tight">
            <div className="text-sm font-semibold text-slate-100 truncate max-w-[170px]">
              {projectTitle}
            </div>
            <div className="text-[11px] text-slate-400">
              {pages.length > 0 ? `${pages.length} sayfa` : 'Dosya bekleniyor'}
            </div>
          </div>
        </div>

        <button
          onClick={handleOpenFiles}
          disabled={isLoadingFiles}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition disabled:opacity-50"
          title="CBZ, CBR, PDF veya Görsel Seç"
        >
          <FilePlus2 className="w-3.5 h-3.5 text-amber-400" />
          <span>Dosya Aç</span>
        </button>

        <button
          onClick={handleOpenFolder}
          disabled={isLoadingFiles}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition disabled:opacity-50"
          title="Görsel Klasörü Aç"
        >
          <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden md:inline">Klasör</span>
        </button>

        <button
          onClick={handleLoadProject}
          className="p-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-slate-300 transition"
          title="Kayıtlı Proje Aç (.crproj)"
        >
          <FolderArchive className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={handleSaveProject}
          disabled={pages.length === 0}
          className="p-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-slate-300 transition disabled:opacity-40"
          title="Projeyi Kaydet (.crproj)"
        >
          <Save className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Center: Universe + AI Translate Actions */}
      <div className="flex items-center gap-2">
        <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800">
          {(['marvel', 'dc', 'general'] as Universe[]).map((u) => (
            <button
              key={u}
              onClick={() => updateSettings({ universe: u })}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                settings.universe === u
                  ? u === 'marvel'
                    ? 'bg-red-600/90 text-white'
                    : u === 'dc'
                      ? 'bg-blue-600/90 text-white'
                      : 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {UNIVERSE_LABELS[u]}
            </button>
          ))}
        </div>

        <button
          onClick={() => activePage && analyzePage(activePage.id)}
          disabled={!activePage || isAnalyzingActive || isBatchProcessing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition disabled:opacity-40"
        >
          {isAnalyzingActive ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>Sayfayı Oku & Çevir</span>
        </button>

        <button
          onClick={() => analyzeAllPages()}
          disabled={pages.length === 0 || isBatchProcessing}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition disabled:opacity-40"
          title="Henüz çevrilmemiş tüm sayfaları sırayla analiz et ve çevir"
        >
          {isBatchProcessing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
          ) : (
            <Layers className="w-3.5 h-3.5 text-amber-400" />
          )}
          <span className="hidden lg:inline">Tümünü Çevir</span>
        </button>
      </div>

      {/* Right: Glossary Window, Export, Settings */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleOpenGlossary}
          className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-500/40 text-indigo-200 text-xs font-medium transition"
          title="Özel Terimler Sözlüğünü Ayrı Pencerede Aç"
        >
          <BookMarked className="w-3.5 h-3.5 text-indigo-400" />
          <span>Terimler</span>
          {pendingTermsCount > 0 && (
            <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold">
              {pendingTermsCount}
            </span>
          )}
        </button>

        <button
          onClick={onOpenExport}
          disabled={pages.length === 0}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 text-xs font-medium transition disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden md:inline">Dışa Aktar</span>
        </button>

        <button
          onClick={onOpenSettings}
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition relative"
          title="Ayarlar (API Anahtarı, Font, Numaralandırma)"
        >
          <Settings className="w-4 h-4" />
          {!settings.geminiApiKey && (
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 border border-slate-900" />
          )}
        </button>
      </div>
    </header>
  );
};
