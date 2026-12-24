import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  Hash,
  LayoutGrid,
  PlusSquare,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { formatBubbleCode } from '../utils/numbering';
import { layoutTextInBubble } from '../utils/typesetting';
import { Bubble } from '../types/comic';

interface DragState {
  mode: 'move' | 'resize' | 'draw';
  bubbleId?: string;
  startNormX: number;
  startNormY: number;
  origBbox?: { x: number; y: number; width: number; height: number };
  drawCurrent?: { x: number; y: number; width: number; height: number };
}

export const ComicCanvas: React.FC = () => {
  const {
    pages,
    activePageId,
    selectedBubbleId,
    viewMode,
    showPanelBoxes,
    showBubbleNumbers,
    settings,
    setSelectedBubble,
    setViewMode,
    setShowPanelBoxes,
    setShowBubbleNumbers,
    updateBubble,
    addManualBubble,
    loadMediaResult,
  } = useAppStore();

  const activePage = pages.find((p) => p.id === activePageId);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const [zoom, setZoom] = useState(1);
  const [drawMode, setDrawMode] = useState(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [imgLoadedTick, setImgLoadedTick] = useState(0);

  // Load current page image into Image object
  useEffect(() => {
    if (!activePage) {
      imageRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      setImgLoadedTick((t) => t + 1);
    };
    img.src = activePage.imageDataUrl;
  }, [activePage?.id, activePage?.imageDataUrl]);

  // Draw canvas whenever page, bubbles, viewMode, selection, or drag changes
  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img || !activePage) return;

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    // Optional panel boxes
    if (showPanelBoxes && viewMode !== 'original') {
      for (const panel of activePage.panels) {
        const px = (panel.bbox.x / 1000) * w;
        const py = (panel.bbox.y / 1000) * h;
        const pw = (panel.bbox.width / 1000) * w;
        const ph = (panel.bbox.height / 1000) * h;

        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = Math.max(2, w * 0.0025);
        ctx.setLineDash([10, 6]);
        ctx.strokeRect(px, py, pw, ph);

        const tag = `P${panel.panelNumber}`;
        ctx.font = `bold ${Math.max(14, Math.floor(w * 0.015))}px Inter, sans-serif`;
        const tw = ctx.measureText(tag).width + 12;
        ctx.fillStyle = 'rgba(14, 165, 233, 0.9)';
        ctx.fillRect(px, py, tw, Math.max(22, w * 0.022));
        ctx.fillStyle = '#FFFFFF';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, px + 6, py + Math.max(11, w * 0.011));
        ctx.restore();
      }
    }

    if (viewMode === 'original') return;

    // Count bubbles per panel for smart short numbering
    const panelCounts = new Map<number, number>();
    for (const b of activePage.bubbles) {
      panelCounts.set(b.panelNumber, (panelCounts.get(b.panelNumber) ?? 0) + 1);
    }

    for (const bubble of activePage.bubbles) {
      const bx = (bubble.bbox.x / 1000) * w;
      const by = (bubble.bbox.y / 1000) * h;
      const bw = (bubble.bbox.width / 1000) * w;
      const bh = (bubble.bbox.height / 1000) * h;
      const isSelected = bubble.id === selectedBubbleId;

      // 1. Translated mode: mask bubble interior & draw Turkish text
      if (viewMode === 'translated') {
        if (bubble.style.maskEnabled) {
          ctx.save();
          ctx.globalAlpha = bubble.style.maskOpacity ?? 1;
          ctx.fillStyle = bubble.style.fillColor || '#FFFFFF';
          if (bubble.style.shape === 'ellipse') {
            ctx.beginPath();
            ctx.ellipse(bx + bw / 2, by + bh / 2, bw / 2, bh / 2, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const radius = Math.min(8, bw * 0.08, bh * 0.08);
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, bh, radius);
            ctx.fill();
          }
          ctx.restore();
        }

        const displayText = bubble.translatedText?.trim();
        if (displayText) {
          ctx.save();
          const { fontSize, lines, lineHeightPx } = layoutTextInBubble(
            ctx,
            displayText,
            bw,
            bh,
            bubble.style
          );
          ctx.font = `${bubble.style.fontStyle} ${bubble.style.fontWeight} ${fontSize}px "${bubble.style.fontFamily}", "Comic Neue", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          const totalTextHeight = lines.length * lineHeightPx;
          const startY = by + bh / 2 - totalTextHeight / 2 + lineHeightPx / 2;
          const centerX = bx + bw / 2;

          for (let i = 0; i < lines.length; i++) {
            const y = startY + i * lineHeightPx;
            if (bubble.style.strokeWidth > 0 && bubble.style.strokeColor !== 'transparent') {
              ctx.lineWidth = bubble.style.strokeWidth;
              ctx.strokeStyle = bubble.style.strokeColor;
              ctx.lineJoin = 'round';
              ctx.strokeText(lines[i], centerX, y);
            }
            ctx.fillStyle = bubble.style.textColor || '#111111';
            ctx.fillText(lines[i], centerX, y);
          }
          ctx.restore();
        }
      }

      // 2. Overlay bounding box (always in overlay mode, or when selected)
      if (viewMode === 'overlay' || isSelected) {
        ctx.save();
        ctx.strokeStyle = isSelected ? '#F59E0B' : 'rgba(245, 158, 11, 0.75)';
        ctx.lineWidth = Math.max(2, w * (isSelected ? 0.003 : 0.002));
        if (viewMode === 'overlay') {
          ctx.fillStyle = isSelected ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.08)';
          ctx.fillRect(bx, by, bw, bh);
        }
        ctx.strokeRect(bx, by, bw, bh);

        // Resize handle on bottom-right for selected bubble
        if (isSelected) {
          const handleSize = Math.max(10, w * 0.012);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(bx + bw - handleSize / 2, by + bh - handleSize / 2, handleSize, handleSize);
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          ctx.strokeRect(bx + bw - handleSize / 2, by + bh - handleSize / 2, handleSize, handleSize);
        }
        ctx.restore();
      }

      // 3. Number badge (e.g., 7.9.1)
      if (showBubbleNumbers || isSelected || viewMode === 'overlay') {
        const code = formatBubbleCode(
          bubble,
          settings.numberingFormat,
          panelCounts.get(bubble.panelNumber)
        );
        ctx.save();
        const badgeFontSize = Math.max(12, Math.floor(w * 0.013));
        ctx.font = `700 ${badgeFontSize}px Inter, sans-serif`;
        const padX = 6;
        const badgeW = ctx.measureText(code).width + padX * 2;
        const badgeH = badgeFontSize + 8;
        const badgeY = Math.max(2, by - badgeH - 2);

        ctx.fillStyle = isSelected ? '#F59E0B' : 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(bx, badgeY, badgeW, badgeH, 5);
        ctx.fill();

        ctx.fillStyle = isSelected ? '#020617' : '#F8FAFC';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(code, bx + padX, badgeY + badgeH / 2);
        ctx.restore();
      }
    }

    // Active drawing rectangle preview
    if (dragState?.mode === 'draw' && dragState.drawCurrent) {
      const d = dragState.drawCurrent;
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = Math.max(2, w * 0.0025);
      const rx = (d.x / 1000) * w;
      const ry = (d.y / 1000) * h;
      const rw = (d.width / 1000) * w;
      const rh = (d.height / 1000) * h;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();
    }
  }, [
    activePage,
    selectedBubbleId,
    viewMode,
    showPanelBoxes,
    showBubbleNumbers,
    settings.numberingFormat,
    dragState,
    imgLoadedTick,
  ]);

  const getNormalizedCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { nx: 0, ny: 0 };
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 1000;
    const ny = ((e.clientY - rect.top) / rect.height) * 1000;
    return {
      nx: Math.max(0, Math.min(1000, nx)),
      ny: Math.max(0, Math.min(1000, ny)),
    };
  };

  const findBubbleAt = (nx: number, ny: number): Bubble | null => {
    if (!activePage) return null;
    for (let i = activePage.bubbles.length - 1; i >= 0; i--) {
      const b = activePage.bubbles[i];
      if (
        nx >= b.bbox.x &&
        nx <= b.bbox.x + b.bbox.width &&
        ny >= b.bbox.y &&
        ny <= b.bbox.y + b.bbox.height
      ) {
        return b;
      }
    }
    return null;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!activePage) return;
    const { nx, ny } = getNormalizedCoords(e);

    if (drawMode) {
      setDragState({
        mode: 'draw',
        startNormX: nx,
        startNormY: ny,
        drawCurrent: { x: nx, y: ny, width: 1, height: 1 },
      });
      return;
    }

    // Check resize handle of currently selected bubble first
    if (selectedBubbleId) {
      const sel = activePage.bubbles.find((b) => b.id === selectedBubbleId);
      if (sel) {
        const handleX = sel.bbox.x + sel.bbox.width;
        const handleY = sel.bbox.y + sel.bbox.height;
        if (Math.abs(nx - handleX) < 18 && Math.abs(ny - handleY) < 18) {
          setDragState({
            mode: 'resize',
            bubbleId: sel.id,
            startNormX: nx,
            startNormY: ny,
            origBbox: { ...sel.bbox },
          });
          return;
        }
      }
    }

    const hit = findBubbleAt(nx, ny);
    if (hit) {
      setSelectedBubble(hit.id);
      setDragState({
        mode: 'move',
        bubbleId: hit.id,
        startNormX: nx,
        startNormY: ny,
        origBbox: { ...hit.bbox },
      });
    } else {
      setSelectedBubble(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragState || !activePage) return;
    const { nx, ny } = getNormalizedCoords(e);

    if (dragState.mode === 'draw') {
      const x = Math.min(dragState.startNormX, nx);
      const y = Math.min(dragState.startNormY, ny);
      const width = Math.abs(nx - dragState.startNormX);
      const height = Math.abs(ny - dragState.startNormY);
      setDragState({ ...dragState, drawCurrent: { x, y, width, height } });
      return;
    }

    if (!dragState.bubbleId || !dragState.origBbox) return;
    const dx = nx - dragState.startNormX;
    const dy = ny - dragState.startNormY;

    if (dragState.mode === 'move') {
      const newX = Math.max(0, Math.min(1000 - dragState.origBbox.width, dragState.origBbox.x + dx));
      const newY = Math.max(0, Math.min(1000 - dragState.origBbox.height, dragState.origBbox.y + dy));
      updateBubble(activePage.id, dragState.bubbleId, {
        bbox: { ...dragState.origBbox, x: newX, y: newY },
      });
    } else if (dragState.mode === 'resize') {
      const newW = Math.max(24, Math.min(1000 - dragState.origBbox.x, dragState.origBbox.width + dx));
      const newH = Math.max(18, Math.min(1000 - dragState.origBbox.y, dragState.origBbox.height + dy));
      updateBubble(activePage.id, dragState.bubbleId, {
        bbox: { ...dragState.origBbox, width: newW, height: newH },
      });
    }
  };

  const handleMouseUp = () => {
    if (dragState?.mode === 'draw' && dragState.drawCurrent && activePage) {
      if (dragState.drawCurrent.width > 15 && dragState.drawCurrent.height > 12) {
        addManualBubble(activePage.id, dragState.drawCurrent);
      }
      setDrawMode(false);
    }
    setDragState(null);
  };

  const handleEmptyOpenFiles = async () => {
    if (!window.electronAPI) return;
    const res = await window.electronAPI.openFiles();
    if (res) await loadMediaResult(res);
  };

  if (!activePage) {
    return (
      <main className="flex-1 bg-slate-950 flex flex-col items-center justify-center p-8 text-center">
        <div className="max-w-md w-full rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-10">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto mb-4 text-amber-400">
            <Upload className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-semibold text-slate-100 mb-2">
            Çizgi Roman Sayfası Yükleyin
          </h2>
          <p className="text-sm text-slate-400 mb-6">
            PNG, JPG, WEBP görselleri, CBZ / CBR çizgi roman arşivleri veya PDF dosyalarını açarak
            panel okuma, özel terim yönetimi ve otomatik balon doldurmaya başlayın.
          </p>
          <button
            onClick={handleEmptyOpenFiles}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition"
          >
            Dosya Seç (CBZ / CBR / PDF / Görsel)
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-slate-950 flex flex-col min-w-0 overflow-hidden">
      {/* Canvas Toolbar */}
      <div className="h-11 border-b border-slate-800 bg-slate-900/50 px-3 flex items-center justify-between gap-2 shrink-0">
        {/* View Mode Switcher */}
        <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800">
          <button
            onClick={() => setViewMode('translated')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
              viewMode === 'translated'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Balonlu (Türkçe)
          </button>
          <button
            onClick={() => setViewMode('overlay')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
              viewMode === 'overlay'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Kutu & Numara
          </button>
          <button
            onClick={() => setViewMode('original')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition flex items-center gap-1 ${
              viewMode === 'original'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Orijinal</span>
          </button>
        </div>

        {/* Overlay toggles & manual bubble draw */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowBubbleNumbers(!showBubbleNumbers)}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs border transition ${
              showBubbleNumbers
                ? 'bg-slate-800 border-slate-600 text-amber-300'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
            title="Balon numaralarını (7.9.1) göster/gizle"
          >
            <Hash className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Numaralar</span>
          </button>

          <button
            onClick={() => setShowPanelBoxes(!showPanelBoxes)}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs border transition ${
              showPanelBoxes
                ? 'bg-slate-800 border-sky-500/60 text-sky-300'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
            title="Tespit edilen panel sınırlarını göster/gizle"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Paneller</span>
          </button>

          <button
            onClick={() => setDrawMode(!drawMode)}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs border transition ${
              drawMode
                ? 'bg-sky-500 border-sky-400 text-slate-950 font-semibold'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
            title="Sayfa üzerinde sürükleyerek manuel yeni balon ekle"
          >
            <PlusSquare className="w-3.5 h-3.5" />
            <span>+ Balon Çiz</span>
          </button>
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Uzaklaştır"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-mono text-slate-400 w-11 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Yakınlaştır"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom(1)}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Sığdır"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Canvas Viewport */}
      <div className="flex-1 overflow-auto flex items-start justify-center p-5 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:18px_18px]">
        <div
          className="relative shadow-2xl shadow-black/70 border border-slate-800 rounded overflow-hidden"
          style={{
            width: `${Math.round(780 * zoom)}px`,
            maxWidth: zoom <= 1 ? '100%' : 'none',
          }}
        >
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className={`w-full h-auto block ${
              drawMode ? 'cursor-crosshair' : 'cursor-pointer'
            }`}
          />
        </div>
      </div>
    </main>
  );
};
