import { GoogleGenAI } from '@google/genai/web';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { AiConfig } from '@/src/types/vehicle';

const SECURE_GEMINI_KEY = 'cartracker_gemini_api_key';
const ASYNC_GEMINI_KEY_WEB = 'cartracker_gemini_api_key_web';

export const GEMINI_MODELS = {
  balanced: 'gemini-4-hydrogen',
  fast: 'gemini-3.5-flash-lite',
  fallback: 'gemini-3.1-flash-lite',
} as const;

export interface GeminiRequestOptions {
  prompt: string;
  isJson?: boolean;
  systemInstruction?: string;
  imageUri?: string;
  imageBase64?: string;
  imageMimeType?: string;
  modelTier?: 'balanced' | 'fast';
  jsonSchema?: Record<string, unknown>;
}

export interface GeminiResult {
  text: string | null;
  error?: string;
  modelUsed?: string;
}

async function getActiveAiConfig(): Promise<AiConfig> {
  try {
    const raw = await AsyncStorage.getItem('app_ai_config');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiConfig>;
      return {
        proxyUrl: typeof parsed.proxyUrl === 'string' ? parsed.proxyUrl.trim() : '',
        modelTier: parsed.modelTier === 'fast' ? 'fast' : 'balanced',
      };
    }
  } catch {
    // Fall back to defaults
  }
  return { proxyUrl: '', modelTier: 'balanced' };
}

/**
 * Resolves the active Gemini API key:
 * 1. User-entered real API key saved in SecureStore (or AsyncStorage on web)
 * 2. Local EXPO_PUBLIC_API_KEY fallback (if present in build environment)
 */
export async function getActiveApiKey(): Promise<string | null> {
  try {
    const stored =
      Platform.OS === 'web'
        ? await AsyncStorage.getItem(ASYNC_GEMINI_KEY_WEB)
        : await SecureStore.getItemAsync(SECURE_GEMINI_KEY);
    if (stored && stored.trim().length > 0) {
      return stored.trim();
    }
  } catch {
    // Fall back to env var
  }
  const envKey = process.env.EXPO_PUBLIC_API_KEY;
  return envKey && envKey.trim().length > 0 ? envKey.trim() : null;
}

async function loadImageAsBase64(
  uri: string,
  providedMime?: string,
): Promise<{ data: string; mimeType: string } | null> {
  try {
    const lower = uri.toLowerCase();
    const mimeType =
      providedMime ||
      (lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg');

    const data = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return { data, mimeType };
  } catch (e) {
    console.error('Failed to encode image for Gemini:', e);
    return null;
  }
}

function extractInteractionText(response: unknown): string | null {
  if (!response || typeof response !== 'object') return null;
  const r = response as Record<string, unknown>;

  if (typeof r.output_text === 'string' && r.output_text.length > 0) {
    return r.output_text;
  }
  if (typeof r.text === 'string' && r.text.length > 0) {
    return r.text;
  }
  if (Array.isArray(r.outputs)) {
    const parts: string[] = [];
    for (const out of r.outputs as Record<string, unknown>[]) {
      if (out?.type === 'text' && typeof out.text === 'string') {
        parts.push(out.text);
      }
    }
    if (parts.length > 0) return parts.join('\n');
  }
  const candidates = r.candidates as
    | { content?: { parts?: { text?: string }[] } }[]
    | undefined;
  const candidateText = candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof candidateText === 'string' && candidateText.length > 0) {
    return candidateText;
  }
  return null;
}

export function stripMarkdownJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

