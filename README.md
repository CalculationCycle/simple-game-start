# simple-game-start

The start repo for simple game. Version log and gamepads.

En färdig grund för att bygga ett 3D-spel i webbläsaren tillsammans med Claude, från soffan.
Du säger vad du vill ha, Claude bygger det, och en minut senare går det att spela på TV:n.

Det här finns på plats från början:

- **Three.js + Vite** med en startscen: två figurer som styrs med var sin handkontroll.
- **Automatisk publicering** till GitHub Pages vid varje push.
- **Två handkontroller** (och tangentbord som reserv). Spelet minns vilken kontroll som är vem.
- **Versionsskylt** i hörnet, en skylt som säger till när en ny version finns, och omladdning från soffan med **Back + Start**.
- **Kamera i spelet** (Y) som sparar foton i molnet.
- **Inställningar** (Select) med tangentbord på skärmen, för familjekoden.
- **Historiksida** med varje version: text, skärmbilder, foton och en knapp för att spela gamla versioner.
- **Versionslogg i Supabase, och skärmbilder och foton i Supabase Storage.**
- **CLAUDE.md** som lär Claude arbetsgången, så att du slipper förklara den.

## Setup steps

Räkna med en kvart. Steg 1 till 4 behövs för att spela. Steg 5 till 9 behövs för historiken och fotona.

### 1. Skapa ditt eget repo

Tryck **Use this template → Create a new repository** uppe till höger på GitHub.
Välj **Public** om du har ett gratiskonto. GitHub Pages på privata repon kräver betalkonto.

### 2. Slå på GitHub Pages

I det nya repot: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

### 3. Låt Claudes grenar publicera

Claude arbetar på grenar som heter `claude/...`. Från början får bara huvudgrenen publicera.

**Settings → Environments → github-pages → Deployment branches and tags**: välj **No restriction**,
eller lägg till regeln `claude/**`.

(Finns inte miljön `github-pages` än? Den skapas vid första publiceringsförsöket. Gör steg 4, låt det
misslyckas en gång, kom tillbaka hit och kör sedan om jobbet under fliken Actions.)

### 4. Ge spelet ett namn och pusha

Byt `NAMN` i `src/spel.js`. Pusha. Efter ungefär en minut ligger spelet på

    https://DITT-KONTO.github.io/DITT-REPO/

Öppna adressen i Chrome eller Edge på datorn vid TV:n, tryck F11 för helskärm och tryck på en knapp på
varje handkontroll. Nu fungerar spelet. Resten handlar om historik och foton.

### 5. Skapa ett Supabase-projekt (eller använd det du har)

**Ett projekt räcker för alla dina spel.** Varje rad i molnet märks med spelets nyckel och version,
till exempel `jans-spel` / 18 eller `jans-spel-2-orcher` / 3. Nyckeln bildas av namnet i `src/spel.js`.
Bilderna ligger som filer i Storage, i en hink per spel,
med filnamn som `jans-spel_version_0018_skarmbild-1.jpg` och `jans-spel_version_0018_foto-20261127-213805-k3f.jpg`.
Hinken skapas av sig själv första gången spelet släpper en version eller sparar ett foto.
Har du redan ett projekt från ett tidigare spel: hoppa till steg 7 och använd samma adress, nyckel
och familjekod.

