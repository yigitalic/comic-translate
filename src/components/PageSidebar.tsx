import React from 'react';
import { CheckCircle2, AlertCircle, Loader2, Image as ImageIcon } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export const PageSidebar: React.FC = () => {
  const { pages, activePageId, setActivePage } = useAppStore();

  return (
    <aside className="w-44 border-r border-slate-800 bg-slate-900/60 flex flex-col shrink-0">
      <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Sayfalar
        </span>
        <span className="text-[11px] text-slate-500">{pages.length}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {pages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-3 py-10 text-slate-500">
            <ImageIcon className="w-7 h-7 mb-2 opacity-50" />
            <p className="text-xs">Henüz sayfa yok. Yukarıdan dosya veya klasör açın.</p>
          </div>
        ) : (
          pages.map((page) => {
            const isActive = page.id === activePageId;
            return (
              <button
                key={page.id}
                onClick={() => setActivePage(page.id)}
                className={`w-full text-left rounded-lg p-1.5 border transition group ${
                  isActive
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
                }`}
              >
                <div className="relative aspect-[2/3] w-full rounded overflow-hidden bg-slate-950 mb-1.5">
                  <img
                    src={page.imageDataUrl}
                    alt={page.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[10px] font-bold text-slate-100">
                    #{page.pageNumber}
                  </div>
                  <div className="absolute top-1 right-1">
                    {page.status === 'analyzing' || page.status === 'translating' ? (
                      <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin drop-shadow" />
                    ) : page.status === 'done' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 drop-shadow" />
                    ) : page.status === 'error' ? (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-400 drop-shadow" />
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] px-0.5">
                  <span className="truncate text-slate-300 max-w-[90px]" title={page.name}>
                    Sayfa {page.pageNumber}
                  </span>
                  <span className="text-slate-500 font-mono">
                    {page.bubbles.length > 0 ? `${page.bubbles.length}b` : '—'}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
};
