import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  Check,
  Lock,
  Plus,
  Search,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  CATEGORY_LABELS,
  GlossaryTerm,
  TermCategory,
  TermMode,
  UNIVERSE_LABELS,
  Universe,
} from '../types/comic';

interface GlossaryWindowProps {
  standalone?: boolean;
  onClose?: () => void;
}

export const GlossaryWindow: React.FC<GlossaryWindowProps> = ({ standalone = false, onClose }) => {
  const { glossary, addGlossaryTerm, updateGlossaryTerm, deleteGlossaryTerm } = useAppStore();

  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'pending' | 'all' | 'marvel' | 'dc'>('all');

  // New term form state
  const [newSource, setNewSource] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newMode, setNewMode] = useState<TermMode>('translate');
  const [newUniverse, setNewUniverse] = useState<Universe>('marvel');
  const [newCategory, setNewCategory] = useState<TermCategory>('power_tech');

  const pendingCount = useMemo(
    () => glossary.filter((g) => g.mode === 'pending').length,
    [glossary]
  );

  const filteredTerms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return glossary.filter((item) => {
      if (filterTab === 'pending' && item.mode !== 'pending') return false;
      if (filterTab === 'marvel' && item.universe !== 'marvel') return false;
      if (filterTab === 'dc' && item.universe !== 'dc') return false;
      if (q) {
        return (
          item.source.toLowerCase().includes(q) ||
          item.target.toLowerCase().includes(q) ||
          (item.notes || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [glossary, filterTab, search]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const src = newSource.trim();
    if (!src) return;
    await addGlossaryTerm({
      source: src,
      target: newMode === 'keep' ? src : newTarget.trim() || src,
      mode: newMode,
      universe: newUniverse,
      category: newCategory,
    });
    setNewSource('');
    setNewTarget('');
  };

  return (
    <div
      className={`flex flex-col bg-slate-950 text-slate-100 ${
        standalone ? 'h-screen w-screen' : 'h-[82vh] w-full max-w-2xl rounded-2xl border border-slate-800 overflow-hidden shadow-2xl'
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
            <BookMarked className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-slate-100">Özel Terimler Sözlüğü</h1>
            <p className="text-[11px] text-slate-400">
              Burada belirlediğin kurallar tüm çevirilerde otomatik uygulanır.
            </p>
          </div>
        </div>
        {!standalone && onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Add New Term Form */}
      <form
        onSubmit={handleAdd}
        className="p-3 border-b border-slate-800 bg-slate-900/50 space-y-2 shrink-0"
      >
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={newSource}
            onChange={(e) => setNewSource(e.target.value)}
            placeholder="Orijinal terim (örn. Speed Force)"
            className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          />
          <input
            type="text"
            value={newMode === 'keep' ? newSource : newTarget}
            disabled={newMode === 'keep'}
            onChange={(e) => setNewTarget(e.target.value)}
            placeholder={
              newMode === 'keep' ? 'Olduğu gibi bırakılacak' : 'Türkçe karşılığı (örn. Hız Gücü)'
            }
            className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <select
              value={newMode}
              onChange={(e) => setNewMode(e.target.value as TermMode)}
              className="rounded-md bg-slate-950 border border-slate-800 px-2 py-1 text-[11px] text-slate-200"
            >
              <option value="translate">Şöyle Çevir</option>
              <option value="keep">Olduğu Gibi Bırak</option>
            </select>

            <select
              value={newUniverse}
              onChange={(e) => setNewUniverse(e.target.value as Universe)}
              className="rounded-md bg-slate-950 border border-slate-800 px-2 py-1 text-[11px] text-slate-200"
            >
              <option value="marvel">Marvel</option>
              <option value="dc">DC</option>
              <option value="general">Genel</option>
            </select>

            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as TermCategory)}
              className="rounded-md bg-slate-950 border border-slate-800 px-2 py-1 text-[11px] text-slate-200"
            >
              {(Object.keys(CATEGORY_LABELS) as TermCategory[]).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={!newSource.trim()}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Kural Ekle</span>
          </button>
        </div>
      </form>

      {/* Tabs & Search */}
      <div className="px-3 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-950 shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setFilterTab('pending')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition flex items-center gap-1 ${
              filterTab === 'pending'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <span>Onay Bekleyen</span>
            {pendingCount > 0 && (
              <span
                className={`px-1.5 rounded-full text-[10px] font-bold ${
                  filterTab === 'pending'
                    ? 'bg-slate-950 text-amber-400'
                    : 'bg-amber-500 text-slate-950'
                }`}
              >
                {pendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setFilterTab('all')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
              filterTab === 'all'
                ? 'bg-slate-700 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            Tümü ({glossary.length})
          </button>
          <button
            onClick={() => setFilterTab('marvel')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
              filterTab === 'marvel'
                ? 'bg-red-600/80 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            Marvel
          </button>
          <button
            onClick={() => setFilterTab('dc')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
              filterTab === 'dc'
                ? 'bg-blue-600/80 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            DC
          </button>
        </div>

        <div className="relative flex-1 min-w-[140px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Terim ara..."
            className="w-full rounded-lg bg-slate-900 border border-slate-800 pl-8 pr-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-slate-600"
          />
        </div>
      </div>

      {/* Term List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filteredTerms.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            {filterTab === 'pending'
              ? 'Onay bekleyen yeni özel terim yok. Sayfa okuttuğunuzda yeni terimler buraya düşer.'
              : 'Eşleşen terim bulunamadı.'}
          </div>
        ) : (
          filteredTerms.map((term) => (
            <GlossaryTermRow
              key={term.id}
              term={term}
              onUpdate={(patch) => updateGlossaryTerm(term.id, patch)}
              onDelete={() => deleteGlossaryTerm(term.id)}
            />
          ))
        )}
      </div>
    </div>
  );
};

interface GlossaryTermRowProps {
  term: GlossaryTerm;
  onUpdate: (patch: Partial<GlossaryTerm>) => Promise<void>;
  onDelete: () => Promise<void>;
}

const GlossaryTermRow: React.FC<GlossaryTermRowProps> = ({ term, onUpdate, onDelete }) => {
  const [draftTarget, setDraftTarget] = useState(term.target);

  const isPending = term.mode === 'pending';
  const isKeep = term.mode === 'keep';

  return (
    <div
      className={`rounded-xl border p-2.5 transition ${
        isPending
          ? 'border-amber-500/60 bg-amber-500/5'
          : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {isPending && <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
          <span className="font-semibold text-xs text-slate-100 truncate">{term.source}</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
              term.universe === 'marvel'
                ? 'bg-red-500/20 text-red-300'
                : term.universe === 'dc'
                  ? 'bg-blue-500/20 text-blue-300'
                  : 'bg-slate-800 text-slate-400'
            }`}
          >
            {UNIVERSE_LABELS[term.universe]}
          </span>
          <span className="text-[10px] text-slate-500">{CATEGORY_LABELS[term.category]}</span>
        </div>

        <button
          onClick={onDelete}
          className="p-1 text-slate-500 hover:text-rose-400 transition"
          title="Terimi Sil"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={isKeep ? term.source : draftTarget}
          disabled={isKeep}
          onChange={(e) => setDraftTarget(e.target.value)}
          placeholder="Türkçe çevirisi..."
          className="flex-1 rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
        />

        <button
          onClick={() =>
            onUpdate({
              mode: 'translate',
              target: draftTarget.trim() || term.source,
            })
          }
          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
            term.mode === 'translate'
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-800 hover:bg-emerald-600/80 text-slate-200'
          }`}
          title="Her gördüğünde yazdığın şekilde çevir"
        >
          <Check className="w-3 h-3" />
          <span>Böyle Çevir</span>
        </button>

        <button
          onClick={() =>
            onUpdate({
              mode: 'keep',
              target: term.source,
            })
          }
          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
            isKeep
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800 hover:bg-indigo-600/80 text-slate-200'
          }`}
          title="Bu özel terimi çevirme, orijinal bırak"
        >
          <Lock className="w-3 h-3" />
          <span>Çevirme</span>
        </button>
      </div>

      {term.notes && <p className="mt-1.5 text-[10px] text-slate-500">{term.notes}</p>}
    </div>
  );
};
