import { GoogleGenAI, Type } from '@google/genai';

export interface GlossaryRuleInput {
  source: string;
  target: string;
  mode: 'keep' | 'translate' | 'pending';
  universe: 'marvel' | 'dc' | 'general';
  category?: string;
  notes?: string;
}

export interface AnalyzePageRequest {
  apiKey: string;
  model: string;
  imageDataUrl: string;
  pageNumber: number;
  universe: 'marvel' | 'dc' | 'general';
  readingDirection: 'ltr' | 'rtl';
  glossary: GlossaryRuleInput[];
}

export interface AnalyzedPanel {
  panelNumber: number;
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0..1000
}

export interface AnalyzedBubble {
  panelNumber: number;
  bubbleIndex: number;
  type: 'speech' | 'thought' | 'narration' | 'shout' | 'whisper' | 'sfx';
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0..1000
  originalText: string;
  translatedText: string;
  detectedTerms: {
    term: string;
    category: 'character' | 'location' | 'organization' | 'power_tech' | 'other';
  }[];
}

export interface AnalyzePageResponse {
  panels: AnalyzedPanel[];
  bubbles: AnalyzedBubble[];
}

function buildGlossaryPromptSection(glossary: GlossaryRuleInput[], universe: string): string {
  const keepTerms = glossary.filter((g) => g.mode === 'keep');
  const translateTerms = glossary.filter((g) => g.mode === 'translate');
  const pendingTerms = glossary.filter((g) => g.mode === 'pending');

  const lines: string[] = [];
  lines.push(`Aktif Evren: ${universe.toUpperCase()} (Marvel & DC çizgi roman terminolojisine tam hakimsin).`);

  if (keepTerms.length > 0) {
    lines.push('\nASLA ÇEVİRME (Olduğu gibi bırak):');
    for (const t of keepTerms) {
      lines.push(`- "${t.source}" -> "${t.source}"${t.notes ? ` (Not: ${t.notes})` : ''}`);
    }
  }

  if (translateTerms.length > 0) {
    lines.push('\nZORUNLU ÖZEL ÇEVİRİ KURALLARI (Her gördüğünde birebir bunu kullan):');
    for (const t of translateTerms) {
      lines.push(`- "${t.source}" -> "${t.target}"${t.notes ? ` (Not: ${t.notes})` : ''}`);
    }
  }

  if (pendingTerms.length > 0) {
    lines.push('\nONAY BEKLEYEN ÖZEL TERİMLER (Şimdilik çevirmeden orijinal haliyle bırak):');
    for (const t of pendingTerms) {
      lines.push(`- "${t.source}"`);
    }
  }

  return lines.join('\n');
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Geçersiz görsel formatı (data URL bekleniyordu).');
  }
  return { mimeType: match[1], data: match[2] };
}

async function runWithAutoClient<T>(
  rawApiKey: string,
  requestedModel: string,
  fn: (ai: GoogleGenAI, model: string) => Promise<T>
): Promise<T> {
  const apiKey = rawApiKey.trim();

  // Try standard AI Studio Gemini API first across free-tier friendly models, then Vertex AI Express.
  const modes = [{ vertexai: false }, { vertexai: true }];

  const candidateModels = Array.from(
    new Set([
      requestedModel || 'gemini-3.8-flash',
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-flash-latest',
    ])
  );

  const errors: string[] = [];
  for (const mode of modes) {
    const ai = mode.vertexai
      ? new GoogleGenAI({ vertexai: true, apiKey })
      : new GoogleGenAI({ apiKey });

    for (const model of candidateModels) {
      try {
        return await fn(ai, model);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`[${mode.vertexai ? 'Vertex' : 'AIStudio'}/${model}]: ${msg}`);
        const isInvalidKey =
          msg.includes('API_KEY_INVALID') || msg.includes('API key not valid');
        if (isInvalidKey) {
          // Key itself isn't valid on this endpoint -> switch endpoint immediately
          break;
        }
        // For 404 / 429 / model-specific 403, try the next candidate model on this endpoint
        continue;
      }
    }
  }
  // Surface the first AIStudio error if present so Vertex billing errors don't hide the real cause
  throw new Error(errors[0] || 'Gemini API isteği başarısız oldu.');
}

