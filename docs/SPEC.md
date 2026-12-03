# Shooty — specificație (draft v0.1)

> Document de lucru. Se schimbă pe măsură ce clarificăm detaliile.
> Secțiunea „Întrebări deschise” de la final listează ce nu e încă decis.

## 1. Ce este

Shooty e o unealtă pentru fotografi și videografi (nunți, evenimente, festivaluri, sesiuni) care:

1. **pe telefon**: înregistrează unde ești în timpul unui shooting, sincronizează ceasul camerei cu cel al telefonului și îți permite să pui markere, notițe, in/out aproximativ și good/bad take;
2. **pe PC**: citește raportul de pe telefon împreună cu folderul de fișiere importate de pe card și **organizează automat pozele și clipurile pe locații**: în foldere pe disc, în bin-uri în programul de montaj, sau în ambele.

### Principii (nenegociabile)

- **Offline**: nicio funcție nu are nevoie de internet. Fără cont, fără cloud, fără server.
- **Privacy first**: datele de locație nu părăsesc dispozitivele utilizatorului decât dacă le mută el. Fără telemetrie.
- **Open source**: tot codul e public.
- **Flexibil**: fiecare shooting e diferit, deci regulile de grupare sunt configurabile înainte de start și editabile după.
- **Sigur cu fișierele**: fișierele se mută, deci se arată întotdeauna o previzualizare înainte și există un jurnal de undo.

### Public țintă

Fotografi și videografi cu camere obișnuite sau profesionale (Canon, Sony, Nikon, Fujifilm, Panasonic etc.). Dronele și camerele de acțiune **nu** sunt o prioritate.

### Programe prioritare

1. DaVinci Resolve
2. Adobe Premiere Pro
3. Adobe Lightroom (Classic, de confirmat)

## 2. Fluxul utilizatorului

```
ÎNAINTE                 PE SHOOTING                    ACASĂ
───────                 ───────────                    ─────
Configurează sesiunea → Start tracking GPS          →  Importă cardurile într-un folder
 - locații predefinite  Sync cameră (QR sau OCR)       Deschide Shooty Desktop
 - rază de grupare      [Alege locația curentă]        Încarcă folder(e) + raport(e) .shooty
 - mod: foldere/bin-uri Markere / notițe / in-out      Previzualizează grupele, redenumește/unește
 - șablon nume          Good / bad take                Aplică: mută fișiere + scrie GPS + export NLE
                        Stop → exportă raport .shooty
```

## 3. Aplicația de telefon

### 3.1 Configurare înainte de start (per sesiune, cu presets salvabile)

- **Locații predefinite** (opțional): nume + punct pe hartă/coordonate + rază. Exemplu: „Acasă mireasă”, „Biserica”, „Restaurant”, „Pădure”.
- **Rază de grupare automată**: implicit ~200 m, reglabilă.
- **Pauză minimă** pentru a considera că s-a schimbat locația (ex. 5 min).
- **Frecvența GPS**: economic / normal / precis (impact pe baterie).
- **Camere folosite** în sesiune: listă, ca să știm câte sincronizări să cerem.
- **Mod de organizare implicit**: foldere / bin-uri / ambele (se poate schimba și pe PC).

### 3.2 În timpul shooting-ului

- **Tracking GPS în fundal** cu frecvență redusă (ex. la 30 s sau 50 m). Nu ne interesează precizia de interior, ci schimbările de locație semnificative (casă → venue → pădure, stage A → stage B).
- **„Alege locația curentă”**: buton manual care are prioritate față de GPS până la următoarea schimbare manuală sau până la „înapoi la automat”.
- **Sincronizare cameră** (vezi §5):
  - **QR**: telefonul afișează un QR care se schimbă continuu, iar tu îl fotografiezi sau îl filmezi 2–3 secunde cu camera;
  - **OCR**: îndrepți telefonul spre ecranul camerei și el citește ora sau timecode-ul afișat.
