import { describe, expect, it } from "vitest";
import { isLoopbackRequest, isSameOriginRequest } from "@/server/request-origin";

describe("local production request boundary", () => {
  it.each([
    "http://localhost:3000/api/ai/extract",
    "http://127.0.0.1:3000/api/ai/extract",
    "http://[::1]:3000/api/ai/extract",
  ])("allows loopback URL %s", (url) => {
    expect(isLoopbackRequest(new Request(url))).toBe(true);
  });

  it("does not treat a public hostname as local", () => {
    expect(
      isLoopbackRequest(new Request("https://lanji.example.com/api/ai/extract")),
    ).toBe(false);
  });

  it("uses the browser-facing Host header for same-origin checks", () => {
    const request = new Request("http://localhost:3000/api/ai/providers", {
      headers: {
        host: "127.0.0.1:3000",
        origin: "http://127.0.0.1:3000",
      },
    });

    expect(isSameOriginRequest(request)).toBe(true);
  });

  it("rejects a mismatched browser origin", () => {
    const request = new Request("http://localhost:3000/api/ai/providers", {
      headers: {
        host: "127.0.0.1:3000",
        origin: "https://malicious.example",
      },
    });

    expect(isSameOriginRequest(request)).toBe(false);
  });
});
