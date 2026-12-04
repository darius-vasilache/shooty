<div align="center">

# 📍 Shooty

**Filmează oriunde. Acasă găsești totul deja sortat pe locații.**

Un instrument open source, offline și care îți respectă intimitatea, pentru fotografi și videografi.
Telefonul ține minte *unde* ai fost. Calculatorul sortează *ce* ai filmat.

[![Licență: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
![Status: alpha](https://img.shields.io/badge/status-alpha-orange)
![Offline](https://img.shields.io/badge/works-100%25%20offline-success)

[English](README.md) · **Română**

</div>

---

> **🚧 E abia la început.** Aplicația de PC merge cu date demo; urmează aplicația de telefon. Citește [specificația](docs/SPEC.md) (în engleză), deschide un issue sau dă-i o stea ca să urmărești proiectul.

![Shooty Desktop: verificare](docs/images/desktop-review-ro.jpg)

## Problema

O zi de nuntă: pregătirile acasă, cununia la câțiva kilometri distanță, ședința foto în pădure, petrecerea la restaurant. Un festival: cinci scene, trei zile.

Vii acasă cu mii de fișiere numite `DSC04821.ARW` și `C0153.MP4` și pierzi prima oră de montaj ca să afli ce s-a filmat unde.

## Cum funcționează

```
   📱 La filmare                                 💻 Acasă
 ┌───────────────────────┐                   ┌──────────────────────────────┐
 │ • îți notează locația │  fișier .shooty   │ • citește folderele de pe    │
 │ • sincronizează       │ ───────────────▶  │   carduri                    │
 │   ceasurile camerelor │  AirDrop / USB /  │ • potrivește fiecare fișier  │
 │ • markere, notițe,    │  Wi-Fi local      │   cu o locație după oră      │
 │   in/out, good/bad    │                   │ • mută fișierele în foldere, │
 └───────────────────────┘                   │   bin-uri sau ambele         │
                                             └──────────────────────────────┘
```

1. **Înainte de filmare**, alegi tipul de eveniment (*Nuntă*, *Festival*, *Ședință foto*… sau unul al tău, cu nume, iconiță, locațiile obișnuite și setări) și apeși Start.
2. **În timpul filmării**, telefonul notează discret, în fundal, schimbările importante de locație. Oricând poți apăsa și **Alege locația curentă**.
3. **Sincronizezi fiecare cameră** în câteva secunde: fotografiezi un QR cu ora exactă de pe telefon sau îndrepți telefonul spre ecranul camerei.
4. **Notezi din mers**: markere și notițe, take-uri bune și proaste, puncte aproximative de in și out.
5. **Acasă**, încarci folderele de pe carduri și raportul `.shooty` în Shooty Desktop. Verifici grupurile, le ajustezi și aplici.

```
Nunta_2026-06-14/
├── 01 - Acasă la mireasă/
├── 02 - Biserica/
├── 03 - Pădure/
└── 04 - Restaurant/
```

## Funcții

| | |
|---|---|
| 📍 **Grupare pe locații** | Grupare automată, locații predefinite sau alese manual, combinate cum are nevoie fiecare filmare |
| ⏱️ **Sincronizarea ceasului** | QR live sau citirea ecranului camerei, pentru fiecare aparat. Fără hardware de timecode |
| 🎬 **Foto și video** | RAW, JPEG, HEIF și video de la Canon, Sony, Nikon, Fujifilm, Panasonic și altele |
| 🗂️ **Foldere și/sau bin-uri** | Organizare pe disc, în programul de montaj sau ambele |
| 📝 **Notițe live** | Markere, notițe, in/out aproximativ, take-uri bune/proaste, puse pe timecode-ul filmărilor |
| 🌍 **Geotagging** | Scrie coordonatele GPS în poze (fișiere XMP alăturate pentru RAW) |
| 👥 **Echipe** | Combină rapoartele mai multor fotografi, cu aceleași nume de locații pentru toți |
| 🗺️ **Hărți offline** | Pachete de regiuni OpenStreetMap, fără cereri live către servere de hărți |
| ↩️ **În siguranță** | Previzualizare înainte de orice mutare, nu suprascrie nimic, undo complet |
| 🌐 **Engleză și română** | Alegi limba din setări sau o lași pe cea a dispozitivului |
| 🗓️ **Tipuri de evenimente** | Configurări salvate cu nume, iconiță, locații obișnuite, grupare și structura folderelor. Alegi una și apeși Start. Le poți partaja ca fișiere |

## Compatibil cu

| | Fără plugin | Cu pluginul Shooty |
|---|---|---|
| **DaVinci Resolve** | — | Bin-uri, markere, culori pe clipuri, in/out |
| **Adobe Premiere Pro** | Import XML cu bin-uri și markere | Import dintr-un clic, etichete |
| **Adobe Lightroom Classic** | Foldere, GPS și rating-uri la import | Colecții pe locații, marcaje pick/reject |

## Intimitate

Shooty e construit astfel încât **istoricul locațiilor tale să nu părăsească niciodată dispozitivele tale**.

- Fără conturi, fără cloud, fără servere.
- Totul merge în modul avion.
- **Statistici anonime opționale, oprite implicit.**
  - Doar intervale („100-499 fișiere”), niciodată locații, nume, fișiere sau identificatori.
  - Lista completă a ce se poate trimite e [un singur fișier pe care îl poți citi](packages/core/src/telemetry.ts).
- Rapoartele se mută doar cum alegi tu: AirDrop, USB, card SD sau transfer direct în rețeaua locală.
- Hărțile și numele locurilor vin din date offline incluse în aplicație sau descărcate doar când ceri tu.

## Descărcare

Descarcă Shooty Desktop din [**Releases**](https://github.com/darius-vasilache/shooty/releases):

| | |
|---|---|
| 🍎 **macOS** 12+ | `.dmg` pentru cip Apple (`arm64`) sau Intel (`x64`) |
| 🪟 **Windows** 10/11 | installer `.exe` (`x64` sau `arm64`), în engleză sau română |

Aplicațiile nu sunt încă semnate cu certificate plătite, așa că la prima pornire e nevoie de un clic în plus. Pagina release-ului explică cum.

Aplicația de telefon pentru iOS și Android urmează.

## Structura proiectului

```
shooty/
├── packages/core           # ✅ TypeScript comun: raport, sincronizare, grupare, tipuri de evenimente, traduceri, statistici
├── packages/design-tokens  # ✅ culori, fonturi, spațieri, animații pentru toate aplicațiile
├── apps/desktop            # ✅ Electron (macOS și Windows)
├── apps/mobile             # React Native + Expo (iOS și Android)
├── plugins/resolve     # DaVinci Resolve (Lua)
├── plugins/premiere    # Premiere Pro (UXP)
├── plugins/lightroom   # Lightroom Classic (Lua)
└── docs/               # specificație și documentație
```

## Dezvoltare

Ai nevoie de Node.js 22+ și pnpm (`npm install -g pnpm@10`).

```bash
npm install -g pnpm@10
pnpm install
pnpm desktop                      # pornește aplicația de PC
pnpm demo ~/Desktop/shooty-demo   # generează o filmare demo (are nevoie de ImageMagick)
pnpm test
```

Pașii detaliați (în engleză) sunt în [apps/desktop/README.md](apps/desktop/README.md), iar construirea installerelor și publicarea unui release în [docs/RELEASING.md](docs/RELEASING.md).

## Plan

- [ ] **M1 — Poze**: notițe pe telefon + sincronizare QR → grupare, mutare și geotagging pe calculator *(PC ✅, urmează telefonul)*
- [ ] **M2 — Video**: metadata video, sincronizare QR în clipuri, XML pentru Premiere, script pentru Resolve
- [ ] **M3 — Notițe**: markere, notițe, in/out, good/bad în Resolve, Premiere și Lightroom
- [ ] **M4 — Echipe și confort**: mai mulți operatori, transfer pe Wi-Fi local, citirea ecranului camerei, hărți offline
- [ ] **M5 — Pluginuri complete**: Premiere UXP, Lightroom Classic

Detalii în [docs/SPEC.md](docs/SPEC.md).

## Contribuții

Shooty e abia la început, deci acum e cel mai bun moment să-l modelezi. Idei, fluxuri de lucru din filmările tale și mostre de metadata de la camere sunt binevenite. Deschide un issue (în română sau engleză).

## Licență

[GPL-3.0](LICENSE). Date de hartă © contribuitorii [OpenStreetMap](https://www.openstreetmap.org/copyright).

---

<div align="center">

Făcut în România 🇷🇴

</div>
