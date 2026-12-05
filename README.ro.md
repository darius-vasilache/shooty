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

> **🚧 Alpha.** Shooty Desktop sortează deja carduri reale (poze și clipuri) pe Windows și macOS; aplicația de iPhone e un prim prototip. Citește [specificația](docs/SPEC.md) (în engleză), deschide un issue sau dă-i o stea ca să urmărești proiectul.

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

### În Shooty Desktop, acum

| | |
|---|---|
| 📍 **Grupare pe locații** | Locațiile vin din raportul de pe telefon, din GPS-ul fișierelor (telefoane, unele camere) sau din locurile tale salvate (studioul, biserica unde filmezi des). Redenumești, unești, adaugi o locație din coordonate, un link de hartă sau un pin pe hartă |
| 🔍 **Verifici înainte să se mute ceva** | Fiecare locație cu pozele și clipurile ei; **De verificat** adună fișierele fără locație sau cu ora nesigură. Vedere pe locație pentru grupuri mari, poze pe tot ecranul, clipurile se derulează la hover (filmările log arătate în Rec.709) |
| ⭐ **Selecție și marcaje** | Clic, Ctrl/⌘ și Shift ca să selectezi, tragi pe o locație; stele, steaguri ales / respins și etichete de culoare, și din tastatură. Salvate în câmpuri XMP standard (rating, etichetă, ales) când se mută fișierele |
| 📷 **Camere și ceasuri** | Un rând pe aparat, cu nume prietenoase (ILCE-7M4 → α7 IV); redenumești o cameră, muți fișiere pe altă cameră sau îi corectezi ceasul după o poză a cărei oră reală o știi |
| 🗂️ **Foldere și nume de fișiere** | Structura ta de foldere și nume de fișiere din etichete (`{date}`, `{place}`, `{seq}`, `{camera}`, `{operator}`…), cu exemplu pe loc |
| 🗺️ **Hărți offline** | O hartă mică a lumii e inclusă; îți descarci o dată țara (drumuri, străzi sau clădiri) și locațiile primesc nume reale („Biserica Sf. Nicolae”, un parc, cartierul). Descărcarea e singurul moment în care aplicația iese pe internet |
| ⚡ **Rapid pe NAS** | Fișierele se citesc o singură dată: la redeschidere sunt doar verificate, iar previzualizările stau într-un cache pe care îl controlezi (loc, limită, golire) |
| 🕘 **Proiecte recente** | Fiecare sesiune se salvează din mers; o redeschizi cu toate modificările |
| ↩️ **În siguranță** | Previzualizare înainte de orice mutare, nu suprascrie nimic, undo complet (și pentru nume și marcaje) |
| 👥 **Singur sau în echipă** | Câte un bloc pentru fiecare membru, cu folderele și raportul lui |
| 🔄 **Un profil, pe orice dispozitiv** | Configurare la prima pornire (tu, echipa, camerele, locurile, programul de montaj) și **Sincronizează cu celălalt dispozitiv** prin cod QR, fișier sau cod lipit. Fără cont |
| 👾 **Personajul tău** | Un fotograf mic, în pixel art, care seamănă cu tine și se animă cât lucrezi. Îl poți [redesena](docs/CHARACTER.md) |
| 🌐 **Engleză și română** | Alegi limba din setări sau o lași pe cea a dispozitivului |
| 🔧 **Ordine la tine** | Tot ce păstrează aplicația stă într-un singur folder; orice parte din el se poate muta pe alt disc. Actualizările se instalează din aplicație (Windows) |

### Urmează

| | |
|---|---|
| 📱 **Aplicația de telefon** | Îți notează locația, sincronizează ceasurile camerelor cu un QR live sau citind ecranul camerei, markere și notițe, același profil și personaj |
| 📝 **Notițe live** | Markere, notițe, in/out aproximativ, take-uri bune/proaste, puse pe timecode-ul filmărilor |
| 🎞️ **Bin-uri în programul de montaj** | Bin-uri în Resolve și Premiere, colecții în Lightroom, din aceeași verificare |
| 🗓️ **Tipuri de evenimente** | Configurări salvate cu nume, iconiță, locații obișnuite, grupare și structura folderelor. Alegi una și apeși Start; le partajezi ca fișier sau prin QR |

## Compatibil cu

Shooty instalează un mic add-on în programul tău de montaj (Setări › Sesiuni › Programe de montaj). După ce sortezi o sesiune, **Trimite în…** de pe ultimul ecran o aduce acolo:

| | Ce primești |
|---|---|
| **DaVinci Resolve** (gratuit și Studio) | Workspace › Scripts › Shooty: câte un bin pentru fiecare loc, etichetele de culoare ca flag-uri, stelele și pick-urile în comentarii |
| **Adobe Lightroom Classic** | Library › Plug-in Extras: o colecție și un cuvânt-cheie pentru fiecare loc, stele, ales / respins, etichete de culoare |
| **Adobe Premiere Pro** | Un XML de importat (îl pornești din setări): câte un bin pentru fiecare loc, etichete de culoare |

