import "server-only";

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { AiProviderId } from "@/domain/ai-config";

const execFileAsync = promisify(execFile);
const KEYCHAIN_SERVICE = "top.lantian.lanji.ai-provider";
const memoryCredentials = new Map<AiProviderId, string>();
const loadedCredentials = new Set<AiProviderId>();
const credentialLoads = new Map<AiProviderId, Promise<string | null>>();

async function runSecurity(args: string[]): Promise<string> {
  const result = await execFileAsync("/usr/bin/security", args, {
    encoding: "utf8",
    maxBuffer: 32_000,
  });
  return result.stdout.trim();
}

export function credentialStoreLabel(): string {
  return process.platform === "darwin" ? "macOS 钥匙串" : "当前服务进程";
}

export async function getProviderCredential(
  providerId: AiProviderId,
): Promise<string | null> {
  if (process.platform !== "darwin") {
    return memoryCredentials.get(providerId) ?? null;
  }

  if (loadedCredentials.has(providerId)) {
    return memoryCredentials.get(providerId) ?? null;
  }

  const activeLoad = credentialLoads.get(providerId);
  if (activeLoad) return activeLoad;

  const load = runSecurity([
    "find-generic-password",
    "-a",
    providerId,
    "-s",
    KEYCHAIN_SERVICE,
    "-w",
  ])
    .then((credential) => {
      memoryCredentials.set(providerId, credential);
      return credential;
    })
    .catch(() => null)
    .finally(() => {
      loadedCredentials.add(providerId);
      credentialLoads.delete(providerId);
    });
  credentialLoads.set(providerId, load);
  return load;
}

export async function saveProviderCredential(
  providerId: AiProviderId,
  apiKey: string,
): Promise<void> {
  if (process.platform !== "darwin") {
    memoryCredentials.set(providerId, apiKey);
    return;
  }

  await runSecurity([
    "add-generic-password",
    "-U",
    "-a",
    providerId,
    "-s",
    KEYCHAIN_SERVICE,
    "-w",
    apiKey,
  ]);
  memoryCredentials.set(providerId, apiKey);
  loadedCredentials.add(providerId);
}

export async function deleteProviderCredential(
  providerId: AiProviderId,
): Promise<void> {
  if (process.platform !== "darwin") {
    memoryCredentials.delete(providerId);
    return;
  }

  try {
    await runSecurity([
      "delete-generic-password",
      "-a",
      providerId,
      "-s",
      KEYCHAIN_SERVICE,
    ]);
  } catch {
    // Deleting an already absent credential is idempotent.
  }
  memoryCredentials.delete(providerId);
  loadedCredentials.add(providerId);
}
