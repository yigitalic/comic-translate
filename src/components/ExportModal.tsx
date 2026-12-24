import React, { useState } from 'react';
import { Download, FileArchive, FileText, FolderDown, Loader2, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { loadImageDimensions } from '../utils/pdfLoader';
import { renderTranslatedPageToDataUrl } from '../utils/typesetting';
import { formatBubbleCode } from '../utils/numbering';
import { BUBBLE_TYPE_LABELS } from '../types/comic';

interface ExportModalProps {
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ onClose }) => {
  const { pages, projectTitle, settings, setStatusMessage } = useAppStore();
  const [imageFormat, setImageFormat] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [isExporting, setIsExporting] = useState(false);

  const renderAllPages = async (): Promise<{ name: string; dataUrl: string }[]> => {
    const rendered: { name: string; dataUrl: string }[] = [];
    for (const page of pages) {
      const { img } = await loadImageDimensions(page.imageDataUrl);
      const dataUrl = renderTranslatedPageToDataUrl(img, page.bubbles, imageFormat);
      rendered.push({ name: page.name, dataUrl });
    }
    return rendered;
  };

  const handleExport = async (mode: 'folder' | 'cbz' | 'pdf' | 'txt') => {
    if (!window.electronAPI) return;
    setIsExporting(true);
    try {
      if (mode === 'txt') {
        const lines: string[] = [`# ${projectTitle}`, ''];
        for (const page of pages) {
          lines.push(`=== SAYFA ${page.pageNumber} (${page.name}) ===`);
          const panelCounts = new Map<number, number>();
          for (const b of page.bubbles) {
            panelCounts.set(b.panelNumber, (panelCounts.get(b.panelNumber) ?? 0) + 1);
          }
          for (const b of page.bubbles) {
            const code = formatBubbleCode(
              b,
              settings.numberingFormat,
              panelCounts.get(b.panelNumber)
            );
            lines.push(`${code} [${BUBBLE_TYPE_LABELS[b.type]}]: ${b.translatedText}`);
          }
          lines.push('');
        }
        const res = await window.electronAPI.exportScript(projectTitle, lines.join('\n'));
        if (res.success) {
          setStatusMessage(`Çeviri metni kaydedildi: ${res.outputPath}`);
          onClose();
        }
        return;
      }

      const rendered = await renderAllPages();
      let res: { success: boolean; outputPath?: string } = { success: false };

      if (mode === 'folder') {
        res = await window.electronAPI.exportImages(rendered);
      } else if (mode === 'cbz') {
        res = await window.electronAPI.exportCbz(projectTitle, rendered);
      } else if (mode === 'pdf') {
        res = await window.electronAPI.exportPdf(projectTitle, rendered);
      }

      if (res.success) {
        setStatusMessage(`Dışa aktarma tamamlandı: ${res.outputPath}`);
        onClose();
      }
    } catch (err) {
      setStatusMessage(`Dışa aktarma hatası: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">Çeviriyi Dışa Aktar</h2>
          <button
            onClick={onClose}
            disabled={isExporting}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between text-xs bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
            <span className="text-slate-400">Görsel Kalitesi / Formatı</span>
            <select
              value={imageFormat}
              onChange={(e) => setImageFormat(e.target.value as 'image/png' | 'image/jpeg')}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
            >
              <option value="image/png">PNG (Kayıpsız)</option>
              <option value="image/jpeg">JPG (Daha Küçük Boyut)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <button
              onClick={() => handleExport('folder')}
              disabled={isExporting}
              className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-left transition disabled:opacity-50"
            >
              <FolderDown className="w-5 h-5 text-sky-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-100">Görsel Klasörü (PNG / JPG)</div>
                <div className="text-[11px] text-slate-400">
                  Tüm çevrilmiş ve balonlanmış sayfaları sırayla klasöre kaydeder.
                </div>
              </div>
            </button>

            <button
              onClick={() => handleExport('cbz')}
              disabled={isExporting}
              className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-left transition disabled:opacity-50"
            >
              <FileArchive className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-100">CBZ Çizgi Roman Arşivi</div>
                <div className="text-[11px] text-slate-400">
                  Çizgi roman okuyucularda doğrudan açılabilen .cbz paketi üretir.
                </div>
              </div>
            </button>

            <button
              onClick={() => handleExport('pdf')}
              disabled={isExporting}
              className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-left transition disabled:opacity-50"
            >
              <Download className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-100">PDF Belgesi</div>
                <div className="text-[11px] text-slate-400">
                  Tüm çevrilmiş sayfaları tek bir PDF dosyasında birleştirir.
                </div>
              </div>
            </button>

            <button
              onClick={() => handleExport('txt')}
              disabled={isExporting}
              className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-left transition disabled:opacity-50"
            >
              <FileText className="w-5 h-5 text-indigo-400 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Numaralı Çeviri Metni (.txt)
                </div>
                <div className="text-[11px] text-slate-400">
                  Panel ve balon numaralarıyla (7.9.1) sade çeviri senaryosu çıkarır.
                </div>
              </div>
            </button>
          </div>

          {isExporting && (
            <div className="flex items-center justify-center gap-2 text-xs text-amber-400 py-1">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Sayfalar yüksek çözünürlükte işleniyor...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
