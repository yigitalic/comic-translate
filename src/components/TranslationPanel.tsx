import React from 'react';
import {
  RefreshCw,
  Trash2,
  BookMarked,
  SlidersHorizontal,
  Sparkles,
  Check,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { BUBBLE_TYPE_LABELS, BubbleType } from '../types/comic';
import { formatBubbleCode } from '../utils/numbering';

interface TranslationPanelProps {
  onOpenGlossaryFallback: () => void;
}

const FONT_OPTIONS = [
  'Comic Neue',
  'Patrick Hand',
  'Bangers',
  'Inter',
  'Comic Sans MS',
  'Arial',
];

export const TranslationPanel: React.FC<TranslationPanelProps> = ({
  onOpenGlossaryFallback,
}) => {
  const {
    pages,
    activePageId,
    selectedBubbleId,
    settings,
    setSelectedBubble,
    updateBubble,
    updateBubbleStyle,
    deleteBubble,
    retranslatePageWithGlossary,
  } = useAppStore();

  const activePage = pages.find((p) => p.id === activePageId);

  const handleOpenGlossary = async () => {
    if (window.electronAPI) {
      await window.electronAPI.openGlossaryWindow();
    } else {
      onOpenGlossaryFallback();
    }
  };

  if (!activePage) {
    return (
      <aside className="w-[410px] border-l border-slate-800 bg-slate-900/60 flex items-center justify-center p-6 text-center text-slate-500 shrink-0">
        <p className="text-xs">Panel ve balon çeviri listesi sayfa yüklendiğinde burada görünür.</p>
      </aside>
    );
  }

  const panelCounts = new Map<number, number>();
  for (const b of activePage.bubbles) {
    panelCounts.set(b.panelNumber, (panelCounts.get(b.panelNumber) ?? 0) + 1);
  }

  return (
    <aside className="w-[410px] border-l border-slate-800 bg-slate-900/70 flex flex-col shrink-0">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Sayfa {activePage.pageNumber} • Balonlar ({activePage.bubbles.length})
          </h3>
        </div>
        {activePage.bubbles.length > 0 && (
          <button
            onClick={() => retranslatePageWithGlossary(activePage.id)}
            disabled={activePage.status === 'translating' || activePage.status === 'analyzing'}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] text-amber-300 font-medium transition disabled:opacity-40"
            title="Sözlük kurallarındaki değişikliklere göre bu sayfanın balonlarını yeniden çevir"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Sözlükle Yenile</span>
          </button>
        )}
      </div>

      {/* Bubble List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {activePage.bubbles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-slate-400">
            <Sparkles className="w-6 h-6 mx-auto mb-2 text-amber-400/70" />
            <p className="text-xs leading-relaxed">
              Bu sayfada henüz okunmuş balon yok. Yukarıdan{' '}
              <strong className="text-amber-300">Sayfayı Oku & Çevir</strong> butonuna basın veya
              tuvalden <strong>+ Balon Çiz</strong> ile elle ekleyin.
            </p>
          </div>
        ) : (
          activePage.bubbles.map((bubble) => {
            const isSelected = bubble.id === selectedBubbleId;
            const code = formatBubbleCode(
              bubble,
              settings.numberingFormat,
              panelCounts.get(bubble.panelNumber)
            );

            return (
              <div
                key={bubble.id}
                onClick={() => setSelectedBubble(bubble.id)}
                className={`rounded-xl border p-3 transition cursor-pointer ${
                  isSelected
                    ? 'border-amber-500 bg-slate-900 shadow-lg shadow-amber-500/5'
                    : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                }`}
              >
                {/* Card top row: Number badge, panel number input, type select, actions */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-md text-xs font-bold font-mono ${
                        isSelected
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-amber-400'
                      }`}
                    >
                      {code}
                    </span>

                    <select
                      value={bubble.type}
                      onChange={(e) =>
                        updateBubble(activePage.id, bubble.id, {
                          type: e.target.value as BubbleType,
                        })
                      }
                      onClick={(e) => e.stopPropagation()}
                      className="bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-[11px] text-slate-300 focus:outline-none focus:border-amber-500"
                    >
                      {(Object.keys(BUBBLE_TYPE_LABELS) as BubbleType[]).map((t) => (
                        <option key={t} value={t}>
                          {BUBBLE_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>

                    <label
                      className="flex items-center gap-1 text-[11px] text-slate-400 ml-1"
                      onClick={(e) => e.stopPropagation()}
                      title="Panel Numarası"
                    >
                      P:
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={bubble.panelNumber}
                        onChange={(e) =>
                          updateBubble(activePage.id, bubble.id, {
                            panelNumber: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-10 bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-[11px] text-slate-200 text-center"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateBubble(activePage.id, bubble.id, { approved: !bubble.approved });
                      }}
                      className={`p-1 rounded transition ${
                        bubble.approved
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'text-slate-500 hover:text-slate-300'
                      }`}
                      title="Onaylandı olarak işaretle"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteBubble(activePage.id, bubble.id);
                      }}
                      className="p-1 rounded text-slate-500 hover:text-rose-400 transition"
                      title="Balonu Sil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Original English Text */}
                <div className="mb-2">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-0.5">
                    Orijinal
                  </div>
                  <textarea
                    value={bubble.originalText}
                    onChange={(e) =>
                      updateBubble(activePage.id, bubble.id, { originalText: e.target.value })
                    }
                    onClick={(e) => e.stopPropagation()}
                    rows={2}
                    placeholder="Orijinal metin..."
                    className="w-full rounded-lg bg-slate-950/70 border border-slate-800/80 px-2.5 py-1.5 text-xs text-slate-400 resize-none focus:outline-none focus:border-slate-600"
                  />
                </div>

                {/* Translated Turkish Text */}
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-amber-400/80 mb-0.5">
                    Türkçe Çeviri (Balona Yazılır)
                  </div>
                  <textarea
                    value={bubble.translatedText}
                    onChange={(e) =>
                      updateBubble(activePage.id, bubble.id, { translatedText: e.target.value })
                    }
                    onClick={(e) => e.stopPropagation()}
                    rows={2}
                    placeholder="Türkçe çeviri..."
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 resize-y focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Detected Special Terms Badges */}
                {bubble.detectedTerms.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    {bubble.detectedTerms.map((term) => (
                      <button
                        key={term}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenGlossary();
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/35 text-[10px] text-indigo-300 hover:bg-indigo-500/30 transition"
                        title="Bu özel terimi Terimler Penceresinde yönet"
                      >
                        <BookMarked className="w-2.5 h-2.5" />
                        <span>{term}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Expanded Typesetting Style Controls for Selected Bubble */}
                {isSelected && (
                  <div
                    className="mt-3 pt-2.5 border-t border-slate-800 space-y-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                      <SlidersHorizontal className="w-3 h-3 text-amber-400" />
                      <span>Balon Doldurma & Stil Ayarları</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <select
                        value={bubble.style.fontFamily}
                        onChange={(e) =>
                          updateBubbleStyle(activePage.id, bubble.id, {
                            fontFamily: e.target.value,
                          })
                        }
                        className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded px-2 py-1">
                        <span className="text-[11px] text-slate-400">Punto:</span>
                        <input
                          type="number"
                          min={0}
                          max={72}
                          value={bubble.style.fontSize}
                          onChange={(e) =>
                            updateBubbleStyle(activePage.id, bubble.id, {
                              fontSize: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-12 bg-transparent text-xs text-slate-100 focus:outline-none"
                          title="0 = Otomatik sığdır"
                        />
                        <span className="text-[10px] text-slate-500">
                          {bubble.style.fontSize === 0 ? 'Oto' : 'px'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={bubble.style.maskEnabled}
                          onChange={(e) =>
                            updateBubbleStyle(activePage.id, bubble.id, {
                              maskEnabled: e.target.checked,
                            })
                          }
                          className="accent-amber-500"
                        />
                        <span>Balonu Temizle</span>
                      </label>

                      <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={bubble.style.uppercase}
                          onChange={(e) =>
                            updateBubbleStyle(activePage.id, bubble.id, {
                              uppercase: e.target.checked,
                            })
                          }
                          className="accent-amber-500"
                        />
                        <span>BÜYÜK HARF</span>
                      </label>

                      <select
                        value={bubble.style.shape}
                        onChange={(e) =>
                          updateBubbleStyle(activePage.id, bubble.id, {
                            shape: e.target.value as 'ellipse' | 'rect',
                          })
                        }
                        className="bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-[11px] text-slate-300"
                      >
                        <option value="ellipse">Oval Balon</option>
                        <option value="rect">Kutu</option>
                      </select>

                      <label className="flex items-center gap-1 text-slate-400">
                        <span>Dolgu</span>
                        <input
                          type="color"
                          value={bubble.style.fillColor}
                          onChange={(e) =>
                            updateBubbleStyle(activePage.id, bubble.id, {
                              fillColor: e.target.value,
                            })
                          }
                          className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                        />
                      </label>

                      <label className="flex items-center gap-1 text-slate-400">
                        <span>Yazı</span>
                        <input
                          type="color"
                          value={bubble.style.textColor}
                          onChange={(e) =>
                            updateBubbleStyle(activePage.id, bubble.id, {
                              textColor: e.target.value,
                            })
                          }
                          className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
