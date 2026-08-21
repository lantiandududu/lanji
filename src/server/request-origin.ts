import "server-only";

const LOOPBACK_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  try {
    const requestHost = request.headers.get("host") ?? new URL(request.url).host;
    return new URL(origin).host.toLowerCase() === requestHost.toLowerCase();
  } catch {
    return false;
  }
}

export function isLoopbackRequest(request: Request): boolean {
  try {
    return LOOPBACK_HOSTNAMES.has(new URL(request.url).hostname.toLowerCase());
  } catch {
    return false;
  }
}