Panourile cu aspectul Shooty în fiecare program vin mai târziu.

## Intimitate

Shooty e construit astfel încât **istoricul locațiilor tale să nu părăsească niciodată dispozitivele tale**.

- Fără conturi, fără cloud, fără servere.
- Totul merge în modul avion.
- **Statistici anonime opționale, oprite implicit.**
  - Doar intervale („100-499 fișiere”), niciodată locații, nume, fișiere sau identificatori.
  - Lista completă a ce se poate trimite e [un singur fișier pe care îl poți citi](packages/core/src/telemetry.ts).
- Rapoartele se mută doar cum alegi tu: AirDrop, USB, card SD sau transfer direct în rețeaua locală.
- Hărțile și numele locurilor vin din date offline incluse în aplicație sau descărcate doar când ceri tu.
- Aplicația iese pe internet doar când îi ceri: descărcarea unei regiuni de hartă sau verificarea actualizărilor (la pornire, se poate opri).

## Descărcare

Shooty Desktop se descarcă din [**Releases**](https://github.com/darius-vasilache/shooty/releases) (primul alpha e acum în test):

| | |
|---|---|
| 🍎 **macOS** 12+ | `.dmg` pentru cip Apple (`arm64`) sau Intel (`x64`) |
| 🪟 **Windows** 10/11 | un singur installer `.exe` pentru `x64` și `arm64`, în engleză sau română |

Pe Windows aplicația se actualizează singură. Pe macOS îți spune când apare o versiune nouă și deschide pagina de descărcare.

Aplicațiile nu sunt încă semnate cu certificate plătite, așa că la prima pornire e nevoie de un clic în plus. Pagina release-ului explică cum.

Aplicația de iPhone e deocamdată un prototip: o construiești pe un Mac ([docs/IOS.md](docs/IOS.md), în engleză); în UE se poate instala și fără App Store, prin AltStore PAL. Android vine mai târziu.

## Structura proiectului

```
shooty/
├── packages/core           # ✅ TypeScript comun: raport, sincronizare, grupare, profil și sync, tipuri de evenimente, traduceri
├── packages/design-tokens  # ✅ culori, fonturi, spațieri, animații pentru toate aplicațiile
├── apps/desktop            # ✅ Electron (macOS și Windows)
├── apps/mobile             # 🧪 React Native + Expo: prototip pentru iPhone (Android mai târziu)
├── plugins/                # 🔜 DaVinci Resolve, Premiere Pro, Lightroom Classic
└── docs/                   # specificație, de făcut, release-uri, personajul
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

Ca să faci un installer pe calculatorul tău: `pnpm --filter @shooty/desktop dist:win` (sau `dist:mac`); apare în `apps/desktop/dist/`.

Pașii detaliați (în engleză) sunt în [apps/desktop/README.md](apps/desktop/README.md), publicarea unui release în [docs/RELEASING.md](docs/RELEASING.md), iar ce se lucrează acum în [docs/TODO.md](docs/TODO.md).

## Plan

- [x] **PC: sortezi o filmare.** Citește carduri și foldere de pe NAS, grupează pe locații, verifici, muți, geotagging, undo
- [x] **PC: verifici ca într-un program de editare.** Selecție, stele, steaguri, etichete, XMP; vedere pe locație, poze pe tot ecranul, derulare în clipuri; corectarea ceasului camerelor
- [x] **PC: confort.** Hărți și nume de locuri offline, proiecte recente, cache de previzualizări, șabloane pentru foldere și nume, actualizări
- [x] **Un singur profil.** Configurare la prima pornire și sincronizare între dispozitive, personajul tău
- [ ] **Primul alpha public** al aplicației de PC (Windows, macOS): acum în test
- [ ] **Aplicația de telefon**: jurnal de locații, sincronizarea ceasului prin QR, aceeași configurare, sincronizare și personaj *(prototip pentru iPhone: [docs/IOS.md](docs/IOS.md), în UE și prin AltStore PAL)*
- [ ] **Notițe**: markere, notițe, in/out, good/bad de pe telefon, puse pe filmări
- [ ] **Programe de montaj**: XML pentru Premiere, script pentru Resolve, colecții în Lightroom, apoi pluginuri complete
- [ ] **Echipe și confort**: echipe cu aceeași cameră, editor de tipuri de evenimente, căutarea locurilor pe hartă după nume, transfer pe Wi-Fi local, citirea ecranului camerei
- [ ] **Aplicații semnate**: Apple Developer ID, semnare de cod pe Windows

Lista detaliată e în [docs/TODO.md](docs/TODO.md) (în engleză); designul, în [docs/SPEC.md](docs/SPEC.md).

## Contribuții

Shooty e abia la început, deci acum e cel mai bun moment să-l modelezi. Idei, fluxuri de lucru din filmările tale și mostre de metadata de la camere sunt binevenite. Deschide un issue (în română sau engleză).

## Licență

[GPL-3.0](LICENSE). Date de hartă © contribuitorii [OpenStreetMap](https://www.openstreetmap.org/copyright).

---

<div align="center">

Făcut în România 🇷🇴

</div>