- **Logging**: marker, notiță (text sau dictare offline), in, out, 👍 good take, 👎 bad take. Fiecare eveniment se salvează cu ora telefonului.

### 3.3 Exportul raportului (offline)

- Fișier `.shooty` (JSON, schemă versionată), trimis prin share sheet: AirDrop, Quick Share, cablu USB, card SD sau orice altceva.
- Mai târziu: transfer pe Wi-Fi local. Aplicația de PC afișează un QR cu IP-ul local și un token de unică folosință, telefonul îl scanează și trimite raportul direct. Fără internet.

## 4. Aplicația de PC

### 4.1 Intrări

- Unul sau mai mulți **operatori**. Fiecare are:
  - un folder cu fișiere (cardurile lui),
  - unul sau mai multe rapoarte `.shooty`.
- Echipele se procesează împreună: aceleași locații primesc aceleași nume între operatori.

### 4.2 Procesare

1. **Scanare metadata** cu `exiftool` (poze, inclusiv RAW) și `ffprobe` (video):
   - poze: `DateTimeOriginal`, `SubSecTime`, `OffsetTime*`, model, **număr de serie al camerei**;
   - video: `creation_time`, timecode-ul de start, frame rate, durată; plus sidecar-urile XML Sony/Canon, unde există.
2. **Calculul decalajului per cameră** (identificată prin model + serial):
   - găsește pozele sau cadrele video cu QR-ul Shooty și calculează exact decalajul cameră ↔ telefon;
   - sau folosește citirile OCR din raport;
   - dacă nu există nicio sincronizare: presupune decalaj zero și afișează un avertisment.
   - Video în „record run”: ora reală = `creation_time`, iar timecode-ul se folosește doar pentru poziția în clip.
3. **Atribuirea locației** pentru fiecare fișier, în ordinea priorității:
   1. locația manuală activă la momentul respectiv;
   2. o locație predefinită, dacă punctul GPS interpolat cade în raza ei;
   3. un cluster automat (DBSCAN pe punctele GPS, cu raza configurată, plus continuitate în timp);
   4. dacă nu există GPS în apropiere în timp: „Necunoscut”.
4. **Numire**: numele locațiilor predefinite sau manuale; altfel reverse geocoding **offline** (bază GeoNames inclusă în aplicație, care dă cel mai apropiat oraș sau localitate), plus un număr de ordine: `01 - Acasă mireasă`, `02 - Biserica`, `03 - Pădure Băneasa`.

### 4.3 Previzualizare (obligatorie)

- Listă și cronologie a grupelor, cu thumbnails.
- Redenumire, unire, despărțire, mutarea manuală a fișierelor între grupe.
- Harta e opțională și offline (vezi întrebările deschise).

### 4.4 Aplicare

- **Mutare fișiere** după un șablon configurabil, ex. `{data}/{nr} - {locație}/{operator}/`. Nu suprascrie niciodată; jurnal de undo.
- **Scriere GPS**:
  - JPEG/HEIF: direct în fișier;
  - RAW (CR3, ARW, NEF, RAF…): implicit în sidecar XMP (mai sigur), cu opțiune de scriere directă.
- **Rating-uri** pentru poze: good/bad → stele sau color label în XMP (Lightroom le citește la import).
- **Export pentru programe de montaj** (vezi §6).

## 5. Sincronizarea timpului

| Metodă | Precizie | Unde merge | Notă |
|---|---|---|---|
| QR pe telefon, fotografiat sau filmat cu camera | ~1 cadru / sub o secundă | orice cameră | metoda principală |
| OCR pe ecranul camerei | ~1 s | camerele care afișează ora sau TC-ul | comodă, mai fragilă |
| Niciuna | ceasul camerei așa cum e setat | — | ghidăm utilizatorul să-și verifice ceasul |

**Conținutul QR-ului**: `shooty:v1:<sessionId>:<phoneEpochMs>`, regenerat la fiecare cadru al ecranului (~30–60 Hz).

