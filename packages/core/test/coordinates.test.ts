import { describe, expect, it } from "vitest";
import { formatPosition, parseCoordinates } from "../src/coordinates.js";

describe("formatPosition", () => {
  it("writes four decimals with the language's decimal mark and hemisphere letters", () => {
    expect(formatPosition({ lat: 44.42681, lon: 26.10252 }, "en-GB")).toBe("44.4268 N · 26.1025 E");
    expect(formatPosition({ lat: 44.42681, lon: 26.10252 }, "ro-RO")).toBe("44,4268 N · 26,1025 E");
    expect(formatPosition({ lat: -33.85, lon: -151.2 }, "en-GB")).toBe("33.8500 S · 151.2000 W");
  });
});

const near = (p: { lat: number; lon: number } | null, lat: number, lon: number) => {
  expect(p).not.toBeNull();
  expect(p!.lat).toBeCloseTo(lat, 4);
  expect(p!.lon).toBeCloseTo(lon, 4);
};

describe("parseCoordinates", () => {
  it("reads plain coordinates in the usual ways", () => {
    near(parseCoordinates("44.4268, 26.1025"), 44.4268, 26.1025);
    near(parseCoordinates("44.4268 26.1025"), 44.4268, 26.1025);
    near(parseCoordinates("44,4268 26,1025"), 44.4268, 26.1025);
    near(parseCoordinates("44,4268; 26,1025"), 44.4268, 26.1025);
    near(parseCoordinates("-33.8568, 151.2153"), -33.8568, 151.2153);
    near(parseCoordinates("33.8568 S, 70.5 W"), -33.8568, -70.5);
  });

  it("reads degrees, minutes and seconds", () => {
    near(parseCoordinates(`44°25'36.5"N 26°06'09.0"E`), 44.426806, 26.1025);
    near(parseCoordinates("44°25′36.5″N, 26°06′09.0″E"), 44.426806, 26.1025);
    near(parseCoordinates(`33°51'24.5"S 151°12'55.1"E`), -33.856806, 151.215306);
  });

  it("reads map links", () => {
    near(parseCoordinates("https://www.google.com/maps/place/Biserica/@44.4396,26.0963,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d44.43971!4d26.09644"), 44.43971, 26.09644);
    near(parseCoordinates("https://www.google.com/maps/@44.4396,26.0963,15z"), 44.4396, 26.0963);
    near(parseCoordinates("https://maps.google.com/?q=44.4396,26.0963"), 44.4396, 26.0963);
    near(parseCoordinates("https://maps.apple.com/?ll=44.4396,26.0963&q=Biserica"), 44.4396, 26.0963);
    near(parseCoordinates("https://maps.apple.com/?address=Bucharest&coordinate=44.4396,26.0963"), 44.4396, 26.0963);
    near(parseCoordinates("https://www.openstreetmap.org/?mlat=44.4396&mlon=26.0963#map=17/44.4400/26.0900"), 44.4396, 26.0963);
    near(parseCoordinates("https://www.openstreetmap.org/#map=17/44.4396/26.0963"), 44.4396, 26.0963);
  });

  it("refuses what it can't read without the internet, or nonsense", () => {
    expect(parseCoordinates("https://maps.app.goo.gl/AbCdEf123")).toBeNull();
    expect(parseCoordinates("Biserica Sf. Nicolae")).toBeNull();
    expect(parseCoordinates("123.4, 26.1")).toBeNull();
    expect(parseCoordinates("0, 0")).toBeNull();
    expect(parseCoordinates("")).toBeNull();
  });
});
