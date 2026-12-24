import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { pathToFileURL } from 'url';
import {
  exportImagesToFolder,
  exportScriptText,
  exportToCbz,
  exportToPdf,
  loadProjectFile,
  openFilesDialog,
  openFolderDialog,
  saveProjectFile,
} from './fileService';
import {
  loadGlossary,
  loadSettings,
  saveGlossary,
  saveSettings,
  StoredSettings,
} from './storageService';
import {
  analyzeAndTranslatePage,
  AnalyzePageRequest,
  retranslateBubbles,
  RetranslateRequest,
} from './geminiService';

let mainWindow: BrowserWindow | null = null;
let glossaryWindow: BrowserWindow | null = null;

const devServerUrl = process.env.VITE_DEV_SERVER_URL;

function getWindowUrl(hash = ''): string {
  if (devServerUrl) {
    return `${devServerUrl}/${hash}`;
  }
  const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
  return `${pathToFileURL(indexPath).href}${hash}`;
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    title: 'Çizgi Roman Çevirici',
    backgroundColor: '#020617',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(getWindowUrl());

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (glossaryWindow && !glossaryWindow.isDestroyed()) {
      glossaryWindow.close();
    }
  });
}

function createOrFocusGlossaryWindow(): void {
  if (glossaryWindow && !glossaryWindow.isDestroyed()) {
    glossaryWindow.focus();
    return;
  }

  glossaryWindow = new BrowserWindow({
    width: 560,
    height: 760,
    minWidth: 420,
    minHeight: 520,
    title: 'Özel Terimler Sözlüğü — Çizgi Roman Çevirici',
    backgroundColor: '#020617',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  glossaryWindow.loadURL(getWindowUrl('#/glossary'));

  glossaryWindow.on('closed', () => {
    glossaryWindow = null;
  });
}

function broadcastGlossary(terms: unknown[], senderId?: number): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed() && win.webContents.id !== senderId) {
      win.webContents.send('glossary:updated', terms);
    }
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('file:openFolder', () => openFolderDialog());
  ipcMain.handle('file:openFiles', () => openFilesDialog());
  ipcMain.handle('file:exportImages', (_e, pages) => exportImagesToFolder(pages));
  ipcMain.handle('file:exportCbz', (_e, title, pages) => exportToCbz(title, pages));
  ipcMain.handle('file:exportPdf', (_e, title, pages) => exportToPdf(title, pages));
  ipcMain.handle('file:exportScript', (_e, title, content) => exportScriptText(title, content));
  ipcMain.handle('file:saveProject', (_e, title, jsonContent) =>
    saveProjectFile(title, jsonContent)
  );
  ipcMain.handle('file:loadProject', () => loadProjectFile());

  ipcMain.handle('storage:getSettings', () => loadSettings());
  ipcMain.handle('storage:saveSettings', (_e, settings: StoredSettings) => saveSettings(settings));

  ipcMain.handle('storage:getGlossary', () => loadGlossary());
  ipcMain.handle('storage:saveGlossary', (event, terms: unknown[]) => {
    saveGlossary(terms);
    broadcastGlossary(terms, event.sender.id);
    return true;
  });

  ipcMain.handle('window:openGlossary', () => {
    createOrFocusGlossaryWindow();
    return true;
  });

  ipcMain.handle('ai:analyzePage', (_e, payload: AnalyzePageRequest) =>
    analyzeAndTranslatePage(payload)
  );
  ipcMain.handle('ai:retranslateBubbles', (_e, payload: RetranslateRequest) =>
    retranslateBubbles(payload)
  );
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
