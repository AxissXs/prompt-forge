import { describe, it, expect } from "vitest";
import { safeHttpUrl, safeAvatarUrl } from "../src/utils/urls";

describe("safeHttpUrl", () => {
  it("accepts http/https URLs", () => {
    expect(safeHttpUrl("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(safeHttpUrl(" http://x.dev ")).toBe("http://x.dev/");
  });

  it("rejects scriptable and non-http schemes", () => {
    expect(safeHttpUrl("javascript:alert(1)")).toBeUndefined();
    expect(safeHttpUrl("JaVaScRiPt:alert(1)")).toBeUndefined();
    expect(safeHttpUrl("data:text/html,<script>1</script>")).toBeUndefined();
    expect(safeHttpUrl("vbscript:msgbox")).toBeUndefined();
    expect(safeHttpUrl("//evil.example/phish")).toBeUndefined();
    expect(safeHttpUrl("/relative/path")).toBeUndefined();
    expect(safeHttpUrl("")).toBeUndefined();
    expect(safeHttpUrl(null)).toBeUndefined();
    expect(safeHttpUrl(undefined)).toBeUndefined();
  });
});

describe("safeAvatarUrl", () => {
  it("allows https and data:image avatars only", () => {
    expect(safeAvatarUrl("https://cdn.example/a.png")).toBeTruthy();
    expect(safeAvatarUrl("data:image/png;base64,iVBOR")).toBe("data:image/png;base64,iVBOR");
    expect(safeAvatarUrl("data:text/html,hi")).toBeUndefined();
    expect(safeAvatarUrl("javascript:alert(1)")).toBeUndefined();
  });
});
