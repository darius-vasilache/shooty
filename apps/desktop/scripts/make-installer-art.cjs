// Draws the installer artwork in the app's own look (black, Rec red, Michroma / Tiny5):
//   build/installer-sidebar.bmp  Windows installer, welcome and finish pages (164×314)
//   build/installer-header.bmp   Windows installer, other pages (150×57)
//   build/dmg-background.png     macOS disk image window (540×380, plus @2x)
//
//   node scripts/make-installer-art.cjs
//
// Needs Playwright with Chromium (to draw) and Python with Pillow (NSIS wants 24-bit BMP).
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const root = join(__dirname, "..");
const font = (pkg, file) => `data:font/woff2;base64,${readFileSync(join(root, "node_modules", pkg, "files", file)).toString("base64")}`;
const icon = `data:image/png;base64,${readFileSync(join(root, "build", "icon.png")).toString("base64")}`;

const css = `
  @font-face { font-family: Michroma; src: url(${font("@fontsource/michroma", "michroma-latin-400-normal.woff2")}); }
  @font-face { font-family: Michroma; src: url(${font("@fontsource/michroma", "michroma-latin-ext-400-normal.woff2")}); unicode-range: U+0100-024F, U+0218-021B; }
  @font-face { font-family: Tiny5; src: url(${font("@fontsource/tiny5", "tiny5-latin-400-normal.woff2")}); }
  @font-face { font-family: Tiny5; src: url(${font("@fontsource/tiny5", "tiny5-latin-ext-400-normal.woff2")}); unicode-range: U+0100-024F, U+0218-021B; }
  * { margin: 0; box-sizing: border-box; }
  html, body { background: #000; color: #fff; overflow: hidden; }
  .display { font-family: Michroma; letter-spacing: 0.02em; }
  .label { font-family: Tiny5; text-transform: uppercase; letter-spacing: 0.08em; color: #8c8c8c; }
  .rec { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #ff453a; }
`;

const art = {
  "installer-sidebar": {
    width: 164,
    height: 314,
    html: `
      <div style="position:absolute; inset:0; padding:22px 18px; display:flex; flex-direction:column;">
        <img src="${icon}" width="56" height="56" style="display:block" />
        <div class="display" style="font-size:18px; margin-top:22px;">SHOOTY</div>
        <div style="height:2px; width:36px; background:#ff453a; margin:14px 0 12px;"></div>
        <div class="label" style="font-size:11px; line-height:1.5;">Foto · video<br/>sortate pe<br/>locații</div>
        <div style="flex:1"></div>
        <div class="label" style="font-size:10px; display:flex; align-items:flex-start; gap:7px; line-height:1.5;"><span class="rec" style="margin-top:3px"></span><span>Open source<br/>GPL-3.0</span></div>
      </div>`,
  },
  "installer-header": {
    width: 150,
    height: 57,
    html: `
      <div style="position:absolute; inset:0; display:flex; align-items:center; gap:10px; padding:0 12px;">
        <img src="${icon}" width="30" height="30" />
        <div class="display" style="font-size:14px;">SHOOTY</div>
      </div>`,
  },
  "dmg-background": {
    width: 540,
    height: 380,
    html: `
      <div style="position:absolute; left:32px; top:30px; display:flex; align-items:center; gap:10px;">
        <span class="rec"></span><span class="display" style="font-size:18px;">SHOOTY</span>
      </div>
      <!-- Between the app (x 150) and Applications (x 390), at the icons' height (y 190). -->
      <div style="position:absolute; left:222px; top:189px; width:88px; height:2px; background:#ff453a;"></div>
      <div style="position:absolute; left:306px; top:184px; width:0; height:0; border-left:10px solid #ff453a; border-top:6px solid transparent; border-bottom:6px solid transparent;"></div>
      <div class="label" style="position:absolute; left:0; right:0; bottom:34px; text-align:center; font-size:12px;">Trage în Applications · Drag to Applications</div>`,
  },
};

(async () => {
  const browser = await chromium.launch();
  for (const [name, { width, height, html }] of Object.entries(art)) {
    for (const scale of name === "dmg-background" ? [1, 2] : [1]) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
      await page.setContent(`<!doctype html><style>${css}</style><body style="width:${width}px;height:${height}px;position:relative">${html}</body>`);
      await page.evaluate(() => document.fonts.ready);
      const png = join(root, "build", `${name}${scale === 2 ? "@2x" : ""}.png`);
      await page.screenshot({ path: png });
      await page.close();
      if (name.startsWith("installer")) {
        execFileSync("python3", ["-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2])", png, png.replace(/\.png$/, ".bmp")]);
        execFileSync("rm", [png]);
      }
    }
  }
  await browser.close();
  console.log("installer artwork written to build/");
})();
