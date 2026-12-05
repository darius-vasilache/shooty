import { describe, expect, it } from "vitest";
import { pathUrl, premiereXml } from "../src/main/editors.js";

describe("Premiere export", () => {
  it("writes file addresses Premiere reads on Windows and macOS", () => {
    expect(pathUrl("C:\\Shoot\\02 - Biserica\\C0001.MP4")).toBe("file://localhost/C%3a/Shoot/02%20-%20Biserica/C0001.MP4");
    expect(pathUrl("/Volumes/NAS/Nuntă/DSC00001.JPG")).toBe("file://localhost/Volumes/NAS/Nunt%C4%83/DSC00001.JPG");
  });

  it("makes a bin per place with clips, stills, labels and picks", () => {
    const xml = premiereXml("Nunta Ioana & Andrei", [
      { name: "01 - Acasă", items: [{ path: "/s/01/C0001.MP4", kind: "video", durationSec: 12, label: "Red", pick: true }] },
      { name: "02 - Biserica", items: [{ path: "/s/02/DSC1.JPG", kind: "photo", rating: 3 }] },
      { name: "Empty", items: [] },
    ]);
    expect(xml).toContain("<name>Nunta Ioana &amp; Andrei</name>");
    expect(xml.match(/<bin>/g)).toHaveLength(2);
    expect(xml).toContain("<duration>300</duration>");
    expect(xml).toContain("<stillframe>TRUE</stillframe>");
    expect(xml).toContain("<label2>Rose</label2>");
    expect(xml).toContain("<good>TRUE</good>");
    expect(xml).toContain("★★★");
    expect(xml).not.toContain("Empty");
  });
});
