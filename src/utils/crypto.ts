import type { AppData } from '../types';

const ENC_PREFIX = 'ENCv1:';
const PBKDF2_ITERATIONS = 120_000;

export interface EncryptedEnvelope {
  __enc: 'AES-GCM-v1';
  salt: string;
  iv: string;
  ct: string;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptText(plain: string, passphrase: string): Promise<string> {
  if (!plain || plain.startsWith(ENC_PREFIX)) return plain;
  const salt = new Uint8Array(new ArrayBuffer(16));
  const iv = new Uint8Array(new ArrayBuffer(12));
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);
  const key = await deriveKey(passphrase, salt);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plain)
  );
  return `${ENC_PREFIX}${toBase64(salt)}:${toBase64(iv)}:${toBase64(new Uint8Array(cipherBuf))}`;
}

export async function decryptText(value: string, passphrase: string): Promise<string> {
  if (!value || !value.startsWith(ENC_PREFIX)) return value;
  const parts = value.slice(ENC_PREFIX.length).split(':');
  if (parts.length !== 3) throw new Error('Dữ liệu mã hóa không hợp lệ');
  const key = await deriveKey(passphrase, fromBase64(parts[0]));
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(parts[1]) },
    key,
    fromBase64(parts[2])
  );
  return new TextDecoder().decode(plainBuf);
}

export async function encryptJson(obj: unknown, passphrase: string): Promise<EncryptedEnvelope> {
  const token = await encryptText(JSON.stringify(obj), passphrase);
  const [salt, iv, ct] = token.slice(ENC_PREFIX.length).split(':');
  return { __enc: 'AES-GCM-v1', salt, iv, ct };
}

export async function decryptJson<T>(env: EncryptedEnvelope, passphrase: string): Promise<T> {
  const token = `${ENC_PREFIX}${env.salt}:${env.iv}:${env.ct}`;
  const raw = await decryptText(token, passphrase);
  return JSON.parse(raw) as T;
}

export function isEncryptedEnvelope(val: unknown): val is EncryptedEnvelope {
  return (
    typeof val === 'object' &&
    val !== null &&
    (val as Record<string, unknown>).__enc === 'AES-GCM-v1' &&
    typeof (val as Record<string, unknown>).ct === 'string'
  );
}

export function isEncryptedString(val: unknown): boolean {
  return typeof val === 'string' && val.startsWith(ENC_PREFIX);
}

// Encrypt only sensitive personal, banking & contract fields for Sheets/Backup sync
async function transformSensitiveFields(
  data: AppData,
  passphrase: string,
  fn: (v: string, p: string) => Promise<string>
): Promise<AppData> {
  const l = data.settings.landlord;
  const b = data.settings.bank;

  const [
    landlordCccd,
    landlordPhone,
    landlordAddress,
    bankAccountNo,
    tenants,
    contracts,
  ] = await Promise.all([
    fn(l.cccdNumber, passphrase),
    fn(l.phone, passphrase),
    fn(l.address, passphrase),
    fn(b.accountNo, passphrase),
    Promise.all(
      data.tenants.map(async (t) => ({
        ...t,
        phone: await fn(t.phone, passphrase),
        dob: await fn(t.dob, passphrase),
        cccdNumber: await fn(t.cccdNumber, passphrase),
        cccdIssueDate: await fn(t.cccdIssueDate, passphrase),
        cccdIssuePlace: await fn(t.cccdIssuePlace, passphrase),
        permanentAddress: await fn(t.permanentAddress, passphrase),
        cccdFrontUrl: await fn(t.cccdFrontUrl, passphrase),
        cccdBackUrl: await fn(t.cccdBackUrl, passphrase),
        residenceNote: await fn(t.residenceNote, passphrase),
      }))
    ),
    Promise.all(
      data.contracts.map(async (c) => ({
        ...c,
        customTerms: await fn(c.customTerms, passphrase),
        notes: await fn(c.notes, passphrase),
      }))
    ),
  ]);

  return {
    ...data,
    settings: {
      ...data.settings,
      landlord: {
        ...l,
        cccdNumber: landlordCccd,
        phone: landlordPhone,
        address: landlordAddress,
      },
      bank: { ...b, accountNo: bankAccountNo },
    },
    tenants,
    contracts,
  };
}

export function encryptSensitiveAppData(data: AppData, passphrase: string): Promise<AppData> {
  return transformSensitiveFields(data, passphrase, encryptText);
}

export function decryptSensitiveAppData(data: AppData, passphrase: string): Promise<AppData> {
  return transformSensitiveFields(data, passphrase, decryptText);
}
