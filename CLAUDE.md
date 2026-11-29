# Arbetssätt i det här repot

Det här är ett spel som byggs i korta steg, ofta live medan någon sitter vid TV:n med en handkontroll
och väntar på nästa version. Följ arbetsgången nedan utan att bli tillsagd.

## Varje ändring som spelarna märker är en ny version

1. **Ändra koden.**
2. **Höj `VERSION` i `src/version.js` med ett.** Spelet visar numret i hörnet, och en skylt på TV:n
   säger till när ett högre nummer finns publicerat. Utan höjt nummer vet ingen att något hänt.
3. **Bygg och testkör:** `npm run build && node scripts/skarmbild.cjs`. Skriptet startar spelet i en
   osynlig webbläsare med två låtsade handkontroller och avslutas med fel om sidan kraschar. Skriv om
   funktionen `scenario` längst ner i skriptet så att bilden visar det som är nytt. Titta på bilden.
4. **Checka in och pusha.** Publiceringen till GitHub Pages startar av sig själv och tar ungefär en minut.
   Kontrollera att den gick igenom innan du säger att versionen är ute.
5. **För in versionen i loggen:** `node scripts/slapp.mjs "Titel" "Text" skarmbilder/vN-1.jpg ...`.
   Kör det efter push, eftersom loggen sparar vilken commit versionen hör till.
   - Titeln är kort och konkret ("Bussarna", "Trafik").
   - Texten är en eller två meningar på svenska, skrivna för den som spelar, inte för en programmerare.
     Berätta gärna varför ändringen kom till, till exempel vad som gick fel i provspelningen.
   - Saknas `SPEL_KOD` eller är `public/moln.json` tom misslyckas steget. Säg då det till användaren och
     hänvisa till stegen i README. Hitta inte på en annan väg, och be inte om koden i chatten.

Flera små önskemål som kommer tätt får gärna bli en och samma version.

## Regler

- **Svenska** i all text som spelarna ser, i kommentarer och i commit-meddelanden.
- **Testa innan du säger att något fungerar.** Säg rakt ut vad du har kunnat kontrollera och vad du inte
  har kunnat kontrollera. Testmiljön saknar grafikkort, ljud och riktiga handkontroller: körkänsla, fart,
  svårighetsgrad och hur något låter kan bara spelarna bedöma. Fråga dem.
- **Tester som räknar är bättre än tester som tittar.** Rör sig något över tid (trafik, djur, fiender),
  spola fram simuleringen i webbläsaren utan att rita och räkna felen, i stället för att vänta på bildrutor.
- **Ytor får aldrig ligga i samma plan.** Två ytor på samma ställe flimrar. Ge dem ett tydligt avstånd.
- **Ingenting får kunna låsa spelaren.** Går det att fastna, köra in i något som inte flyttar sig eller
  hamna i ett läge utan väg ut, kommer det att hända inom fem minuter.
- **Skriv ut knapparna på skärmen.** Den som håller i handkontrollen har inte läst README.
- **Hemligheter hör inte hemma i repot.** `public/moln.json` innehåller bara adressen och den publika
  nyckeln. Familjekoden läses från `SPEL_KOD` och skrivs aldrig in i en fil som checkas in.
- **Spelets namn** står bara i `src/spel.js`. Av namnet bildas spelets nyckel (`src/nyckel.js`), som är
  det som står i kolumnen `spel` i molnet. Byter man namn på ett spel som redan har versioner i loggen
  hamnar nya versioner under en ny nyckel. Säg det till användaren innan du gör det.

## Var saker finns

- `src/main.js` är spelet. Avsnittet "Spelet (byt ut det här)" är startscenen. Avsnittet "Grunden"
  (foto, inställningar, omladdning, versionskoll) ska finnas kvar och fungera i alla lägen av spelet.
- `src/input.js` ger varje spelares spak och knappar. Lägg nya knappar där, inte i spelkoden.
- `scripts/skarmbild.cjs` har hjälpare för att trycka på låtsade knappar: `h.tryck`, `h.spak`, `h.bild`.
  Med `#debug` i adressen finns `window.__game` för att läsa och ställa spelets tillstånd i tester.
- `node scripts/kolla.mjs` kontrollerar att molnet är rätt inställt: adress, tabeller, spelets hink,
  familjekod och uppladdningsregler. Kör det när något med loggen eller fotona inte fungerar, innan du
  börjar gissa.
- `supabase/setup.sql` är hela molnets uppsättning. Ändras tabellerna måste användaren köra den nya
  SQL:en själv i Supabase. Skriv då ut exakt vad som ska klistras in.

## När något går fel hos spelarna

De beskriver vad de ser, inte vad som är trasigt. Återskapa felet i en test innan du lagar det, och låt
samma test visa att lagningen fungerar. Går det inte att återskapa, säg det, laga den troligaste orsaken
och be dem berätta om det händer igen.
