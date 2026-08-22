import type { RawAttachment } from "@/domain/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const ATTACHMENT_BUCKET = "lanji-attachments";
export const MAX_ATTACHMENT_COUNT = 10;
export const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024;
export const MAX_ATTACHMENT_TOTAL_SIZE = 60 * 1024 * 1024;

const DATABASE_NAME = "lanji-evidence-files";
const DATABASE_VERSION = 1;
const STORE_NAME = "attachments";
const memoryFallback = new Map<string, Blob>();

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("附件存储无法打开。"));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const request = action(transaction.objectStore(STORE_NAME));
    let result: T;
    request.onsuccess = () => {
      result = request.result;
    };
    request.onerror = () => reject(request.error ?? new Error("附件存储操作失败。"));
    transaction.oncomplete = () => {
      database.close();
      resolve(result);
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("附件存储事务失败。"));
    };
  });
}

export async function saveLocalAttachment(storageKey: string, file: Blob): Promise<void> {
  if (typeof indexedDB === "undefined") {
    memoryFallback.set(storageKey, file);
    return;
  }
  await withStore("readwrite", (store) => store.put(file, storageKey));
}

export async function readLocalAttachment(storageKey: string): Promise<Blob | null> {
  if (typeof indexedDB === "undefined") {
    return memoryFallback.get(storageKey) ?? null;
  }
  const result = await withStore<Blob | undefined>("readonly", (store) =>
    store.get(storageKey),
  );
  return result ?? null;
}

export async function deleteLocalAttachment(storageKey: string): Promise<void> {
  if (typeof indexedDB === "undefined") {
    memoryFallback.delete(storageKey);
    return;
  }
  await withStore("readwrite", (store) => store.delete(storageKey));
}

export async function readAttachmentBlob(attachment: RawAttachment): Promise<Blob | null> {
  if (attachment.storage === "local") {
    return readLocalAttachment(attachment.storageKey);
  }
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .download(attachment.storageKey);
  return error ? null : data;
}

export function attachmentKind(mimeType: string): RawAttachment["kind"] {
  return mimeType.startsWith("image/") ? "image" : "file";
}

export function formatAttachmentSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(size >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

export function validateAttachmentFiles(files: File[]): string | null {
  if (files.length > MAX_ATTACHMENT_COUNT) {
    return `一次最多上传 ${MAX_ATTACHMENT_COUNT} 个附件。`;
  }
  const oversized = files.find((file) => file.size > MAX_ATTACHMENT_SIZE);
  if (oversized) {
    return `${oversized.name} 超过 20 MB，请压缩后再上传。`;
  }
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  if (totalSize > MAX_ATTACHMENT_TOTAL_SIZE) {
    return "本次附件总大小不能超过 60 MB。";
  }
  return null;
}

export function safeStorageName(name: string): string {
  const normalized = name.normalize("NFKC").replace(/[^\p{L}\p{N}._-]+/gu, "-");
  return normalized.replace(/^-+|-+$/g, "").slice(0, 120) || "attachment";
}