Annars: gå till [supabase.com](https://supabase.com), logga in (det går med GitHub) och skapa ett projekt.
Gratisnivån räcker. Databaslösenordet som efterfrågas behövs inte här.

### 6. Skapa tabellerna och reglerna

Öppna **SQL Editor** i projektet. Klistra in hela `supabase/setup.sql`, **byt `BYT-MIG` mot en egen
familjekod**, och kör. Skriptet går att köra flera gånger, och en familjekod som redan finns behålls.

Skriptet skapar tre tabeller (`spel`, `versioner` och `bilder`) och reglerna för spelens hinkar i Storage.
Det behöver bara köras en gång per Supabase-projekt, inte en gång per spel.

Familjekoden är det som krävs för att skriva i loggen, spara bilder och ta bort dem. Alla kan läsa.
En bild går bara att ladda upp under ett filnamn som nyss har anmälts med rätt kod, så ingen utan koden
kan fylla hinkarna.

### 7. Berätta för spelet var molnet finns

Under **Project Settings → API** (eller knappen **Connect**) hittar du två saker. Lägg in dem i
`public/moln.json`:

```json
{
  "url": "https://DITT-PROJEKT.supabase.co",
  "key": "sb_publishable_..."
}
```

`key` är den **publika** nyckeln (kallas "publishable" eller "anon"). Den är gjord för att ligga öppet
i en webbsida. Lägg aldrig in "secret"- eller "service role"-nyckeln, och aldrig familjekoden.

### 8. Ge familjekoden till dem som ska skriva

- **Claude**, för att kunna föra versionsloggen: lägg miljövariabeln `SPEL_KOD` i den miljö där Claude
  kör. I Claude Code på webben görs det i miljöns inställningar. På din egen dator räcker en fil `.env`
  i repot med raden `SPEL_KOD=din-kod` (filen checkas inte in).
- **Datorn vid TV:n**, för att kunna spara foton: tryck **Select** i spelet och skriv in koden med
  tangentbordet på skärmen. Det görs en gång per dator.

Hoppar du över det här fungerar spelet ändå. Det som uteblir är versionsloggen respektive fotona.

### 9. Kontrollera att molnet är rätt inställt

    npm run kolla

Skriptet frågar molnet och svarar med en lista: om adressen och nyckeln fungerar, om tabellerna finns,
om spelets hink finns i Storage, om familjekoden stämmer och om uppladdning utan kod stoppas.
Be Claude köra det om du inte har Node installerat.

### Klart

Säg till Claude vad du vill bygga. Exempel: *"Gör om startscenen till ett spel där man kör buss."*

## Så här går en ny version till

Claude gör det här själv, enligt `CLAUDE.md`. Det står här för att du ska veta vad som händer.

1. Ändrar koden och höjer numret i `src/version.js`.
2. Bygger, och kör `node scripts/skarmbild.cjs`, som startar spelet i en osynlig webbläsare med två
   låtsade handkontroller, tar skärmbilder och avbryter om sidan kraschar.
3. Checkar in och pushar. GitHub publicerar den nya versionen.
4. Kör `node scripts/slapp.mjs "Titel" "Text" bilder...`, som skriver in versionen i loggen och laddar
   upp skärmbilderna.

På TV:n dyker en röd skylt upp: *"Version N finns! Håll Back + Start för att ladda om."*

## Knappar

| Knapp | Handkontroll | Spelare 1 | Spelare 2 |
|---|---|---|---|
| Röra sig | Vänster spak eller styrkors | WASD | Piltangenter |
| A (hoppa i startscenen) | A | Mellanslag | Enter |
| B, X | B, X | Q, R | Backsteg, L |
| Foto | Y | F | P |
| LB, RB | LB, RB | Z, X | , och . |
| Inställningar | Select (Back) | M | B |
| Ladda om sidan | Håll Back + Start | F5 | F5 |

Handkontroller fungerar bäst i Chrome och Edge. Webbläsaren ser en kontroll först när man tryckt på en
knapp på den.

## Filerna

| Fil | Vad den gör |
|---|---|
| `src/spel.js`, `src/nyckel.js` | Spelets namn, och nyckeln det får i molnet |
| `src/version.js` | Versionsnumret |
| `src/main.js` | Startscenen och spelloopen. **Här börjar ditt spel.** |
| `src/input.js` | Handkontroller och tangentbord |
| `src/photos.js`, `src/moln.js` | Foton och kopplingen till Supabase |
| `src/settings.js` | Inställningar med tangentbord på skärmen |
| `public/moln.json` | Adress och publik nyckel till Supabase |
| `public/historik/index.html` | Historiksidan |
| `scripts/skarmbild.cjs` | Skärmbilder och starttest |
| `scripts/slapp.mjs` | Lägger in en version i loggen |
| `scripts/kolla.mjs` | Kontrollerar att molnet är rätt inställt |
| `scripts/bygg-historik.mjs` | Bygger gamla versioner vid publicering |
| `supabase/setup.sql` | Tabeller och regler i molnet |
| `.github/workflows/deploy.yml` | Publiceringen |

## Bra att veta

- **Två spel får inte ha samma namn** om de delar Supabase-projekt. Då hamnar deras versioner och bilder
  i samma hög.
- **Allt är publikt.** Spelets sida, koden (om repot är publikt) och allt i molnet går att läsa för den
  som har adressen. Familjekoden skyddar bara mot att andra skriver och tar bort.
- **Ljud** kräver ett klick eller en tangenttryckning efter att sidan öppnats. Det är en spärr i
  webbläsaren som handkontroller inte låser upp.
- **Framsteg** som sparas med `localStorage` ligger bara i den webbläsaren på den datorn.
- **Gamla versioner** byggs om vid varje publicering, så publiceringen tar lite längre tid för varje
  version. Vid 30 versioner handlar det om ett par minuter.
