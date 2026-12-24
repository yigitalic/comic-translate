import { app } from 'electron';
import fs from 'fs';
import path from 'path';

export interface StoredSettings {
  geminiApiKey: string;
  model: string;
  universe: 'marvel' | 'dc' | 'general';
  numberingFormat: 'short' | 'full';
  defaultFontFamily: string;
  defaultUppercase: boolean;
  readingDirection: 'ltr' | 'rtl';
  autoApplyGlossary: boolean;
}

export const DEFAULT_SETTINGS: StoredSettings = {
  geminiApiKey: '',
  model: 'gemini-3.8-flash',
  universe: 'marvel',
  numberingFormat: 'short',
  defaultFontFamily: 'Comic Neue',
  defaultUppercase: true,
  readingDirection: 'ltr',
  autoApplyGlossary: true,
};

function getDataDir(): string {
  const dir = path.join(app.getPath('userData'), 'comic-translator-data');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function loadSettings(): StoredSettings {
  const filePath = path.join(getDataDir(), 'settings.json');
  try {
    if (fs.existsSync(filePath)) {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      const merged = { ...DEFAULT_SETTINGS, ...raw };
      if (merged.model === 'gemini-2.5-flash' || merged.model === 'gemini-2.0-flash') {
        merged.model = 'gemini-3.8-flash';
      }
      return merged;
    }
  } catch (err) {
    console.error('Failed to load settings:', err);
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings: StoredSettings): StoredSettings {
  const filePath = path.join(getDataDir(), 'settings.json');
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  fs.writeFileSync(filePath, JSON.stringify(merged, null, 2), 'utf-8');
  return merged;
}

export function loadGlossary(): unknown[] | null {
  const filePath = path.join(getDataDir(), 'glossary.json');
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (err) {
    console.error('Failed to load glossary:', err);
  }
  return null;
}

export function saveGlossary(terms: unknown[]): void {
  const filePath = path.join(getDataDir(), 'glossary.json');
  fs.writeFileSync(filePath, JSON.stringify(terms, null, 2), 'utf-8');
}
