import { dialog } from 'electron';
import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { PDFDocument } from 'pdf-lib';

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function naturalSort(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export interface LoadedMediaResult {
  type: 'images' | 'pdf';
  title: string;
  images?: { name: string; dataUrl: string }[];
  pdfBase64?: string;
}

export async function openFolderDialog(): Promise<LoadedMediaResult | null> {
  const result = await dialog.showOpenDialog({
    title: 'Çizgi Roman Klasörü Seç',
    properties: ['openDirectory'],
  });
  if (result.canceled || result.filePaths.length === 0) return null;

  const folderPath = result.filePaths[0];
  const entries = fs
    .readdirSync(folderPath)
    .filter((f) => IMAGE_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .sort(naturalSort);

  const images = entries.map((fileName) => {
    const fullPath = path.join(folderPath, fileName);
    const buf = fs.readFileSync(fullPath);
    const mime = getMimeType(fileName);
    return {
      name: fileName,
      dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
    };
  });

  return {
    type: 'images',
    title: path.basename(folderPath),
    images,
  };
}

export async function openFilesDialog(): Promise<LoadedMediaResult | null> {
  const result = await dialog.showOpenDialog({
    title: 'Çizgi Roman Dosyası veya Görselleri Seç',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Çizgi Roman Dosyaları',
        extensions: ['cbz', 'cbr', 'pdf', 'png', 'jpg', 'jpeg', 'webp'],
      },
      { name: 'Görseller', extensions: ['png', 'jpg', 'jpeg', 'webp'] },
      { name: 'Arşivler (CBZ/CBR)', extensions: ['cbz', 'cbr'] },
      { name: 'PDF', extensions: ['pdf'] },
    ],
  });

  if (result.canceled || result.filePaths.length === 0) return null;

  const firstPath = result.filePaths[0];
  const ext = path.extname(firstPath).toLowerCase();

  if (ext === '.pdf') {
    const buf = fs.readFileSync(firstPath);
    return {
      type: 'pdf',
      title: path.basename(firstPath, ext),
      pdfBase64: buf.toString('base64'),
    };
  }

  if (ext === '.cbz') {
    const zip = new AdmZip(firstPath);
    const entries = zip
      .getEntries()
      .filter((e) => !e.isDirectory && IMAGE_EXTENSIONS.has(path.extname(e.entryName).toLowerCase()))
      .filter((e) => !e.entryName.startsWith('__MACOSX/'))
      .sort((a, b) => naturalSort(a.entryName, b.entryName));

    const images = entries.map((entry) => {
      const buf = entry.getData();
      const mime = getMimeType(entry.entryName);
      return {
        name: path.basename(entry.entryName),
        dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
      };
    });

    return {
      type: 'images',
      title: path.basename(firstPath, ext),
      images,
    };
  }

  if (ext === '.cbr') {
    const images = await extractCbrImages(firstPath);
    return {
      type: 'images',
      title: path.basename(firstPath, ext),
      images,
    };
  }

  // Otherwise multiple or single image files
  const sortedPaths = [...result.filePaths]
    .filter((p) => IMAGE_EXTENSIONS.has(path.extname(p).toLowerCase()))
    .sort((a, b) => naturalSort(path.basename(a), path.basename(b)));

  const images = sortedPaths.map((p) => {
    const buf = fs.readFileSync(p);
    const mime = getMimeType(p);
    return {
      name: path.basename(p),
      dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
    };
  });

  return {
    type: 'images',
    title:
      sortedPaths.length === 1
        ? path.basename(sortedPaths[0], path.extname(sortedPaths[0]))
        : path.basename(path.dirname(sortedPaths[0])),
    images,
  };
}

async function extractCbrImages(filePath: string): Promise<{ name: string; dataUrl: string }[]> {
  // Dynamic import for node-unrar-js (WASM-based, zero external RAR binary needed)
  const unrar = await import('node-unrar-js');
  const buf = fs.readFileSync(filePath);
  const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const extractor = await unrar.createExtractorFromData({ data: arrayBuffer });
  const list = extractor.getFileList();
  const fileHeaders = [...list.fileHeaders]
    .filter((h) => !h.flags.directory && IMAGE_EXTENSIONS.has(path.extname(h.name).toLowerCase()))
    .sort((a, b) => naturalSort(a.name, b.name));

  const extracted = extractor.extract({ files: fileHeaders.map((h) => h.name) });
  const images: { name: string; dataUrl: string }[] = [];

  for (const file of extracted.files) {
    if (file.extraction) {
      const nodeBuf = Buffer.from(file.extraction);
      const mime = getMimeType(file.fileHeader.name);
      images.push({
        name: path.basename(file.fileHeader.name),
        dataUrl: `data:${mime};base64,${nodeBuf.toString('base64')}`,
      });
    }
  }

  images.sort((a, b) => naturalSort(a.name, b.name));
  return images;
}

