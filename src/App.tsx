import React, { useEffect, useState } from 'react';
import { useAppStore } from './store/useAppStore';
import { TopBar } from './components/TopBar';
import { PageSidebar } from './components/PageSidebar';
import { ComicCanvas } from './components/ComicCanvas';
import { TranslationPanel } from './components/TranslationPanel';
import { GlossaryWindow } from './components/GlossaryWindow';
import { SettingsModal } from './components/SettingsModal';
import { ExportModal } from './components/ExportModal';

export const App: React.FC = () => {
  const { initApp, setGlossaryFromSync, statusMessage, setStatusMessage } = useAppStore();
  const [showSettings, setShowSettings] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showGlossaryModal, setShowGlossaryModal] = useState(false);

  const isGlossaryStandalone = window.location.hash === '#/glossary';

  useEffect(() => {
    initApp();
    if (window.electronAPI) {
      const unsubscribe = window.electronAPI.onGlossaryUpdated((terms) => {
        setGlossaryFromSync(terms);
      });
      return unsubscribe;
    }
  }, [initApp, setGlossaryFromSync]);

  if (isGlossaryStandalone) {
    return <GlossaryWindow standalone />;
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <TopBar
        onOpenSettings={() => setShowSettings(true)}
        onOpenExport={() => setShowExport(true)}
        onOpenGlossaryFallback={() => setShowGlossaryModal(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <PageSidebar />
        <ComicCanvas />
        <TranslationPanel onOpenGlossaryFallback={() => setShowGlossaryModal(true)} />
      </div>

      {/* Bottom Status Bar */}
      <footer className="h-7 border-t border-slate-800 bg-slate-900/90 px-3 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
        <div className="truncate">{statusMessage || 'Hazır — Çizgi roman dosyası yükleyebilirsiniz.'}</div>
        {statusMessage && (
          <button
            onClick={() => setStatusMessage(null)}
            className="text-slate-500 hover:text-slate-300 ml-2"
          >
            Temizle
          </button>
        )}
      </footer>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      {showExport && <ExportModal onClose={() => setShowExport(false)} />}
      {showGlossaryModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <GlossaryWindow onClose={() => setShowGlossaryModal(false)} />
        </div>
      )}
    </div>
  );
};

export default App;
