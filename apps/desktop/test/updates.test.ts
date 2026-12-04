import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: { getVersion: () => "0.1.0", isPackaged: false }, shell: {} }));
const { compareVersions, networkProblem, newestRelease } = await import("../src/main/updates.js");

describe("versions", () => {
  it("orders releases and pre-releases", () => {
    expect(compareVersions("0.2.0", "0.1.9")).toBe(1);
    expect(compareVersions("v0.10.0", "0.9.0")).toBe(1);
    expect(compareVersions("0.2.0-beta.1", "0.2.0")).toBe(-1);
    expect(compareVersions("0.2.0-beta.10", "0.2.0-beta.2")).toBe(1);
    expect(compareVersions("0.2.0-alpha.1", "0.2.0-beta.1")).toBe(-1);
    expect(compareVersions("1.0.0", "v1.0.0")).toBe(0);
  });

  it("offers pre-releases only to people already on one, and never drafts", () => {
    const releases = [
      { tag_name: "v0.3.0-beta.1", html_url: "b", draft: false, prerelease: true },
      { tag_name: "v0.2.0", html_url: "r", draft: false, prerelease: false },
      { tag_name: "v0.4.0", html_url: "d", draft: true, prerelease: false },
    ];
    expect(newestRelease(releases, "0.1.0")?.tag_name).toBe("v0.2.0");
    expect(newestRelease(releases, "0.1.0-alpha.1")?.tag_name).toBe("v0.3.0-beta.1");
    expect(newestRelease([], "0.1.0")).toBeNull();
  });
});

describe("network problems", () => {
  it("names what the user can fix", () => {
    expect(networkProblem(new Error("net::ERR_INTERNET_DISCONNECTED"))).toBe("offline");
    expect(networkProblem(Object.assign(new TypeError("fetch failed"), { cause: new Error("self-signed certificate in certificate chain") }))).toBe("certificate");
    expect(networkProblem(new Error("net::ERR_PROXY_CONNECTION_FAILED"))).toBe("connection");
    expect(networkProblem(new Error("HTTP 500 for a range"))).toBe("HTTP 500 for a range");
  });
});