function dataUrlToBuffer(dataUrl: string): Buffer {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Buffer.from(base64, 'base64');
}

export async function exportImagesToFolder(
  pages: { name: string; dataUrl: string }[]
): Promise<{ success: boolean; outputPath?: string }> {
  const result = await dialog.showOpenDialog({
    title: 'Çevrilmiş Görsellerin Kaydedileceği Klasörü Seç',
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || result.filePaths.length === 0) return { success: false };

  const outDir = result.filePaths[0];
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const ext = page.dataUrl.startsWith('data:image/jpeg') ? '.jpg' : '.png';
    const baseName = path.basename(page.name, path.extname(page.name));
    const safeName = `${String(i + 1).padStart(3, '0')}_${baseName}${ext}`;
    fs.writeFileSync(path.join(outDir, safeName), dataUrlToBuffer(page.dataUrl));
  }
  return { success: true, outputPath: outDir };
}

export async function exportToCbz(
  defaultTitle: string,
  pages: { name: string; dataUrl: string }[]
): Promise<{ success: boolean; outputPath?: string }> {
  const result = await dialog.showSaveDialog({
    title: 'CBZ Olarak Kaydet',
    defaultPath: `${defaultTitle || 'cevirilmis-cizgi-roman'}.cbz`,
    filters: [{ name: 'CBZ Arşivi', extensions: ['cbz'] }],
  });
  if (result.canceled || !result.filePath) return { success: false };

  const zip = new AdmZip();
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const ext = page.dataUrl.startsWith('data:image/jpeg') ? '.jpg' : '.png';
    const fileName = `${String(i + 1).padStart(3, '0')}${ext}`;
    zip.addFile(fileName, dataUrlToBuffer(page.dataUrl));
  }
  zip.writeZip(result.filePath);
  return { success: true, outputPath: result.filePath };
}

export async function exportToPdf(
  defaultTitle: string,
  pages: { name: string; dataUrl: string }[]
): Promise<{ success: boolean; outputPath?: string }> {
  const result = await dialog.showSaveDialog({
    title: 'PDF Olarak Kaydet',
    defaultPath: `${defaultTitle || 'cevirilmis-cizgi-roman'}.pdf`,
    filters: [{ name: 'PDF Belgesi', extensions: ['pdf'] }],
  });
  if (result.canceled || !result.filePath) return { success: false };

  const pdfDoc = await PDFDocument.create();
  for (const page of pages) {
    const buf = dataUrlToBuffer(page.dataUrl);
    const isJpeg = page.dataUrl.startsWith('data:image/jpeg');
    const embedded = isJpeg ? await pdfDoc.embedJpg(buf) : await pdfDoc.embedPng(buf);
    const pdfPage = pdfDoc.addPage([embedded.width, embedded.height]);
    pdfPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: embedded.width,
      height: embedded.height,
    });
  }
  const pdfBytes = await pdfDoc.save();
  fs.writeFileSync(result.filePath, Buffer.from(pdfBytes));
  return { success: true, outputPath: result.filePath };
}

export async function exportScriptText(
  defaultTitle: string,
  content: string
): Promise<{ success: boolean; outputPath?: string }> {
  const result = await dialog.showSaveDialog({
    title: 'Çeviri Senaryosunu Kaydet',
    defaultPath: `${defaultTitle || 'ceviri-senaryo'}.txt`,
    filters: [{ name: 'Metin Dosyası', extensions: ['txt'] }],
  });
  if (result.canceled || !result.filePath) return { success: false };

  fs.writeFileSync(result.filePath, content, 'utf-8');
  return { success: true, outputPath: result.filePath };
}

export async function saveProjectFile(
  defaultTitle: string,
  jsonContent: string
): Promise<{ success: boolean; outputPath?: string }> {
  const result = await dialog.showSaveDialog({
    title: 'Projeyi Kaydet',
    defaultPath: `${defaultTitle || 'proje'}.crproj`,
    filters: [{ name: 'Çizgi Roman Projesi', extensions: ['crproj', 'json'] }],
  });
  if (result.canceled || !result.filePath) return { success: false };

  fs.writeFileSync(result.filePath, jsonContent, 'utf-8');
  return { success: true, outputPath: result.filePath };
}

export async function loadProjectFile(): Promise<string | null> {
  const result = await dialog.showOpenDialog({
    title: 'Proje Aç',
    properties: ['openFile'],
    filters: [{ name: 'Çizgi Roman Projesi', extensions: ['crproj', 'json'] }],
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return fs.readFileSync(result.filePaths[0], 'utf-8');
}