**Precizie**: in/out și good/bad sunt **aproximative**, cu o eroare de ~0,3–1 s din cauza reacției umane. Așa le și tratăm: markere sau subclip-uri cu toleranță, nu tăieturi exacte la cadru.

Ceasul camerei poate deriva câteva secunde pe zi. Pentru un shooting de o zi e neglijabil, dar dacă există două sincronizări, interpolăm liniar între ele.

## 6. Integrarea cu programele de montaj

**Principiu de arhitectură**: toată „inteligența” stă în core și în aplicația de PC, care produc un **plan** (`.shooty-plan.json`) deja rezolvat: fișier → bin, markere în cadre sau TC, rating-uri, in/out. Plugin-urile sunt simple „executori” care citesc planul. Așa logica nu se duplică în Lua, UXP și altele.

| Program | MVP (fără plugin) | Plugin (mai târziu) |
|---|---|---|
| **DaVinci Resolve** | — | Script Lua în meniul `Workspace → Scripts` (merge și în versiunea gratuită): creează bin-uri, importă media, adaugă markere, clip color, in/out |
| **Premiere Pro** | Import FCP7 XML: bin-uri, markere, in/out | Plugin UXP: label-uri, workflow dintr-un clic |
| **Lightroom Classic** | Folderele + GPS + rating-uri din XMP se văd la import | Plugin Lua (Lightroom SDK): colecții pe locații, pick/reject |

## 7. Tech stack

| Parte | Alegere | Motiv |
|---|---|---|
| Monorepo | pnpm workspaces + TypeScript | un singur limbaj pentru telefon, PC și UXP |
| `packages/core` | TypeScript pur, fără I/O | schema raportului (zod), calculul decalajelor, atribuirea locațiilor, clustering, generarea planului, exporturi XML; testat cu Vitest |
| `apps/mobile` | React Native + Expo (dev build) | `expo-location` + `expo-task-manager` pentru GPS în fundal (gratuit, OSS), `react-native-vision-camera` pentru QR și OCR, stocare locală SQLite |
| `apps/desktop` | Electron + React + Vite | rulează core-ul direct; `exiftool` și `ffmpeg/ffprobe` incluse ca executabile; Windows + macOS |
| `plugins/resolve` | Lua | rulează în Resolve fără să fie nevoie de Python instalat |
| `plugins/premiere` | UXP (JS) | API-ul modern Adobe; CEP e depreciat |
| `plugins/lightroom` | Lua (Lightroom Classic SDK) | singurul SDK de plugin-uri disponibil |

**Notă despre OCR și open source**: ML Kit (Android) și Apple Vision (iOS) rulează offline, dar ML Kit nu e open source. Dacă vrem publicare pe F-Droid, folosim un motor OCR open source (Tesseract sau PaddleOCR-lite) pe Android. Decodarea QR folosește ZXing, care e open source.

## 8. Etape

1. **M1 — Poze**: telefon (GPS + locații manuale + sync QR + export) → PC (scanare, decalaje, grupare, previzualizare, mutare, GPS în XMP).
2. **M2 — Video**: metadata video, QR în video, export FCP7 XML pentru Premiere, script Resolve.
3. **M3 — Logging**: markere, notițe, in/out, good/bad → plan → Resolve, Premiere, rating-uri Lightroom.
4. **M4 — Echipe și confort**: mai mulți operatori, transfer pe Wi-Fi local, OCR pe ecranul camerei.
5. **M5 — Plugin-uri complete**: Premiere UXP, Lightroom Classic.

## 9. Întrebări deschise

- [ ] Telefon: iOS, Android sau ambele de la început?
- [ ] Desktop: doar Windows sau și macOS?
- [ ] Lightroom **Classic** sau Lightroom (cloud)? Doar Classic are SDK de plugin-uri.
- [ ] Licența: GPL-3.0 sau MIT/Apache-2.0?
- [ ] Hartă offline în aplicații: avem nevoie de ea, sau ajung listele și cronologia?
- [ ] Limba documentației și a codului: română sau engleză?
