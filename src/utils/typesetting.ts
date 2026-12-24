import { Bubble, BubbleStyle } from '../types/comic';

/**
 * Converts text to uppercase using Turkish locale rules (i -> İ, ı -> I).
 */
export function formatComicText(text: string, uppercase: boolean): string {
  if (!text) return '';
  return uppercase ? text.toLocaleUpperCase('tr-TR') : text;
}

/**
 * Wraps text into lines fitting maxWidth using canvas measureText.
 */
export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }

    let currentLine = words[0];
    for (let i = 1; i < words.length; i++) {
      const testLine = `${currentLine} ${words[i]}`;
      if (ctx.measureText(testLine).width <= maxWidth) {
        currentLine = testLine;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);
  }

  return lines;
}

/**
 * Computes optimal font size and wrapped lines to fit inside a bubble box.
 * For ellipses, uses slightly narrower usable width (0.78) to create a clean comic lettering shape.
 */
export function layoutTextInBubble(
  ctx: CanvasRenderingContext2D,
  rawText: string,
  boxWidthPx: number,
  boxHeightPx: number,
  style: BubbleStyle
): { fontSize: number; lines: string[]; lineHeightPx: number } {
  const text = formatComicText(rawText.trim(), style.uppercase);
  if (!text) {
    return { fontSize: 14, lines: [], lineHeightPx: 16 };
  }

  const widthFactor = style.shape === 'ellipse' ? 0.78 : 0.88;
  const heightFactor = style.shape === 'ellipse' ? 0.76 : 0.86;
  const usableW = Math.max(24, boxWidthPx * widthFactor);
  const usableH = Math.max(18, boxHeightPx * heightFactor);

  const buildFont = (size: number) =>
    `${style.fontStyle} ${style.fontWeight} ${size}px "${style.fontFamily}", "Comic Neue", sans-serif`;

  if (style.fontSize > 0) {
    ctx.font = buildFont(style.fontSize);
    const lines = wrapTextLines(ctx, text, usableW);
    return {
      fontSize: style.fontSize,
      lines,
      lineHeightPx: style.fontSize * style.lineHeight,
    };
  }

  // Binary search / descending fit for auto font size
  const maxFont = Math.min(48, Math.max(14, Math.floor(usableH * 0.48)));
  const minFont = 9;

  for (let size = maxFont; size >= minFont; size -= 1) {
    ctx.font = buildFont(size);
    const lines = wrapTextLines(ctx, text, usableW);
    const lineHeightPx = size * style.lineHeight;
    const totalH = lines.length * lineHeightPx;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 0);

    if (totalH <= usableH && widest <= usableW * 1.04) {
      return { fontSize: size, lines, lineHeightPx };
    }
  }

  ctx.font = buildFont(minFont);
  const lines = wrapTextLines(ctx, text, usableW);
  return {
    fontSize: minFont,
    lines,
    lineHeightPx: minFont * style.lineHeight,
  };
}

/**
 * Samples the dominant light/background color near the edges of a bubble region
 * so masking blends seamlessly with white, off-white, or colored speech bubbles.
 */
export function sampleBubbleBackgroundColor(
  img: HTMLImageElement,
  bbox: { x: number; y: number; width: number; height: number }
): string {
  try {
    const canvas = document.createElement('canvas');
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const bx = Math.max(0, Math.floor((bbox.x / 1000) * w));
    const by = Math.max(0, Math.floor((bbox.y / 1000) * h));
    const bw = Math.max(4, Math.min(w - bx, Math.floor((bbox.width / 1000) * w)));
    const bh = Math.max(4, Math.min(h - by, Math.floor((bbox.height / 1000) * h)));

    canvas.width = bw;
    canvas.height = bh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '#FFFFFF';
    ctx.drawImage(img, bx, by, bw, bh, 0, 0, bw, bh);

    const data = ctx.getImageData(0, 0, bw, bh).data;
    // Sample pixels from the inner ring (avoiding outer black border and center black text)
    const samples: [number, number, number][] = [];
    const marginX = Math.max(2, Math.floor(bw * 0.12));
    const marginY = Math.max(2, Math.floor(bh * 0.12));

    for (let y = marginY; y < bh - marginY; y += Math.max(1, Math.floor(bh / 12))) {
      for (let x = marginX; x < bw - marginX; x += Math.max(1, Math.floor(bw / 12))) {
        const idx = (y * bw + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        // Prefer lighter pixels (bubble interior rather than black ink)
        if (lum > 140) {
          samples.push([r, g, b]);
        }
      }
    }

    if (samples.length === 0) return '#FFFFFF';
    // Use median-ish average of the brightest 60% of light pixels
    samples.sort((a, b) => b[0] + b[1] + b[2] - (a[0] + a[1] + a[2]));
    const top = samples.slice(0, Math.max(1, Math.floor(samples.length * 0.6)));
    const avgR = Math.round(top.reduce((s, p) => s + p[0], 0) / top.length);
    const avgG = Math.round(top.reduce((s, p) => s + p[1], 0) / top.length);
    const avgB = Math.round(top.reduce((s, p) => s + p[2], 0) / top.length);

    return `#${[avgR, avgG, avgB].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  } catch {
    return '#FFFFFF';
  }
}

/**
 * Renders a full translated comic page onto an offscreen HTMLCanvasElement
 * for high-resolution PNG/JPG/CBZ/PDF export.
 */
export function renderTranslatedPageToDataUrl(
  img: HTMLImageElement,
  bubbles: Bubble[],
  mimeType: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.94
): string {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.drawImage(img, 0, 0, w, h);

  for (const bubble of bubbles) {
    const bx = (bubble.bbox.x / 1000) * w;
    const by = (bubble.bbox.y / 1000) * h;
    const bw = (bubble.bbox.width / 1000) * w;
    const bh = (bubble.bbox.height / 1000) * h;
    const style = bubble.style;

    // 1. Clean bubble interior if maskEnabled
    if (style.maskEnabled) {
      ctx.save();
      ctx.globalAlpha = style.maskOpacity ?? 1;
      ctx.fillStyle = style.fillColor || '#FFFFFF';
      if (style.shape === 'ellipse') {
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

    // 2. Draw translated text
    const displayText = bubble.translatedText?.trim();
    if (!displayText) continue;

    ctx.save();
    const { fontSize, lines, lineHeightPx } = layoutTextInBubble(ctx, displayText, bw, bh, style);
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${fontSize}px "${style.fontFamily}", "Comic Neue", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const totalTextHeight = lines.length * lineHeightPx;
    const startY = by + bh / 2 - totalTextHeight / 2 + lineHeightPx / 2;
    const centerX = bx + bw / 2;

    for (let i = 0; i < lines.length; i++) {
      const y = startY + i * lineHeightPx;
      if (style.strokeWidth > 0 && style.strokeColor !== 'transparent') {
        ctx.lineWidth = style.strokeWidth;
        ctx.strokeStyle = style.strokeColor;
        ctx.lineJoin = 'round';
        ctx.strokeText(lines[i], centerX, y);
      }
      ctx.fillStyle = style.textColor || '#111111';
      ctx.fillText(lines[i], centerX, y);
    }
    ctx.restore();
  }

  return canvas.toDataURL(mimeType, quality);
}
