import type { AppData, SyncConfig } from '../types';
import { createSeedData } from '../data/seedData';
import {
  decryptJson,
  decryptSensitiveAppData,
  encryptJson,
  encryptSensitiveAppData,
  isEncryptedEnvelope,
} from '../utils/crypto';
import appsScriptCode from '../../google-apps-script/Code.gs?raw';

const DATA_STORAGE_KEY = 'tropro_app_data_v1';
const SYNC_CONFIG_KEY = 'tropro_sync_config_v1';

export const APPS_SCRIPT_CODE = appsScriptCode;

function normalizeAppData(parsed: Partial<AppData>): AppData {
  const fallback = createSeedData();
  return {
    settings: {
      ...fallback.settings,
      ...(parsed.settings || {}),
      landlord: { ...fallback.settings.landlord, ...(parsed.settings?.landlord || {}) },
      bank: { ...fallback.settings.bank, ...(parsed.settings?.bank || {}) },
      electricTiers:
        parsed.settings?.electricTiers && parsed.settings.electricTiers.length > 0
          ? parsed.settings.electricTiers
          : fallback.settings.electricTiers,
    },
    properties: Array.isArray(parsed.properties) ? parsed.properties : fallback.properties,
    rooms: Array.isArray(parsed.rooms) ? parsed.rooms : fallback.rooms,
    contracts: Array.isArray(parsed.contracts) ? parsed.contracts : fallback.contracts,
    tenants: Array.isArray(parsed.tenants) ? parsed.tenants : fallback.tenants,
    invoices: Array.isArray(parsed.invoices) ? parsed.invoices : fallback.invoices,
  };
}

export function isLocalDataEncrypted(): boolean {
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY);
    if (!raw) return false;
    return isEncryptedEnvelope(JSON.parse(raw));
  } catch {
    return false;
  }
}

export function loadLocalData(): AppData {
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedData();
      saveLocalData(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (isEncryptedEnvelope(parsed)) {
      return createSeedData();
    }
    return normalizeAppData(parsed as Partial<AppData>);
  } catch {
    return createSeedData();
  }
}

export async function loadEncryptedLocalData(passphrase: string): Promise<AppData> {
  const raw = localStorage.getItem(DATA_STORAGE_KEY);
  if (!raw) return createSeedData();
  const parsed = JSON.parse(raw);
  if (!isEncryptedEnvelope(parsed)) {
    return normalizeAppData(parsed as Partial<AppData>);
  }
  const decrypted = await decryptJson<Partial<AppData>>(parsed, passphrase);
  return normalizeAppData(decrypted);
}

export function saveLocalData(data: AppData, passphrase?: string | null): void {
  if (passphrase) {
    encryptJson(data, passphrase)
      .then((env) => localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(env)))
      .catch((err) => console.error('Lỗi mã hóa LocalStorage:', err));
    return;
  }
  try {
    localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Không thể lưu vào LocalStorage:', err);
  }
}

export function loadSyncConfig(): SyncConfig {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) {
      return { scriptUrl: '', pin: '123456', autoSync: false, lastSyncedAt: null };
    }
    const parsed = JSON.parse(raw) as Partial<SyncConfig>;
    return {
      scriptUrl: parsed.scriptUrl || '',
      pin: parsed.pin || '123456',
      autoSync: Boolean(parsed.autoSync),
      lastSyncedAt: parsed.lastSyncedAt || null,
    };
  } catch {
    return { scriptUrl: '', pin: '123456', autoSync: false, lastSyncedAt: null };
  }
}

export function saveSyncConfig(config: SyncConfig): void {
  try {
    localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(config));
  } catch (err) {
    console.error('Không thể lưu cấu hình đồng bộ:', err);
  }
}

interface GasResponse<T = unknown> {
  ok: boolean;
  error?: string;
  message?: string;
  data?: T;
  url?: string;
  spreadsheetName?: string;
  syncedAt?: string;
}

async function callAppsScript<T = unknown>(
  scriptUrl: string,
  payload: Record<string, unknown>
): Promise<GasResponse<T>> {
  const url = scriptUrl.trim();
  if (!url) {
    throw new Error('Vui lòng nhập đường dẫn Google Apps Script Web App.');
  }

  // Send as text/plain to prevent CORS preflight OPTIONS failure on Google Apps Script
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });

  const text = await res.text();
  try {
    const json = JSON.parse(text) as GasResponse<T>;
    if (!json.ok) {
      throw new Error(json.error || 'Lỗi không xác định từ Google Apps Script.');
    }
    return json;
  } catch (err) {
    if (err instanceof Error && err.message !== text) {
      throw err;
    }
    throw new Error(
      'Không đọc được phản hồi JSON từ Apps Script. Kiểm tra lại quyền truy cập "Bất kỳ ai (Anyone)" khi Deploy.'
    );
  }
}

export async function initGoogleSheets(config: SyncConfig): Promise<{
  message: string;
  spreadsheetName?: string;
}> {
  const res = await callAppsScript(config.scriptUrl, {
    action: 'init',
    pin: config.pin,
  });
  return {
    message: res.message || 'Kết nối thành công!',
    spreadsheetName: res.spreadsheetName,
  };
}

export async function pushDataToGoogleSheets(
  config: SyncConfig,
  data: AppData,
  passphrase?: string | null
): Promise<{ syncedAt: string; message: string }> {
  const payloadData = passphrase ? await encryptSensitiveAppData(data, passphrase) : data;
  const res = await callAppsScript(config.scriptUrl, {
    action: 'push',
    pin: config.pin,
    data: payloadData,
  });
  return {
    syncedAt: res.syncedAt || new Date().toISOString(),
    message:
      res.message ||
      (passphrase
        ? 'Đã mã hóa thông tin nhạy cảm & lưu lên Google Sheets!'
        : 'Đã đẩy dữ liệu lên Google Sheets!'),
  };
}

export async function pullDataFromGoogleSheets(
  config: SyncConfig,
  passphrase?: string | null
): Promise<{ data: Partial<AppData>; syncedAt: string }> {
  const res = await callAppsScript<Partial<AppData>>(config.scriptUrl, {
    action: 'pull',
    pin: config.pin,
  });
  let incoming = res.data || {};
  if (passphrase && incoming.settings) {
    incoming = await decryptSensitiveAppData(normalizeAppData(incoming), passphrase);
  }
  return {
    data: incoming,
    syncedAt: res.syncedAt || new Date().toISOString(),
  };
}

export async function uploadImageToGoogleDrive(
  config: SyncConfig,
  fileName: string,
  dataUrl: string
): Promise<string> {
  const res = await callAppsScript(config.scriptUrl, {
    action: 'uploadImage',
    pin: config.pin,
    fileName,
    dataUrl,
  });
  if (!res.url) {
    throw new Error('Không nhận được đường dẫn ảnh từ Google Drive.');
  }
  return res.url;
}
