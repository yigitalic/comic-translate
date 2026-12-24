import { contextBridge, ipcRenderer } from 'electron';

export const electronApi = {
  // File & archive operations
  openFolder: () => ipcRenderer.invoke('file:openFolder'),
  openFiles: () => ipcRenderer.invoke('file:openFiles'),
  exportImages: (pages: { name: string; dataUrl: string }[]) =>
    ipcRenderer.invoke('file:exportImages', pages),
  exportCbz: (title: string, pages: { name: string; dataUrl: string }[]) =>
    ipcRenderer.invoke('file:exportCbz', title, pages),
  exportPdf: (title: string, pages: { name: string; dataUrl: string }[]) =>
    ipcRenderer.invoke('file:exportPdf', title, pages),
  exportScript: (title: string, content: string) =>
    ipcRenderer.invoke('file:exportScript', title, content),
  saveProject: (title: string, jsonContent: string) =>
    ipcRenderer.invoke('file:saveProject', title, jsonContent),
  loadProject: () => ipcRenderer.invoke('file:loadProject'),

  // Settings & Glossary storage
  getSettings: () => ipcRenderer.invoke('storage:getSettings'),
  saveSettings: (settings: unknown) => ipcRenderer.invoke('storage:saveSettings', settings),
  getGlossary: () => ipcRenderer.invoke('storage:getGlossary'),
  saveGlossary: (terms: unknown[]) => ipcRenderer.invoke('storage:saveGlossary', terms),

  // Glossary pop-out window & real-time sync
  openGlossaryWindow: () => ipcRenderer.invoke('window:openGlossary'),
  onGlossaryUpdated: (callback: (terms: unknown[]) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, terms: unknown[]) => callback(terms);
    ipcRenderer.on('glossary:updated', listener);
    return () => ipcRenderer.removeListener('glossary:updated', listener);
  },

  // Gemini AI operations
  analyzePage: (payload: unknown) => ipcRenderer.invoke('ai:analyzePage', payload),
  retranslateBubbles: (payload: unknown) => ipcRenderer.invoke('ai:retranslateBubbles', payload),
};

contextBridge.exposeInMainWorld('electronAPI', electronApi);