export async function callGeminiDetailed(
  options: GeminiRequestOptions,
): Promise<GeminiResult> {
  const config = await getActiveAiConfig();
  const tier =
    options.modelTier ??
    (options.isJson && !options.imageUri && !options.imageBase64 ? 'fast' : config.modelTier);
  const primaryModel = GEMINI_MODELS[tier];

  let imagePayload: { data: string; mimeType: string } | null = null;
  if (options.imageBase64) {
    imagePayload = {
      data: options.imageBase64,
      mimeType: options.imageMimeType || 'image/jpeg',
    };
  } else if (options.imageUri) {
    imagePayload = await loadImageAsBase64(options.imageUri, options.imageMimeType);
  }

  const input:
    | string
    | (
        | { type: 'text'; text: string }
        | { type: 'image'; data: string; mime_type: string }
      )[] = imagePayload
    ? [
        { type: 'text', text: options.prompt },
        {
          type: 'image',
          data: imagePayload.data,
          mime_type: imagePayload.mimeType,
        },
      ]
    : options.prompt;

  const responseFormat = options.isJson
    ? {
        type: 'text' as const,
        mime_type: 'application/json',
        ...(options.jsonSchema ? { schema: options.jsonSchema } : {}),
      }
    : undefined;

  const delays = [1000, 2000, 4000];

  // 1. Optional custom proxy URL mode (when configured in Settings)
  if (config.proxyUrl) {
    for (let i = 0; i <= delays.length; i++) {
      try {
        const res = await fetch(config.proxyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: primaryModel,
            input,
            system_instruction: options.systemInstruction,
            response_format: responseFormat,
          }),
        });

        if (!res.ok) {
          const errText = await res.text();
          if (res.status >= 400 && res.status < 500 && res.status !== 429) {
            return {
              text: null,
              error: `Proxy error (${res.status}): ${errText}`,
              modelUsed: primaryModel,
            };
          }
          throw new Error(`Proxy error ${res.status}`);
        }

        const data = await res.json();
        const text = extractInteractionText(data);
        return {
          text: text && options.isJson ? stripMarkdownJsonFences(text) : text,
          modelUsed: primaryModel,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Proxy request failed';
        if (i === delays.length) {
          return { text: null, error: message, modelUsed: primaryModel };
        }
        await new Promise((resolve) => setTimeout(resolve, delays[i]));
      }
    }
  }

  // 2. Direct @google/genai/web SDK using the user's real Gemini API key
  const apiKey = await getActiveApiKey();
  if (!apiKey) {
    return {
      text: null,
      error:
        'No Gemini API key configured. Open Settings -> Gemini AI Configuration and enter your Google AI Studio API key.',
      modelUsed: primaryModel,
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const candidateModels = Array.from(
    new Set<string>([primaryModel, GEMINI_MODELS.fast, GEMINI_MODELS.fallback]),
  );

  let lastError = 'Gemini request failed.';

  for (const model of candidateModels) {
    for (let i = 0; i <= delays.length; i++) {
      try {
        const requestBody: Record<string, unknown> = {
          model,
          input,
          store: false,
        };
        if (options.systemInstruction) {
          requestBody.system_instruction = options.systemInstruction;
        }
        if (responseFormat) {
          requestBody.response_format = responseFormat;
        }

        const interaction = await (
          ai.interactions as unknown as {
            create: (params: Record<string, unknown>) => Promise<unknown>;
          }
        ).create(requestBody);

        const text = extractInteractionText(interaction);
        if (!text) {
          return { text: null, error: 'Empty response from Gemini.', modelUsed: model };
        }
        return {
          text: options.isJson ? stripMarkdownJsonFences(text) : text,
          modelUsed: model,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gemini request failed';
        lastError = message;
        console.error(`Gemini (${model}) attempt ${i + 1} failed:`, message);

        // If this model is not found / unavailable on the user's API key tier, try the next fallback model
        if (/404|NOT_FOUND|not found|not supported/i.test(message)) {
          break;
        }
        // Invalid API key / permission error — fail immediately with a clear message
        if (/400|401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
          return {
            text: null,
            error: `Gemini API rejected the key or request: ${message}`,
            modelUsed: model,
          };
        }
        if (i === delays.length) {
          return { text: null, error: message, modelUsed: model };
        }
        await new Promise((resolve) => setTimeout(resolve, delays[i]));
      }
    }
  }

  return { text: null, error: lastError, modelUsed: primaryModel };
}

/**
 * Backward-compatible helper that accepts either `(prompt, isJson)` or `GeminiRequestOptions`.
 */
export async function callGemini(
  promptOrOptions: string | GeminiRequestOptions,
  isJson = false,
): Promise<string | null> {
  const options: GeminiRequestOptions =
    typeof promptOrOptions === 'string'
      ? { prompt: promptOrOptions, isJson }
      : promptOrOptions;

  const result = await callGeminiDetailed(options);
  return result.text;
}

export async function testGeminiConnection(): Promise<{ ok: boolean; message: string }> {
  const result = await callGeminiDetailed({
    prompt: 'Reply with exactly: OK',
    modelTier: 'fast',
  });
  if (result.text) {
    return {
      ok: true,
      message: `Connected successfully using ${result.modelUsed}.`,
    };
  }
  return {
    ok: false,
    message: result.error || 'Could not reach Gemini API.',
  };
}
