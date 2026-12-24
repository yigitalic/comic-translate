import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Save, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { NumberingFormat } from '../types/comic';

interface SettingsModalProps {
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose }) => {
  const { settings, updateSettings } = useAppStore();
  const [apiKey, setApiKey] = useState(settings.geminiApiKey);
  const [model, setModel] = useState(settings.model);
  const [numberingFormat, setNumberingFormat] = useState<NumberingFormat>(settings.numberingFormat);
  const [readingDirection, setReadingDirection] = useState<'ltr' | 'rtl'>(settings.readingDirection);
  const [defaultFontFamily, setDefaultFontFamily] = useState(settings.defaultFontFamily);
  const [defaultUppercase, setDefaultUppercase] = useState(settings.defaultUppercase);
  const [autoApplyGlossary, setAutoApplyGlossary] = useState(settings.autoApplyGlossary);
  const [showKey, setShowKey] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      geminiApiKey: apiKey.trim(),
      model,
      numberingFormat,
      readingDirection,
      defaultFontFamily,
      defaultUppercase,
      autoApplyGlossary,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">Uygulama Ayarları</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* API Key */}
          <div>
            <label className="block text-slate-300 font-medium mb-1.5 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>Google Gemini API Anahtarı</span>
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIzaSy... veya AQ...."
                className="w-full rounded-lg bg-slate-950 border border-slate-800 pl-3 pr-9 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Hem Google AI Studio (AIzaSy...) hem Vertex AI Express (AQ....) anahtarları otomatik tanınır ve yerel saklanır.
            </p>
          </div>

          {/* Model */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Gemini Modeli</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-2 text-xs text-slate-100"
              >
                <option value="gemini-3.8-flash">gemini-3.8-flash (Hızlı & Önerilen)</option>
                <option value="gemini-flash-latest">gemini-flash-latest (Her Zaman Güncel Flash)</option>
                <option value="gemini-pro-latest">gemini-pro-latest (En Yüksek Kalite)</option>
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Ekonomik)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Okuma Yönü</label>
              <select
                value={readingDirection}
                onChange={(e) => setReadingDirection(e.target.value as 'ltr' | 'rtl')}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-2 text-xs text-slate-100"
              >
                <option value="ltr">Soldan Sağa (Marvel / DC)</option>
                <option value="rtl">Sağdan Sola (Manga)</option>
              </select>
            </div>
          </div>

          {/* Numbering & Font */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Numaralandırma Formatı</label>
              <select
                value={numberingFormat}
                onChange={(e) => setNumberingFormat(e.target.value as NumberingFormat)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-2 text-xs text-slate-100"
              >
                <option value="short">Kısa (7.9.1)</option>
                <option value="full">Tam Kod (S07-P09-B01)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Varsayılan Balon Fontu</label>
              <select
                value={defaultFontFamily}
                onChange={(e) => setDefaultFontFamily(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-2 text-xs text-slate-100"
              >
                <option value="Comic Neue">Comic Neue (TR Uyumlu)</option>
                <option value="Patrick Hand">Patrick Hand (El Yazısı)</option>
                <option value="Bangers">Bangers (Vurgulu)</option>
                <option value="Inter">Inter (Temiz Sans)</option>
              </select>
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={defaultUppercase}
                onChange={(e) => setDefaultUppercase(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Konuşma balonlarını çizgi roman standardında BÜYÜK HARF yaz</span>
            </label>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoApplyGlossary}
                onChange={(e) => setAutoApplyGlossary(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Terimler penceresinde kural değiştiğinde açık sayfalara anında uygula</span>
            </label>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/60 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
          >
            İptal
          </button>
          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Kaydet</span>
          </button>
        </div>
      </form>
    </div>
  );
};