export async function analyzeAndTranslatePage(
  req: AnalyzePageRequest
): Promise<AnalyzePageResponse> {
  if (!req.apiKey || !req.apiKey.trim()) {
    throw new Error('Gemini API anahtarı ayarlanmamış. Lütfen Ayarlar penceresinden API anahtarınızı girin.');
  }

  const { mimeType, data } = parseDataUrl(req.imageDataUrl);
  const readingOrderText =
    req.readingDirection === 'rtl'
      ? 'Sağdan sola, yukarıdan aşağıya (Manga okuma sırası)'
      : 'Soldan sağa, yukarıdan aşağıya (Batı çizgi romanı okuma sırası)';

  const systemInstruction = `Sen profesyonel bir Marvel ve DC çizgi roman çevirmeni ve sayfa analiz uzmanısın.
Görevin verilen çizgi roman sayfasındaki tüm panelleri ve konuşma/düşünce/anlatıcı/bağırma/fısıltı balonlarını okuma sırasına göre tespit etmek, İngilizce metni okumak ve doğal, akıcı, karakter tonuna uygun Türkçeye çevirmektir.

KRİTİK KURALLAR:
1. Okuma Sırası: ${readingOrderText}. Panelleri 1'den başlayarak sırayla numaralandır (panelNumber). Her panelin içindeki balonları da okuma sırasına göre 1'den başlayarak numaralandır (bubbleIndex).
2. Koordinat Hassasiyeti: Her balon için box_2d değerini [ymin, xmin, ymax, xmax] olarak 0 ile 1000 arasında tam metin/balon iç alanını kapsayacak şekilde ver. Balonun dış siyah çizgisini değil, metnin bulunduğu iç alanı sıkı ve doğru şekilde kapsa.
3. Özel Terim Kuralı (ÇOK ÖNEMLİ):
   - Aşağıdaki sözlükte tanımlı terimlere %100 uy.
   - Sözlükte HENÜZ BULUNMAYAN Marvel/DC özel isimleri, süper kahraman/kötü adları, şehirler, mekanlar, örgütler, özel güçler, silahlar veya teknoloji adları gördüğünde bunları ÇEVİRME, çeviri metninde orijinal İngilizce haliyle bırak ve mutlaka o balonun "detectedTerms" listesine ekle! (Çevirmen bunları ayrı terimler penceresinden onaylayacak).
   - Normal günlük kelimeleri veya basit fiilleri detectedTerms listesine ekleme; sadece özel terimleri ekle.
4. Çeviri Kalitesi:
   - Çizgi roman balonu kısa ve vurucudur; gereksiz uzun cümle kurma, konuşma dili doğal olsun.
   - Anlatıcı kutuları (narration) edebi ve atmosferik olsun.
   - Ses efektleri (sfx) varsa türünü "sfx" olarak işaretle.

${buildGlossaryPromptSection(req.glossary, req.universe)}`;

  const response = await runWithAutoClient(req.apiKey, req.model, (ai, model) =>
    ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data,
              },
            },
            {
              text: `Bu ${req.pageNumber}. çizgi roman sayfasını analiz et. Tüm panelleri ve konuşma/anlatıcı/düşünce balonlarını okuma sırasına göre çıkar, metinleri oku, kurallara göre Türkçeye çevir ve yeni özel terimleri detectedTerms altında bildir.`,
            },
          ],
        },
      ],
      config: {
        systemInstruction,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            panels: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  panelNumber: { type: Type.INTEGER },
                  box_2d: {
                    type: Type.ARRAY,
                    items: { type: Type.NUMBER },
                  },
                },
                required: ['panelNumber', 'box_2d'],
              },
            },
            bubbles: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  panelNumber: { type: Type.INTEGER },
                  bubbleIndex: { type: Type.INTEGER },
                  type: {
                    type: Type.STRING,
                    enum: ['speech', 'thought', 'narration', 'shout', 'whisper', 'sfx'],
                  },
                  box_2d: {
                    type: Type.ARRAY,
                    items: { type: Type.NUMBER },
                  },
                  originalText: { type: Type.STRING },
                  translatedText: { type: Type.STRING },
                  detectedTerms: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        term: { type: Type.STRING },
                        category: {
                          type: Type.STRING,
                          enum: ['character', 'location', 'organization', 'power_tech', 'other'],
                        },
                      },
                      required: ['term', 'category'],
                    },
                  },
                },
                required: [
                  'panelNumber',
                  'bubbleIndex',
                  'type',
                  'box_2d',
                  'originalText',
                  'translatedText',
                  'detectedTerms',
                ],
              },
            },
          },
          required: ['panels', 'bubbles'],
        },
      },
    })
  );

  const text = response.text;
  if (!text) {
    throw new Error('Gemini API boş yanıt döndürdü.');
  }

  const parsed = JSON.parse(text) as AnalyzePageResponse;
  return {
    panels: Array.isArray(parsed.panels) ? parsed.panels : [],
    bubbles: Array.isArray(parsed.bubbles) ? parsed.bubbles : [],
  };
}

export interface RetranslateRequest {
  apiKey: string;
  model: string;
  universe: 'marvel' | 'dc' | 'general';
  glossary: GlossaryRuleInput[];
  bubbles: { id: string; type: string; originalText: string }[];
}

export async function retranslateBubbles(
  req: RetranslateRequest
): Promise<{ id: string; translatedText: string }[]> {
  if (!req.apiKey || !req.apiKey.trim()) {
    throw new Error('Gemini API anahtarı ayarlanmamış.');
  }
  if (req.bubbles.length === 0) return [];

  const systemInstruction = `Sen profesyonel bir Marvel ve DC çizgi roman çevirmenisin.
Verilen çizgi roman balonlarını aşağıdaki sözlük kurallarına %100 uyarak akıcı, doğal çizgi roman Türkçesine çevir.
Sözlükte onay bekleyen (pending) veya tanımlanmamış özel isimleri/terimleri çevirmeden orijinal haliyle bırak.

${buildGlossaryPromptSection(req.glossary, req.universe)}`;

  const response = await runWithAutoClient(req.apiKey, req.model, (ai, model) =>
    ai.models.generateContent({
      model,
      contents: JSON.stringify(req.bubbles),
      config: {
        systemInstruction,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              translatedText: { type: Type.STRING },
            },
            required: ['id', 'translatedText'],
          },
        },
      },
    })
  );

  const text = response.text;
  if (!text) return [];
  return JSON.parse(text) as { id: string; translatedText: string }[];
}
