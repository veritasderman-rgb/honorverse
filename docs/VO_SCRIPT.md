# Nahrávací skript voiceoveru (VO)

Vygenerováno z `src/data/story.ts` — needituj ručně, spusť
`npx tsx scripts/gen-vo-script.mts`.

## Jak nahrávat

- **Formát:** MP3 (mono, 96 kbps+) preferovaný; hra zkusí i `.m4a` a `.wav`
  se stejným jménem, takže jde nahrát bez převodu.
- **Umístění:** `public/audio/vo/<jméno souboru>` přesně dle tabulky.
- Soubor, který neexistuje, hra tiše přeskočí — nahrávat jde po částech.
- **Povinné minimum na zítřek:** `intro` + prology misí. Epilogy jsou
  označené _(volitelné)_ — hráč je čte na obrazovce výsledku.
- Čti přesně text níže (zobrazuje se zároveň jako titulky). Tón: klidný
  vojenský briefing, druhá osoba.

## Přehled souborů

| Soubor | Obsah | Stopáž (odhad) |
| --- | --- | --- |
| `intro-cs.mp3` | Úvod kampaně (CS) | ~111 s |
| `intro-en.mp3` | Úvod kampaně (EN) | ~143 s |
| `cinematic-cs.mp3` | Filmové intro (titulní obrazovka) — epicky, pomalu, s patosem (CS) | ~17 s |
| `cinematic-en.mp3` | Filmové intro (titulní obrazovka) — epicky, pomalu, s patosem (EN) | ~21 s |
| `mission00-prolog-cs.mp3` | mission00 — prolog (CS) | ~21 s |
| `mission00-prolog-en.mp3` | mission00 — prolog (EN) | ~25 s |
| `mission00-epilog-cs.mp3` | mission00 — epilog (výhra) (CS) _(volitelné)_ | ~16 s |
| `mission00-epilog-en.mp3` | mission00 — epilog (výhra) (EN) _(volitelné)_ | ~21 s |
| `mission01-prolog-cs.mp3` | mission01 — prolog (CS) | ~39 s |
| `mission01-prolog-en.mp3` | mission01 — prolog (EN) | ~46 s |
| `mission01-epilog-cs.mp3` | mission01 — epilog (výhra) (CS) _(volitelné)_ | ~14 s |
| `mission01-epilog-en.mp3` | mission01 — epilog (výhra) (EN) _(volitelné)_ | ~17 s |
| `mission01-epiloglose-cs.mp3` | mission01 — epilog (porážka) (CS) _(volitelné)_ | ~13 s |
| `mission01-epiloglose-en.mp3` | mission01 — epilog (porážka) (EN) _(volitelné)_ | ~14 s |
| `mission02-prolog-cs.mp3` | mission02 — prolog (CS) | ~21 s |
| `mission02-prolog-en.mp3` | mission02 — prolog (EN) | ~26 s |
| `mission02-epilog-cs.mp3` | mission02 — epilog (výhra) (CS) _(volitelné)_ | ~16 s |
| `mission02-epilog-en.mp3` | mission02 — epilog (výhra) (EN) _(volitelné)_ | ~20 s |
| `mission02-epiloglose-cs.mp3` | mission02 — epilog (porážka) (CS) _(volitelné)_ | ~14 s |
| `mission02-epiloglose-en.mp3` | mission02 — epilog (porážka) (EN) _(volitelné)_ | ~16 s |
| `mission03-prolog-cs.mp3` | mission03 — prolog (CS) | ~18 s |
| `mission03-prolog-en.mp3` | mission03 — prolog (EN) | ~19 s |
| `mission03-epilog-cs.mp3` | mission03 — epilog (výhra) (CS) _(volitelné)_ | ~19 s |
| `mission03-epilog-en.mp3` | mission03 — epilog (výhra) (EN) _(volitelné)_ | ~24 s |
| `mission03-epiloglose-cs.mp3` | mission03 — epilog (porážka) (CS) _(volitelné)_ | ~12 s |
| `mission03-epiloglose-en.mp3` | mission03 — epilog (porážka) (EN) _(volitelné)_ | ~14 s |
| `mission04-prolog-cs.mp3` | mission04 — prolog (CS) | ~24 s |
| `mission04-prolog-en.mp3` | mission04 — prolog (EN) | ~30 s |
| `mission04-epilog-cs.mp3` | mission04 — epilog (výhra) (CS) _(volitelné)_ | ~15 s |
| `mission04-epilog-en.mp3` | mission04 — epilog (výhra) (EN) _(volitelné)_ | ~20 s |
| `mission04-epiloglose-cs.mp3` | mission04 — epilog (porážka) (CS) _(volitelné)_ | ~12 s |
| `mission04-epiloglose-en.mp3` | mission04 — epilog (porážka) (EN) _(volitelné)_ | ~15 s |
| `mission05-prolog-cs.mp3` | mission05 — prolog (CS) | ~21 s |
| `mission05-prolog-en.mp3` | mission05 — prolog (EN) | ~26 s |
| `mission05-epilog-cs.mp3` | mission05 — epilog (výhra) (CS) _(volitelné)_ | ~16 s |
| `mission05-epilog-en.mp3` | mission05 — epilog (výhra) (EN) _(volitelné)_ | ~20 s |
| `mission05-epiloglose-cs.mp3` | mission05 — epilog (porážka) (CS) _(volitelné)_ | ~13 s |
| `mission05-epiloglose-en.mp3` | mission05 — epilog (porážka) (EN) _(volitelné)_ | ~15 s |
| `mission06-prolog-cs.mp3` | mission06 — prolog (CS) | ~30 s |
| `mission06-prolog-en.mp3` | mission06 — prolog (EN) | ~36 s |
| `mission06-epilog-cs.mp3` | mission06 — epilog (výhra) (CS) _(volitelné)_ | ~21 s |
| `mission06-epilog-en.mp3` | mission06 — epilog (výhra) (EN) _(volitelné)_ | ~26 s |
| `mission06-epiloglose-cs.mp3` | mission06 — epilog (porážka) (CS) _(volitelné)_ | ~14 s |
| `mission06-epiloglose-en.mp3` | mission06 — epilog (porážka) (EN) _(volitelné)_ | ~16 s |
| `mission07-prolog-cs.mp3` | mission07 — prolog (CS) | ~24 s |
| `mission07-prolog-en.mp3` | mission07 — prolog (EN) | ~30 s |
| `mission07-epilog-cs.mp3` | mission07 — epilog (výhra) (CS) _(volitelné)_ | ~20 s |
| `mission07-epilog-en.mp3` | mission07 — epilog (výhra) (EN) _(volitelné)_ | ~26 s |
| `mission07-epiloglose-cs.mp3` | mission07 — epilog (porážka) (CS) _(volitelné)_ | ~12 s |
| `mission07-epiloglose-en.mp3` | mission07 — epilog (porážka) (EN) _(volitelné)_ | ~16 s |
| `mission08-prolog-cs.mp3` | mission08 — prolog (CS) | ~22 s |
| `mission08-prolog-en.mp3` | mission08 — prolog (EN) | ~30 s |
| `mission08-epilog-cs.mp3` | mission08 — epilog (výhra) (CS) _(volitelné)_ | ~23 s |
| `mission08-epilog-en.mp3` | mission08 — epilog (výhra) (EN) _(volitelné)_ | ~27 s |
| `mission08-epiloglose-cs.mp3` | mission08 — epilog (porážka) (CS) _(volitelné)_ | ~12 s |
| `mission08-epiloglose-en.mp3` | mission08 — epilog (porážka) (EN) _(volitelné)_ | ~16 s |
| `mission09-prolog-cs.mp3` | mission09 — prolog (CS) | ~44 s |
| `mission09-prolog-en.mp3` | mission09 — prolog (EN) | ~53 s |
| `mission09-epilog-cs.mp3` | mission09 — epilog (výhra) (CS) _(volitelné)_ | ~27 s |
| `mission09-epilog-en.mp3` | mission09 — epilog (výhra) (EN) _(volitelné)_ | ~34 s |
| `mission09-epiloglose-cs.mp3` | mission09 — epilog (porážka) (CS) _(volitelné)_ | ~23 s |
| `mission09-epiloglose-en.mp3` | mission09 — epilog (porážka) (EN) _(volitelné)_ | ~29 s |
| `mission10-prolog-cs.mp3` | mission10 — prolog (CS) | ~39 s |
| `mission10-prolog-en.mp3` | mission10 — prolog (EN) | ~47 s |
| `mission10-epilog-cs.mp3` | mission10 — epilog (výhra) (CS) _(volitelné)_ | ~11 s |
| `mission10-epilog-en.mp3` | mission10 — epilog (výhra) (EN) _(volitelné)_ | ~12 s |
| `mission10-epiloglose-cs.mp3` | mission10 — epilog (porážka) (CS) _(volitelné)_ | ~17 s |
| `mission10-epiloglose-en.mp3` | mission10 — epilog (porážka) (EN) _(volitelné)_ | ~21 s |
| `mission10-epilog-ending-clean-cs.mp3` | mission10 — konec „ending-clean" (CS) _(volitelné)_ | ~25 s |
| `mission10-epilog-ending-clean-en.mp3` | mission10 — konec „ending-clean" (EN) _(volitelné)_ | ~29 s |
| `mission10-epilog-ending-spirit-cs.mp3` | mission10 — konec „ending-spirit" (CS) _(volitelné)_ | ~26 s |
| `mission10-epilog-ending-spirit-en.mp3` | mission10 — konec „ending-spirit" (EN) _(volitelné)_ | ~35 s |
| `mission10-epilog-ending-orders-cs.mp3` | mission10 — konec „ending-orders" (CS) _(volitelné)_ | ~29 s |
| `mission10-epilog-ending-orders-en.mp3` | mission10 — konec „ending-orders" (EN) _(volitelné)_ | ~36 s |
| `mission11-prolog-cs.mp3` | mission11 — prolog (CS) | ~38 s |
| `mission11-prolog-en.mp3` | mission11 — prolog (EN) | ~39 s |
| `mission11-epilog-cs.mp3` | mission11 — epilog (výhra) (CS) _(volitelné)_ | ~24 s |
| `mission11-epilog-en.mp3` | mission11 — epilog (výhra) (EN) _(volitelné)_ | ~33 s |
| `mission11-epiloglose-cs.mp3` | mission11 — epilog (porážka) (CS) _(volitelné)_ | ~21 s |
| `mission11-epiloglose-en.mp3` | mission11 — epilog (porážka) (EN) _(volitelné)_ | ~30 s |
| `side01-prolog-cs.mp3` | side01 — prolog (CS) | ~19 s |
| `side01-prolog-en.mp3` | side01 — prolog (EN) | ~24 s |
| `side01-epilog-cs.mp3` | side01 — epilog (výhra) (CS) _(volitelné)_ | ~16 s |
| `side01-epilog-en.mp3` | side01 — epilog (výhra) (EN) _(volitelné)_ | ~19 s |
| `side01-epiloglose-cs.mp3` | side01 — epilog (porážka) (CS) _(volitelné)_ | ~11 s |
| `side01-epiloglose-en.mp3` | side01 — epilog (porážka) (EN) _(volitelné)_ | ~14 s |
| `side02-prolog-cs.mp3` | side02 — prolog (CS) | ~16 s |
| `side02-prolog-en.mp3` | side02 — prolog (EN) | ~21 s |
| `side02-epilog-cs.mp3` | side02 — epilog (výhra) (CS) _(volitelné)_ | ~20 s |
| `side02-epilog-en.mp3` | side02 — epilog (výhra) (EN) _(volitelné)_ | ~24 s |
| `side02-epiloglose-cs.mp3` | side02 — epilog (porážka) (CS) _(volitelné)_ | ~13 s |
| `side02-epiloglose-en.mp3` | side02 — epilog (porážka) (EN) _(volitelné)_ | ~15 s |
| `side03-prolog-cs.mp3` | side03 — prolog (CS) | ~17 s |
| `side03-prolog-en.mp3` | side03 — prolog (EN) | ~21 s |
| `side03-epilog-cs.mp3` | side03 — epilog (výhra) (CS) _(volitelné)_ | ~17 s |
| `side03-epilog-en.mp3` | side03 — epilog (výhra) (EN) _(volitelné)_ | ~21 s |
| `side03-epiloglose-cs.mp3` | side03 — epilog (porážka) (CS) _(volitelné)_ | ~11 s |
| `side03-epiloglose-en.mp3` | side03 — epilog (porážka) (EN) _(volitelné)_ | ~15 s |
| `mission12-prolog-cs.mp3` | mission12 — prolog (CS) | ~30 s |
| `mission12-prolog-en.mp3` | mission12 — prolog (EN) | ~36 s |
| `mission12-epilog-cs.mp3` | mission12 — epilog (výhra) (CS) _(volitelné)_ | ~25 s |
| `mission12-epilog-en.mp3` | mission12 — epilog (výhra) (EN) _(volitelné)_ | ~32 s |
| `mission12-epiloglose-cs.mp3` | mission12 — epilog (porážka) (CS) _(volitelné)_ | ~12 s |
| `mission12-epiloglose-en.mp3` | mission12 — epilog (porážka) (EN) _(volitelné)_ | ~16 s |
| `mission13-prolog-cs.mp3` | mission13 — prolog (CS) | ~29 s |
| `mission13-prolog-en.mp3` | mission13 — prolog (EN) | ~34 s |
| `mission13-epilog-cs.mp3` | mission13 — epilog (výhra) (CS) _(volitelné)_ | ~21 s |
| `mission13-epilog-en.mp3` | mission13 — epilog (výhra) (EN) _(volitelné)_ | ~27 s |
| `mission13-epiloglose-cs.mp3` | mission13 — epilog (porážka) (CS) _(volitelné)_ | ~11 s |
| `mission13-epiloglose-en.mp3` | mission13 — epilog (porážka) (EN) _(volitelné)_ | ~12 s |
| `mission14-prolog-cs.mp3` | mission14 — prolog (CS) | ~28 s |
| `mission14-prolog-en.mp3` | mission14 — prolog (EN) | ~35 s |
| `mission14-epilog-cs.mp3` | mission14 — epilog (výhra) (CS) _(volitelné)_ | ~24 s |
| `mission14-epilog-en.mp3` | mission14 — epilog (výhra) (EN) _(volitelné)_ | ~32 s |
| `mission14-epiloglose-cs.mp3` | mission14 — epilog (porážka) (CS) _(volitelné)_ | ~11 s |
| `mission14-epiloglose-en.mp3` | mission14 — epilog (porážka) (EN) _(volitelné)_ | ~13 s |
| `mission15-prolog-cs.mp3` | mission15 — prolog (CS) | ~25 s |
| `mission15-prolog-en.mp3` | mission15 — prolog (EN) | ~29 s |
| `mission15-epilog-cs.mp3` | mission15 — epilog (výhra) (CS) _(volitelné)_ | ~25 s |
| `mission15-epilog-en.mp3` | mission15 — epilog (výhra) (EN) _(volitelné)_ | ~34 s |
| `mission15-epiloglose-cs.mp3` | mission15 — epilog (porážka) (CS) _(volitelné)_ | ~13 s |
| `mission15-epiloglose-en.mp3` | mission15 — epilog (porážka) (EN) _(volitelné)_ | ~15 s |
| `mission16-prolog-cs.mp3` | mission16 — prolog (CS) | ~25 s |
| `mission16-prolog-en.mp3` | mission16 — prolog (EN) | ~33 s |
| `mission16-epilog-cs.mp3` | mission16 — epilog (výhra) (CS) _(volitelné)_ | ~26 s |
| `mission16-epilog-en.mp3` | mission16 — epilog (výhra) (EN) _(volitelné)_ | ~33 s |
| `mission16-epiloglose-cs.mp3` | mission16 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission16-epiloglose-en.mp3` | mission16 — epilog (porážka) (EN) _(volitelné)_ | ~12 s |
| `mission17-prolog-cs.mp3` | mission17 — prolog (CS) | ~32 s |
| `mission17-prolog-en.mp3` | mission17 — prolog (EN) | ~38 s |
| `mission17-epilog-cs.mp3` | mission17 — epilog (výhra) (CS) _(volitelné)_ | ~28 s |
| `mission17-epilog-en.mp3` | mission17 — epilog (výhra) (EN) _(volitelné)_ | ~37 s |
| `mission17-epiloglose-cs.mp3` | mission17 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission17-epiloglose-en.mp3` | mission17 — epilog (porážka) (EN) _(volitelné)_ | ~12 s |
| `mission18-prolog-cs.mp3` | mission18 — prolog (CS) | ~34 s |
| `mission18-prolog-en.mp3` | mission18 — prolog (EN) | ~45 s |
| `mission18-epilog-cs.mp3` | mission18 — epilog (výhra) (CS) _(volitelné)_ | ~26 s |
| `mission18-epilog-en.mp3` | mission18 — epilog (výhra) (EN) _(volitelné)_ | ~33 s |
| `mission18-epiloglose-cs.mp3` | mission18 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission18-epiloglose-en.mp3` | mission18 — epilog (porážka) (EN) _(volitelné)_ | ~16 s |
| `mission19-prolog-cs.mp3` | mission19 — prolog (CS) | ~30 s |
| `mission19-prolog-en.mp3` | mission19 — prolog (EN) | ~37 s |
| `mission19-epilog-cs.mp3` | mission19 — epilog (výhra) (CS) _(volitelné)_ | ~26 s |
| `mission19-epilog-en.mp3` | mission19 — epilog (výhra) (EN) _(volitelné)_ | ~38 s |
| `mission19-epiloglose-cs.mp3` | mission19 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission19-epiloglose-en.mp3` | mission19 — epilog (porážka) (EN) _(volitelné)_ | ~10 s |
| `mission20-prolog-cs.mp3` | mission20 — prolog (CS) | ~30 s |
| `mission20-prolog-en.mp3` | mission20 — prolog (EN) | ~36 s |
| `mission20-epilog-cs.mp3` | mission20 — epilog (výhra) (CS) _(volitelné)_ | ~30 s |
| `mission20-epilog-en.mp3` | mission20 — epilog (výhra) (EN) _(volitelné)_ | ~41 s |
| `mission20-epiloglose-cs.mp3` | mission20 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission20-epiloglose-en.mp3` | mission20 — epilog (porážka) (EN) _(volitelné)_ | ~13 s |
| `mission21-prolog-cs.mp3` | mission21 — prolog (CS) | ~35 s |
| `mission21-prolog-en.mp3` | mission21 — prolog (EN) | ~45 s |
| `mission21-epilog-cs.mp3` | mission21 — epilog (výhra) (CS) _(volitelné)_ | ~30 s |
| `mission21-epilog-en.mp3` | mission21 — epilog (výhra) (EN) _(volitelné)_ | ~36 s |
| `mission21-epiloglose-cs.mp3` | mission21 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission21-epiloglose-en.mp3` | mission21 — epilog (porážka) (EN) _(volitelné)_ | ~10 s |
| `mission21-epilog-klid-cs.mp3` | mission21 — konec „klid" (CS) _(volitelné)_ | ~31 s |
| `mission21-epilog-klid-en.mp3` | mission21 — konec „klid" (EN) _(volitelné)_ | ~38 s |
| `mission22-prolog-cs.mp3` | mission22 — prolog (CS) | ~30 s |
| `mission22-prolog-en.mp3` | mission22 — prolog (EN) | ~37 s |
| `mission22-epilog-cs.mp3` | mission22 — epilog (výhra) (CS) _(volitelné)_ | ~27 s |
| `mission22-epilog-en.mp3` | mission22 — epilog (výhra) (EN) _(volitelné)_ | ~35 s |
| `mission22-epiloglose-cs.mp3` | mission22 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission22-epiloglose-en.mp3` | mission22 — epilog (porážka) (EN) _(volitelné)_ | ~11 s |
| `mission23-prolog-cs.mp3` | mission23 — prolog (CS) | ~30 s |
| `mission23-prolog-en.mp3` | mission23 — prolog (EN) | ~40 s |
| `mission23-epilog-cs.mp3` | mission23 — epilog (výhra) (CS) _(volitelné)_ | ~26 s |
| `mission23-epilog-en.mp3` | mission23 — epilog (výhra) (EN) _(volitelné)_ | ~35 s |
| `mission23-epiloglose-cs.mp3` | mission23 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission23-epiloglose-en.mp3` | mission23 — epilog (porážka) (EN) _(volitelné)_ | ~11 s |
| `mission24-prolog-cs.mp3` | mission24 — prolog (CS) | ~39 s |
| `mission24-prolog-en.mp3` | mission24 — prolog (EN) | ~49 s |
| `mission24-epilog-cs.mp3` | mission24 — epilog (výhra) (CS) _(volitelné)_ | ~33 s |
| `mission24-epilog-en.mp3` | mission24 — epilog (výhra) (EN) _(volitelné)_ | ~39 s |
| `mission24-epiloglose-cs.mp3` | mission24 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission24-epiloglose-en.mp3` | mission24 — epilog (porážka) (EN) _(volitelné)_ | ~10 s |
| `mission25-prolog-cs.mp3` | mission25 — prolog (CS) | ~34 s |
| `mission25-prolog-en.mp3` | mission25 — prolog (EN) | ~44 s |
| `mission25-epilog-cs.mp3` | mission25 — epilog (výhra) (CS) _(volitelné)_ | ~29 s |
| `mission25-epilog-en.mp3` | mission25 — epilog (výhra) (EN) _(volitelné)_ | ~37 s |
| `mission25-epiloglose-cs.mp3` | mission25 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission25-epiloglose-en.mp3` | mission25 — epilog (porážka) (EN) _(volitelné)_ | ~10 s |
| `mission26-prolog-cs.mp3` | mission26 — prolog (CS) | ~36 s |
| `mission26-prolog-en.mp3` | mission26 — prolog (EN) | ~45 s |
| `mission26-epilog-cs.mp3` | mission26 — epilog (výhra) (CS) _(volitelné)_ | ~28 s |
| `mission26-epilog-en.mp3` | mission26 — epilog (výhra) (EN) _(volitelné)_ | ~36 s |
| `mission26-epiloglose-cs.mp3` | mission26 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission26-epiloglose-en.mp3` | mission26 — epilog (porážka) (EN) _(volitelné)_ | ~13 s |
| `mission27-prolog-cs.mp3` | mission27 — prolog (CS) | ~37 s |
| `mission27-prolog-en.mp3` | mission27 — prolog (EN) | ~50 s |
| `mission27-epilog-cs.mp3` | mission27 — epilog (výhra) (CS) _(volitelné)_ | ~31 s |
| `mission27-epilog-en.mp3` | mission27 — epilog (výhra) (EN) _(volitelné)_ | ~43 s |
| `mission27-epiloglose-cs.mp3` | mission27 — epilog (porážka) (CS) _(volitelné)_ | ~12 s |
| `mission27-epiloglose-en.mp3` | mission27 — epilog (porážka) (EN) _(volitelné)_ | ~16 s |
| `mission28-prolog-cs.mp3` | mission28 — prolog (CS) | ~32 s |
| `mission28-prolog-en.mp3` | mission28 — prolog (EN) | ~41 s |
| `mission28-epilog-cs.mp3` | mission28 — epilog (výhra) (CS) _(volitelné)_ | ~30 s |
| `mission28-epilog-en.mp3` | mission28 — epilog (výhra) (EN) _(volitelné)_ | ~46 s |
| `mission28-epiloglose-cs.mp3` | mission28 — epilog (porážka) (CS) _(volitelné)_ | ~12 s |
| `mission28-epiloglose-en.mp3` | mission28 — epilog (porážka) (EN) _(volitelné)_ | ~13 s |
| `mission29-prolog-cs.mp3` | mission29 — prolog (CS) | ~33 s |
| `mission29-prolog-en.mp3` | mission29 — prolog (EN) | ~44 s |
| `mission29-epilog-cs.mp3` | mission29 — epilog (výhra) (CS) _(volitelné)_ | ~10 s |
| `mission29-epilog-en.mp3` | mission29 — epilog (výhra) (EN) _(volitelné)_ | ~13 s |
| `mission29-epiloglose-cs.mp3` | mission29 — epilog (porážka) (CS) _(volitelné)_ | ~13 s |
| `mission29-epiloglose-en.mp3` | mission29 — epilog (porážka) (EN) _(volitelné)_ | ~16 s |
| `mission29-epilog-ending-kapitulace-cs.mp3` | mission29 — konec „ending-kapitulace" (CS) _(volitelné)_ | ~38 s |
| `mission29-epilog-ending-kapitulace-en.mp3` | mission29 — konec „ending-kapitulace" (EN) _(volitelné)_ | ~44 s |
| `mission29-epilog-ending-znicen-cs.mp3` | mission29 — konec „ending-znicen" (CS) _(volitelné)_ | ~37 s |
| `mission29-epilog-ending-znicen-en.mp3` | mission29 — konec „ending-znicen" (EN) _(volitelné)_ | ~46 s |
| `mission30-prolog-cs.mp3` | mission30 — prolog (CS) | ~42 s |
| `mission30-prolog-en.mp3` | mission30 — prolog (EN) | ~52 s |
| `mission30-epilog-cs.mp3` | mission30 — epilog (výhra) (CS) _(volitelné)_ | ~15 s |
| `mission30-epilog-en.mp3` | mission30 — epilog (výhra) (EN) _(volitelné)_ | ~17 s |
| `mission30-epiloglose-cs.mp3` | mission30 — epilog (porážka) (CS) _(volitelné)_ | ~10 s |
| `mission30-epiloglose-en.mp3` | mission30 — epilog (porážka) (EN) _(volitelné)_ | ~10 s |
| `defeat-generic-cs.mp3` | Obecná porážka (mise bez vlastního epilogu) (CS) _(volitelné)_ | ~10 s |
| `defeat-generic-en.mp3` | Obecná porážka (mise bez vlastního epilogu) (EN) _(volitelné)_ | ~11 s |

---

## Úvod kampaně

### `intro-cs.mp3`

> Hvězdné království Avalon: tři obydlené světy, trůn a Parlament — a jedna nezasloužená výhra v kosmické loterii: Avalonská křižovatka, jediný známý svazek stabilních červích děr v celém sektoru. Kdo veze náklad mezi jádrem a periferií, platí mýto koruně; z mýta se platí Královské námořnictvo — malé, ale technologicky nejlepší široko daleko. Na trůnu sedí královna Eleanor III., mladá, tvrdohlavá a oblíbená; vládne, ale nerozkazuje — rozpočet drží Parlament. A pak je tu druhý, tišší příjem: kaperské listy, které Parlament oficiálně nikdy neschválil a admiralita oficiálně nevydává — a doradské zlaté konvoje přesto v Pomezí mizí s pozoruhodnou pravidelností. Avalon válku nechce, válka je špatná pro obchod. Právě proto se jí nakonec nevyhne.
>
> Na druhé straně mapy leží Doradské impérium: dvacet soustav, jeden muž. Caudillo Ferrante Salazar převzal moc po nástupnické krizi „na jedno volební období" — před devatenácti lety. Impérium žije ze zlatých flotil: konvojů palivových izotopů, které dvakrát ročně táhnou do metropole a platí všechno — dvůr, flotilu, příděly, mlčení. Jenže rafinerie stárnou, konvoje řídnou, kapeři je škubou — a mýto z Avalonské křižovatky by sanovalo říši na generaci. Salazarův plán má tři fáze: rozvrátit Pomezí piráty v zastoupení, vyprovokovat incident, který z Avalonu udělá v očích neutrálů agresora, a nakonec Velká armáda — úder na Křižovatku z tajně budovaného kotviště v soustavě Cádiz.
>
> Ty jsi poručík Alex Rowan, Královské námořnictvo Avalonu. Kampaň sleduje tvou službu od celní hlídky po velení útočné eskadře — a cestu Avalonu od míru k válce. Tvoje mise nejsou epizody: každá z nich posouvá válku, často aniž to v tu chvíli tušíš.

### `intro-en.mp3`

> The Star Kingdom of Avalon: three inhabited worlds, a throne and a Parliament — and one unearned win in the cosmic lottery: the Avalon Junction, the only known cluster of stable wormholes in the entire sector. Whoever hauls cargo between the core and the periphery pays toll to the Crown; the toll pays for the Royal Navy — small, but the finest technology for light-years around. On the throne sits Queen Eleanor III, young, stubborn and beloved; she reigns but does not rule — Parliament holds the budget. And then there is a second, quieter income: letters of marque that Parliament never officially approved and the Admiralty officially does not issue — and yet Doradan gold convoys keep vanishing in the Marches with remarkable regularity. Avalon does not want war; war is bad for trade. Which is exactly why, in the end, it will not avoid one.
>
> On the other side of the map lies the Doradan Empire: twenty systems, one man. Caudillo Ferrante Salazar seized power after a succession crisis "for a single term" — nineteen years ago. The Empire lives off its gold fleets: convoys of fuel isotopes that crawl to the capital twice a year and pay for everything — the court, the fleet, the rations, the silence. But the refineries are aging, the convoys are thinning, privateers keep plucking at them — and the toll from the Avalon Junction would refloat the Empire for a generation. Salazar's plan has three phases: destabilize the Marches with pirates by proxy, provoke an incident that paints Avalon as the aggressor in neutral eyes, and finally the Grand Army — a strike at the Junction from a secretly built anchorage in the Cádiz system.
>
> You are Lieutenant Alex Rowan, Royal Avalon Navy. The campaign follows your service from customs patrol to command of a strike squadron — and Avalon's road from peace to war. Your missions are not episodes: every one of them moves the war, often without you knowing it at the time.

## Filmové intro (titulní obrazovka) — epicky, pomalu, s patosem

### `cinematic-cs.mp3`

> Vítej ve světě vesmírných bitev. Lodě se tu ženou prázdnotou přes miliony kilometrů — a každý rozkaz se měří v odvaze. Kapitáni a kapitánky Královského námořnictva stojí neochvějně za svou panovnicí. Ve věku, kdy každá mise rozhoduje o osudu království.

### `cinematic-en.mp3`

> Welcome to the world of war among the stars. Here ships race through a void of millions of kilometres — and every order is measured in courage. The captains of the Royal Navy stand unshaken behind their sovereign. In an age when every mission decides the fate of a kingdom.

## mission00 — prolog

### `mission00-prolog-cs.mp3`

> Každý admirál flotily začínal stejně: na cvičném okruhu nad Avalonem Prime, v torpédoborci s vyleštěnou přídí a instruktorem na lince. Dnes je řada na tobě, kadete. Žádný nepřítel, žádná sláva — jen kurz, tah, senzory a tvá první ostrá salva. To, co se naučíš dnes, tě jednou udrží naživu.

### `mission00-prolog-en.mp3`

> Every admiral of the fleet started the same way: on the training circuit above Avalon Prime, in a destroyer with a polished bow and an instructor on the line. Today it is your turn, cadet. No enemy, no glory — just course, throttle, sensors and your first live salvo. What you learn today will one day keep you alive.

## mission00 — epilog (výhra) _(volitelné)_

### `mission00-epilog-cs.mp3`

> Cvičný kýl Beta se rozpadl přesně podle učebnice a instruktorka Halvorsen poprvé neřekla „špatně". Akademie ti podepsala výkaz: způsobilý pro službu. Zítra ráno se hlásíš na ANS Dauntless — celní hlídka u Strážné brány. Nudné přidělení, říkají. Uvidíme.

### `mission00-epilog-en.mp3`

> Training hulk Beta came apart exactly by the book, and for the first time Instructor Halvorsen did not say "wrong". The academy signed your record: fit for duty. Tomorrow morning you report to ANS Dauntless — customs picket at the Watchgate. A boring assignment, they say. We shall see.

## mission01 — prolog

### `mission01-prolog-cs.mp3`

> „Rok budete počítat obchodníky, Rowane. Naučí vás to pokoře, nebo vás to zabije nudou," řekla ti na Akademii Elin Halvorsen, nejpřísnější instruktorka, jakou tam mají. Počítáš je deset měsíců: tvůj torpédoborec ANS Dauntless, celní hlídka u Strážné brány, nejnudnější přidělení v celém Královském námořnictvu. Dnes ráno ti nastoupila nová první důstojnice, s jedním kufrem a s rozkazem, o který si sama požádala. Jmenuje se Elin Halvorsen. Proč chtěla zrovna tuhle loď, neřekla. A Kontrola Brány mezitím hlásí nákladní loď Cygnus s podezřelým manifestem. Nejspíš další pašerák, který nezaplatil mýto. Nejspíš.

### `mission01-prolog-en.mp3`

> "You will spend a year counting freighters, Rowan. It will teach you humility or it will bore you to death," Elin Halvorsen told you at the Academy, where nobody marked harder. You have been counting them for ten months: the destroyer ANS Dauntless, customs picket at the Watchgate, the dullest posting in the Royal Navy. This morning your new first officer came aboard with one suitcase and a set of orders she had requested herself. Her name is Elin Halvorsen. She has not said why she wanted this ship. Meanwhile Gate Control reports a freighter, Cygnus, with a suspicious manifest. Probably another smuggler dodging the toll. Probably.

## mission01 — epilog (výhra) _(volitelné)_

### `mission01-epilog-cs.mp3`

> V zajetém nákladu Cygnusu nejsou zemědělské stroje: jsou to impelerové komponenty pro imperiální program přestavby obchodních lodí na pomocné křižníky. První hmatatelný důkaz, že se Impérium chystá na něco velkého. Admiralita začíná poslouchat.

### `mission01-epilog-en.mp3`

> The cargo seized aboard Cygnus is not farm machinery: it is impeller components for the Imperial program of converting merchantmen into auxiliary cruisers. The first tangible proof that the Empire is preparing something big. The Admiralty is starting to listen.

## mission01 — epilog (porážka) _(volitelné)_

### `mission01-epiloglose-cs.mp3`

> Cygnus zmizel v hyperprostoru i s nákladem — a s ním i důkaz, který mohl Admiralitu probudit o půl roku dřív. Imperiální program přestavby obchodních lodí poběží dál, nerušen a nepojmenován.

### `mission01-epiloglose-en.mp3`

> Cygnus vanished into hyperspace, cargo and all — and with her the evidence that could have woken the Admiralty half a year earlier. The Imperial conversion program will run on, undisturbed and unnamed.

## mission02 — prolog

### `mission02-prolog-cs.mp3`

> Po nálezu z Cygnusu Avalon posiluje pohraniční stanice — a posily potřebují munici a náhradní díly. Tvoje Dauntless eskortuje konvoj čtyř obchodníků Pomezím: pásem slabých vlád a silných pirátů mezi oběma mocnostmi. Zpravodajství hlásí v oblasti nájezdníky. Zatím nikdo netuší, že piráti znají složení konvoje dřív, než vyplul.

### `mission02-prolog-en.mp3`

> After the Cygnus find, Avalon reinforces its border stations — and reinforcements need munitions and spare parts. Your Dauntless escorts a convoy of four merchantmen through the Marches: a belt of weak governments and strong pirates between the two powers. Intelligence reports raiders in the area. So far nobody suspects the pirates knew the convoy's composition before it ever sailed.

## mission02 — epilog (výhra) _(volitelné)_

### `mission02-epilog-cs.mp3`

> Z trosek pirátské šalupy vytáhly výsadkové čety imperiální munici z aktuální výrobní série — ne starou kořist, čerstvé zásoby. Piráti nejsou jen piráti: jsou to zástupci. Někdo destabilizuje Pomezí systematicky a ten někdo sedí v paláci caudilla Salazara.

### `mission02-epilog-en.mp3`

> From the wreck of the pirate sloop, the boarding parties pulled Imperial munitions from the current production run — not old loot, fresh stores. The pirates are not just pirates: they are proxies. Someone is destabilizing the Marches systematically, and that someone sits in Caudillo Salazar's palace.

## mission02 — epilog (porážka) _(volitelné)_

### `mission02-epiloglose-cs.mp3`

> Konvoj cíle nedosáhl a pohraniční stanice zůstávají bez zásob. Piráti — a ti, kdo jim platí palivo a munici — dostali přesně to, co chtěli: Pomezí, kterým se bez válečné lodi nedá proletět.

### `mission02-epiloglose-en.mp3`

> The convoy never reached its destination and the border stations remain unsupplied. The pirates — and whoever pays for their fuel and munitions — got exactly what they wanted: a Marches no one can cross without a warship.

## mission03 — prolog

### `mission03-prolog-cs.mp3`

> Imperiální munice v pirátských zásobnících — Admiralita té stopě pořád nechce úplně věřit. Mezitím rutina: obchodní loď Mercator hlásí poškozený impelerový prstenec a žádá o doprovod ke stanici Sázava. Tvoje Dauntless je nejblíž. Zpravodajství o Mercatoru nemá žádné záznamy. Vůbec žádné.

### `mission03-prolog-en.mp3`

> Imperial munitions in pirate magazines — the Admiralty still refuses to fully believe that trail. Meanwhile, routine: the merchantman Mercator reports a damaged impeller ring and requests escort to Sázava Station. Your Dauntless is closest. Intelligence has no records on Mercator. None at all.

## mission03 — epilog (výhra) _(volitelné)_

### `mission03-epilog-cs.mp3`

> Mercator nebyl obchodník: imperiální pomocný křižník s rozkazem zabít avalonskou eskortu a incident svést na kapery. Provokace selhala — a z navigačního jádra Mercatoru vytáhli analytici souřadnice zásobovacích tras do soustavy, kde Impérium nemá co pohledávat: do Cádizu. Někdo se tam bude muset podívat zblízka.

### `mission03-epilog-en.mp3`

> Mercator was no merchant: an Imperial auxiliary cruiser under orders to kill an Avalonian escort and pin the incident on privateers. The provocation failed — and from Mercator's navigation core the analysts extracted supply-route coordinates into a system where the Empire has no business at all: Cádiz. Someone will have to go take a close look.

## mission03 — epilog (porážka) _(volitelné)_

### `mission03-epiloglose-cs.mp3`

> Dauntless se z „doprovodné mise" nevrátila a titulky píší o pirátském přepadu — přesně jak si caudillo objednal. A nikdo se nedozví, že navigační jádro Mercatoru ukazovalo do Cádizu.

### `mission03-epiloglose-en.mp3`

> Dauntless never came back from her "escort mission" and the headlines read pirate ambush — exactly as the caudillo ordered. And no one will ever learn that Mercator's navigation core pointed to Cádiz.

## mission04 — prolog

### `mission04-prolog-cs.mp3`

> Souřadnice z Mercatoru vedou do Cádizu — a Admiralita musí vědět, co tam Impérium skrývá. Tvoje loď, lehký křižník ANS Aurora, proklouzne soustavou balisticky: klín vypnutý, jen drift a pasivní senzory. Zmapuj hlídkové rozestavění a kotviště. A hlavně se nenech spatřit — loď, která tam nemá být, nesmí uvidět loď, která tam taky nemá být.

### `mission04-prolog-en.mp3`

> The Mercator coordinates lead to Cádiz — and the Admiralty must know what the Empire is hiding there. Your ship, the light cruiser ANS Aurora, slips through the system ballistic: wedge down, nothing but drift and passive sensors. Map the picket dispositions and the anchorage. And above all, stay unseen — a ship that should not be there must not be seen by a ship that should not be there either.

## mission04 — epilog (výhra) _(volitelné)_

### `mission04-epilog-cs.mp3`

> Hlídkové rozestavění, kotviště, rozestavěná základna Velké armády — všechno je v záznamech Aurory. Avalon teď ví, odkud první úder přijde. Tyhle záznamy se jednou stanou válečným plánem; zatím putují do trezoru Admirality s nejvyšším stupněm utajení.

### `mission04-epilog-en.mp3`

> Picket dispositions, the anchorage, a half-built Grand Army base — it is all in Aurora's records. Avalon now knows where the first blow will come from. One day these records will become a war plan; for now they go into the Admiralty vault under the highest classification.

## mission04 — epilog (porážka) _(volitelné)_

### `mission04-epiloglose-cs.mp3`

> Aurora se z Cádizu nevrátila — a Impérium teď ví, že Avalon ví, kde hledat. Hlídky zhoustnou, kotviště se přeskupí a příští průzkumník už poletí do připravené pasti.

### `mission04-epiloglose-en.mp3`

> Aurora never returned from Cádiz — and now the Empire knows that Avalon knows where to look. The pickets will thicken, the anchorage will redeploy, and the next scout will fly into a prepared trap.

## mission05 — prolog

### `mission05-prolog-cs.mp3`

> Diplomaté si vyměňují nóty, ale na okraji Pomezí se mluví jinou řečí. Na stanici Zeta míří „pirátský" svaz — lodě bez vlajky, zato s imperiální kázní ve formaci. Tvůj těžký křižník ANS Bastion je jediná válečná loď v dosahu. Zásobníky nejsou bezedné a nikdo ti je uprostřed boje nedoplní.

### `mission05-prolog-en.mp3`

> The diplomats exchange notes, but out on the edge of the Marches a different language is spoken. A "pirate" task group is heading for Station Zeta — ships with no flag, but with Imperial discipline in their formation. Your heavy cruiser ANS Bastion is the only warship in range. Magazines are not bottomless, and nobody will refill them for you mid-battle.

## mission05 — epilog (výhra) _(volitelné)_

### `mission05-epilog-cs.mp3`

> Mezi útočníky letěl unesený obchodník s civilisty — past na titulky: „avalonské námořnictvo střílí do civilistů". Provokace selhala, rukojmí žijí a stanice stojí. Ale oběma stranám je teď jasné, že diplomacie skončila. Další salva už nepřiletí v zastoupení.

### `mission05-epilog-en.mp3`

> Among the attackers flew a hijacked merchantman full of civilians — a trap built for headlines: "Avalon Navy fires on civilians". The provocation failed, the hostages live and the station stands. But both sides now know diplomacy is over. The next salvo will not arrive by proxy.

## mission05 — epilog (porážka) _(volitelné)_

### `mission05-epiloglose-cs.mp3`

> Stanice Zeta hoří a imperiální tisk si může vybrat titulek: avalonská neschopnost, nebo avalonská palba do civilistů. Provokace vyšla dokonale — válka přijde tak jako tak, jen s hůř rozdanými kartami.

### `mission05-epiloglose-en.mp3`

> Station Zeta burns, and the Imperial press can pick its headline: Avalonian incompetence, or Avalonian fire on civilians. The provocation worked perfectly — war will come either way, only with a worse hand dealt.

## mission06 — prolog

### `mission06-prolog-cs.mp3`

> Válka začala bez vyhlášení: imperiální úder rozprášil u Tharsis avalonskou eskadru za jedenáct minut. Bastion z ní vyvázl s děravým bokem, kulhajícím zadním prstencem a senzorovými záznamy, na kterých je vidět, kdo vystřelil první. Havel nechal v oddíle toho prstence čtyři lidi. Zapsal je sám, rukou, a pak se vrátil k ventilům. Za zádí visí svaz, který je rychlejší než ty, a doma potřebují ty záznamy víc než tvou loď.

### `mission06-prolog-en.mp3`

> The war began without a declaration: at Tharsis an Imperial strike took an Avalonian squadron apart in eleven minutes. Bastion got clear with a torn flank, a limping aft ring and the sensor records that show who fired first. Havel left four people in the compartment around that ring. He wrote their names down himself, by hand, and went back to his valves. Astern hangs a task group faster than you are, and home needs those records more than it needs your ship.

## mission06 — epilog (výhra) _(volitelné)_

### `mission06-epilog-cs.mp3`

> Záznamy dorazily. Imperiální verze o „avalonské agresi" se rozpadla, neutrálové zůstali neutrální — a Kaledon podepsal pakt. „Záchranná" eskadra na půli cesty byla imperiální léčka na ty záznamy; protože jsi ji prokoukl, má dnes důkazy celý sektor — a Parlament odhlasoval válečné rozpočty jednomyslně. Prohraná bitva, vyhraný argument.

### `mission06-epilog-en.mp3`

> The records made it. The Imperial line about "Avalonian aggression" collapsed, the neutrals stayed neutral — and Caledon signed the pact. The "rescue" squadron halfway home was an Imperial snare set for those records; because you saw through it, the whole sector has the proof today — and Parliament voted the war budgets unanimously. A lost battle, a won argument.

## mission06 — epilog (porážka) _(volitelné)_

### `mission06-epiloglose-cs.mp3`

> Bastion nedoletěl a záznamy z Tharsis shořely s ním. Slovo stojí proti slovu a imperiální verze je hlasitější — neutrálové krčí rameny a Kaledon s podpisem paktu váhá. Avalon je ve válce sám.

### `mission06-epiloglose-en.mp3`

> Bastion never made it and the Tharsis records burned with her. Word stands against word and the Imperial version is louder — the neutrals shrug, and Caledon hesitates over signing the pact. Avalon is at war alone.

## mission07 — prolog

### `mission07-prolog-cs.mp3`

> Avalon nemůže vyhrát opotřebovací válku — čtyřnásobnou přesilu v přímém střetu neupálíš. Může ale podříznout pokladnu, ze které se platí. Průzkum Aurory ukázal, kudy teče imperiální zlato: flotila palivových izotopů táhne přes soustavu Kerav do Cádizu, dostavět kotviště Velké armády. Tvůj bitevní křižník ANS Praporec ji tam přepadne. Udeř, potop, zmiz — dřív, než dorazí reakční svaz.

### `mission07-prolog-en.mp3`

> Avalon cannot win a war of attrition — you do not burn down a four-to-one advantage in a stand-up fight. But you can cut the purse that pays for it. Aurora's reconnaissance showed where the Imperial gold flows: a fuel-isotope fleet hauls through the Kerav system toward Cádiz to finish the Grand Army anchorage. Your battlecruiser ANS Praporec will ambush it there. Strike, sink, vanish — before the reaction force arrives.

## mission07 — epilog (výhra) _(volitelné)_

### `mission07-epilog-cs.mp3`

> Dno soustavy Kerav pokrývá zlato Impéria: izotopy, které měly dostavět cádizské kotviště a zaplatit caudillův dvůr. Dostavba se zpozdí o měsíce — a imperiální dvůr poprvé ucítí, že válka něco stojí. Impérium stahuje eskorty z první linie. Měsíce jsou přesně ten čas, který Avalon zoufale potřebuje.

### `mission07-epilog-en.mp3`

> The floor of the Kerav system is covered in the Empire's gold: isotopes that were meant to finish the Cádiz anchorage and pay the caudillo's court. Completion slips by months — and the Imperial court feels for the first time that the war costs something. The Empire pulls escorts from the front line. Months are exactly the time Avalon desperately needs.

## mission07 — epilog (porážka) _(volitelné)_

### `mission07-epiloglose-cs.mp3`

> Zlatá flotila prošla a cádizské kotviště dostane všechno podle harmonogramu. Okno, které otevřel průzkum Aurory, se zavírá — a Admiralita škrtá jednu z mála věcí, které mohly válku zkrátit.

### `mission07-epiloglose-en.mp3`

> The gold fleet got through and the Cádiz anchorage will receive everything on schedule. The window Aurora's reconnaissance opened is closing — and the Admiralty strikes out one of the few things that could have shortened the war.

## mission08 — prolog

### `mission08-prolog-cs.mp3`

> Salazar zkouší vyrazit Kaledon z války demonstrací síly dřív, než aliance sroste. Společná hlídka: tvůj ANS Bastion a kaledonský KNS Claymore proti imperiální stěně. Kaledonci jsou stateční až za hranici rozumu a rozkazy chápou jako doporučení — a kapitán Claymoru má u Impéria padlého bratra. Nevelíš mu. Ale zodpovídáš za něj.

### `mission08-prolog-en.mp3`

> Salazar is trying to knock Caledon out of the war with a show of force before the alliance can knit together. A joint patrol: your ANS Bastion and the Caledonian KNS Claymore against an Imperial wall. The Caledonians are brave past the edge of reason and treat orders as suggestions — and Claymore's captain lost a brother to the Empire. You do not command him. But you answer for him.

## mission08 — epilog (výhra) _(volitelné)_

### `mission08-epilog-cs.mp3`

> Stěna je rozbitá a Claymore — potlučený, ale živý — letí domů vedle tebe. Aliance přežila křest ohněm: kaledonská odvaha a avalonská metoda se navzájem potřebují a poprvé to obě strany vědí. A ty ses naučil, že velet spojencům je těžší než velet lodím. Bude se ti to hodit — příště půjde o všechno.

### `mission08-epilog-en.mp3`

> The wall is broken and Claymore — battered but alive — flies home at your side. The alliance survived its baptism of fire: Caledonian courage and Avalonian method need each other, and for the first time both sides know it. And you learned that commanding allies is harder than commanding ships. You will need that — next time everything will be at stake.

## mission08 — epilog (porážka) _(volitelné)_

### `mission08-epiloglose-cs.mp3`

> Demonstrace síly vyšla: stěna prorazila hlídku a kaledonské přístavy počítají ztráty. Hlasy proti paktu sílí — přesně jak Salazar plánoval. Aliance krvácí dřív, než se stačila narodit.

### `mission08-epiloglose-en.mp3`

> The show of force worked: the wall punched through the patrol and the Caledonian ports are counting losses. Voices against the pact grow louder — exactly as Salazar planned. The alliance bleeds before it was even born.

## mission09 — prolog

### `mission09-prolog-cs.mp3`

> Nájezdy podřezávají zlaté flotily a Salazar to ví — proto vsadil všechno na jednu kartu: Velká armáda pluje na Avalonskou křižovatku, dřív než mu dojde dech. Bitva, na kterou se obě strany celou válku chystaly, přijde k tobě domů. Admiralita ti svěřila, co má nejcennějšího: dreadnought Vladař, první loď stěny, jakou kdy Avalon postavil — technologickou odpověď na imperiální tonáž. Tvoje eskadra — vlajkový Vladař, Praporec, Bastion, Vichr a Bouře — je to jediné, co stojí mezi invazním svazem a třemi tisíci lidí na stanici Křižovatka. Útočník musí přistát na hyperlimitu a hodiny se dopravovat dovnitř. Ty ty hodiny musíš proměnit v hřbitov.

### `mission09-prolog-en.mp3`

> The raids are bleeding the gold fleets dry and Salazar knows it — so he bets everything on one card: the Grand Army sails for the Avalon Junction before his breath runs out. The battle both sides spent the whole war preparing for is coming to your home. The Admiralty has entrusted you with its most precious possession: the dreadnought Vladař, the first ship of the wall Avalon ever built — the technological answer to Imperial tonnage. Your squadron — flagship Vladař, Praporec, Bastion, Vichr and Bouře — is all that stands between the invasion force and three thousand people on Junction Station. The attacker must drop at the hyper limit and spend hours crawling inward. You must turn those hours into a graveyard.

## mission09 — epilog (výhra) _(volitelné)_

### `mission09-epilog-cs.mp3`

> Oba sledy Velké armády leží rozbité mezi hyperlimitem a Křižovatkou. Salazar vsadil na jeden úder všechno, co mu zlaté flotily ještě unesly — a prohrál obojí: lodě i iniciativu. Poprvé od Tharsis je to Avalon, kdo si vybere, kde se bude bojovat příště. A Admiralita už vybrala: v trezoru čeká necelý rok starý záznam Aurory a na něm soustava, kde tohle všechno začalo. Cádiz.

### `mission09-epilog-en.mp3`

> Both echelons of the Grand Army lie broken between the hyper limit and the Junction. Salazar staked everything the gold fleets could still carry on a single blow — and lost both: the ships and the initiative. For the first time since Tharsis it is Avalon that chooses where the next battle will be fought. And the Admiralty has already chosen: in the vault wait Aurora's year-old records, and on them the system where all of this began. Cádiz.

## mission09 — epilog (porážka) _(volitelné)_

### `mission09-epiloglose-cs.mp3`

> Křižovatka hoří a s ní i všechno, z čeho se platí avalonská flotila. Zbytek námořnictva se stahuje k domovské planetě na poslední obrannou linii — a caudillo si může vybrat, co zaplatí anexi příštích deset let. Bitva, na kterou se obě strany chystaly celou válku, skončila špatně pro tu, která si nemohla dovolit prohrát.

### `mission09-epiloglose-en.mp3`

> The Junction burns, and with it everything that pays for the Avalonian fleet. What remains of the Navy falls back on the homeworld for a last line of defense — and the caudillo can pick what the annexation will pay for over the next ten years. The battle both sides spent the war preparing for ended badly for the one that could not afford to lose it.

## mission10 — prolog

### `mission10-prolog-cs.mp3`

> Kruh se uzavírá. Před rokem jsi Cádizem proklouzl balisticky a tvoje Aurora přivezla mapy rozestavěného kotviště; letos na jaře jsi u Keravu potopil zlatou flotilu, která ho měla dostavět. Teď vedeš úderný svaz — dreadnought Vladař, Praporec, Bastion a tu samou Auroru — proti základně, která je díky tobě pořád jen napůl hotová. Rozkaz Admirality zní jasně: Cádiz nesmí být nikdy dokončen — opálit caudillovi vousy. Mezi hyperlimitem a základnou leží hlídka, hluboká soustava — a všechno, co si obránce připravil na osu útoku, kterou zná stejně dobře jako ty.

### `mission10-prolog-en.mp3`

> The circle closes. A year ago you slipped through Cádiz ballistic and your Aurora brought home maps of a half-built anchorage; this spring at Kerav you sank the gold fleet meant to finish it. Now you lead a strike force — the dreadnought Vladař, Praporec, Bastion and that same Aurora — against a base that is still only half finished because of you. The Admiralty's order is plain: Cádiz must never be completed — singe the caudillo's beard. Between the hyper limit and the base lie a picket line, a deep system — and everything a defender could prepare along an attack axis he knows as well as you do.

## mission10 — epilog (výhra) _(volitelné)_

### `mission10-epilog-cs.mp3`

> Cádiz je vyřízený a válka u konce. Kruh, který se otevřel nad zabaveným nákladem u Strážné brány, se uzavřel tam, kde Impérium začalo svou válku stavět.

### `mission10-epilog-en.mp3`

> Cádiz is finished and the war is over. The circle that opened over a seized cargo at the Watchgate closed where the Empire began building its war.

## mission10 — epilog (porážka) _(volitelné)_

### `mission10-epiloglose-cs.mp3`

> Vladař zůstal v Cádizu a úderný svaz se domů vrací bez vlajkové lodi. Základna se dostaví, příměří se podepíše podle imperiálních podmínek — a mapy, které kdysi přivezla Aurora, zestárnou v trezoru na papír. Válka nekončí porážkou. Jen se odkládá.

### `mission10-epiloglose-en.mp3`

> Vladař stayed at Cádiz and the strike force sails home without its flagship. The base will be finished, the armistice signed on Imperial terms — and the maps Aurora once brought home will age into paper in a vault. The war does not end in defeat. It is merely postponed.

## mission10 — konec „ending-clean" _(volitelné)_

### `mission10-epilog-ending-clean-cs.mp3`

> Základna Cádiz přestala existovat dřív, než stačila diplomacie cokoli podepsat. Předsunutá pěst Impéria je pryč a s ní i poslední šance obnovit ofenzívu: příměří, které přijde o týden později, se podepisuje podle avalonských podmínek. Kruh se uzavřel — data z Aurory, čas vykoupený u Keravu a jedna přesná salva. Admiralita ti vzkazuje: „Dobrá práce." Víc u Admirality neexistuje.

### `mission10-epilog-ending-clean-en.mp3`

> The Cádiz base ceased to exist before diplomacy could sign anything. The Empire's forward fist is gone and with it the last chance of renewing the offensive: the armistice that comes a week later is signed on Avalonian terms. The circle closed — Aurora's data, the time bought at Kerav, and one precise salvo. The Admiralty sends word: "Well done." At the Admiralty, there is nothing higher.

## mission10 — konec „ending-spirit" _(volitelné)_

### `mission10-epilog-ending-spirit-cs.mp3`

> Základna padla minutu před platností příměří — Cádiz už Impérium nikdy neopevní. Právníci Admirality budou měsíce řešit, jestli jsi rozkaz porušil, nebo naplnil; historici budou stručnější: doslovné znění rozkazu by válku jen přerušilo, jeho duch ji ukončil. Příměří drží — protože caudillovi nezbylo nic, od čeho by příští útok odrazil. Tvoje kariéra u soudu skončí. Tvoje jméno v učebnicích ne.

### `mission10-epilog-ending-spirit-en.mp3`

> The base fell one minute before the armistice took effect — the Empire will never fortify Cádiz again. The Admiralty's lawyers will spend months on whether you broke the order or fulfilled it; the historians will be briefer: the letter of the order would only have paused the war, its spirit ended it. The armistice holds — because the caudillo has nothing left to launch the next attack from. Your career ends in a courtroom. Your name in the textbooks does not.

## mission10 — konec „ending-orders" _(volitelné)_

### `mission10-epilog-ending-orders-cs.mp3`

> Rozkaz je rozkaz: svaz se stáhl a příměří vstoupilo v platnost — s nedostavěnou základnou Cádiz jako zástavou na imperiální straně stolu. Diplomaté slaví, Admiralita mlčí. Za pět let, až Impérium doplní sklady a dostaví doky, se k Strážné bráně poletí znovu — ale to už bude jiná válka a jiný příběh. Dnes ses naučil poslední lekci důstojníka: některá vítězství chutnají jako prohra a nosí se stejně těžko.

### `mission10-epilog-ending-orders-en.mp3`

> Orders are orders: the force withdrew and the armistice took effect — with the unfinished Cádiz base as collateral on the Imperial side of the table. The diplomats celebrate, the Admiralty says nothing. In five years, when the Empire has restocked its magazines and finished its yards, ships will fly for the Watchgate again — but that will be another war and another story. Today you learned the officer's last lesson: some victories taste like defeat and are just as heavy to carry.

## mission11 — prolog

### `mission11-prolog-cs.mp3`

> Pět let po příměří. V sále Královny Eleanor běží největší taktický simulátor, jaký kdy admiralita postavila — a na jeho plástve dnes nahráli otázku, která nedala spát nikomu z veteránů: co kdyby se u Křižovatky střetly OBĚ stěny v plné síle? Dvacet trupů na dvacet. Žádné zvraty, žádná diplomacie, žádná záchrana v hyperprostoru. Jen doktrína proti doktríně: avalonská kvalita proti imperiální tonáži. Admirál Rowan usedá do křesla vlajkové lodi — a všech dvacet trupů čeká na tvoje rozkazy. „Tak dobře," říká tiše. „Ukažme jim, co jsme se naučili."

### `mission11-prolog-en.mp3`

> Five years after the armistice. In the Queen Eleanor Hall runs the largest tactical simulator the Admiralty has ever built — and today its cells hold the question that has kept every veteran awake: what if BOTH walls met at the Junction in full strength? Twenty hulls against twenty. No twists, no diplomacy, no rescue in hyperspace. Doctrine against doctrine: Avalonian quality against Imperial tonnage. Admiral Rowan settles into the flag chair — and all twenty hulls wait for your orders. "All right," he says quietly. "Let's show them what we've learned."

## mission11 — epilog (výhra) _(volitelné)_

### `mission11-epilog-cs.mp3`

> Simulace končí a sál dlouho mlčí. Pak někdo začne tleskat. Rozhodčí protokol je suchý: imperiální stěna zlomena, jádro zničeno, avalonská linie držela. Do učebnic taktiky přibude nová kapitola — a pod ní poznámka drobným písmem: stěna nevyhrává tonáží ani elegancí. Vyhrává disciplínou: kdo drží formaci, šetří zásobníky a ví, kdy zpomalit a nechat štíty pracovat.

### `mission11-epilog-en.mp3`

> The simulation ends and the hall is silent for a long time. Then someone starts to applaud. The umpire protocol is dry: Imperial wall broken, core destroyed, the Avalonian line held. A new chapter goes into the tactics textbooks — and beneath it a note in small print: a wall does not win by tonnage or by elegance. It wins by discipline: hold formation, husband your magazines, and know when to slow down and let the sidewalls work.

## mission11 — epilog (porážka) _(volitelné)_

### `mission11-epiloglose-cs.mp3`

> Rozhodčí protokol nezná soucit: avalonská stěna se zlomila. V sále Královny Eleanor se rozsvítí světla a admirál Rowan si dlouze prohlíží záznam. „Dobře," řekne nakonec. „Proto simulujeme. Znovu — od začátku." Příště to vyjde: drž formaci, šetři rakety na jádro a pamatuj, že tah nad šedesát procent platíš štíty.

### `mission11-epiloglose-en.mp3`

> The umpire protocol knows no mercy: the Avalonian wall broke. The lights come up in the Queen Eleanor Hall and Admiral Rowan studies the replay for a long moment. "Good," he says at last. "That is why we simulate. Again — from the top." Next time it will work: hold formation, save your missiles for the core, and remember that thrust above sixty percent is paid for in sidewalls.

## side01 — prolog

### `side01-prolog-cs.mp3`

> Mezi misemi kampaně zachytí tvůj senzorový operátor nouzový signál: kurýr Wren, sám a bez doprovodu, prchá Pomezím před dvěma pirátskými nájezdníky. Tvoje loď je nejblíž. Rozkazy zní jasně — civilistům se pomáhá — a ty víš, že jestli Wren nedoletí ke skoku, nedoletí nikam.

### `side01-prolog-en.mp3`

> Between campaign missions your sensor operator picks up a distress signal: the courier Wren, alone and unescorted, fleeing through the Marches ahead of two pirate raiders. Your ship is closest. The orders are plain — civilians get help — and you know that if Wren does not make her jump, she is not making it anywhere.

## side01 — epilog (výhra) _(volitelné)_

### `side01-epilog-cs.mp3`

> Wren skočila do bezpečí a její kapitán ti do odletu stačil poslat jediné slovo: díky. V nákladu, který nájezdníci nestihli ukořistit, byly raketové plošiny z pohraničního arzenálu — a teď je táhne tvoje flotila. Malá odbočka, hmatatelná kořist.

### `side01-epilog-en.mp3`

> Wren jumped to safety, and before departure her captain managed to send you a single word: thanks. The cargo the raiders never got to loot held missile pods from a frontier arsenal — and now your fleet tows them. A small detour, tangible spoils.

## side01 — epilog (porážka) _(volitelné)_

### `side01-epiloglose-cs.mp3`

> Wren zmizela v pekle impelerových klínů dřív, než jsi dorazil na dostřel. Nouzový signál utichl. Někdy dorazíš pozdě — a Pomezí ti to nezapomene připomínat.

### `side01-epiloglose-en.mp3`

> Wren vanished in a hell of impeller wedges before you got into range. The distress signal went silent. Sometimes you arrive too late — and the Marches will not let you forget it.

## side02 — prolog

### `side02-prolog-cs.mp3`

> Zpravodajství ti předhodí souřadnice, které nikdo neměl znát: skrytý pirátský přístav v asteroidovém poli, depot placený imperiálními penězi. Tvoje dvojice má rozkaz jej rozbít. Vezmi Rampart dovnitř, nech Skuu krýt záda a nedej pirátům čas naložit a zmizet.

### `side02-prolog-en.mp3`

> Intelligence hands you coordinates nobody was supposed to know: a hidden pirate haven in an asteroid field, a depot paid for with Imperial money. Your pair has orders to break it. Take Rampart in, keep Skua covering your back, and give the pirates no time to load up and vanish.

## side02 — epilog (výhra) _(volitelné)_

### `side02-epilog-cs.mp3`

> Depot hoří za tebou jako druhé slunce. U mola ale kotvil nedotčený lehký křižník korzárů — posádka ho opustila dřív, než stačila odrazit. Tvůj výsadek ho zajal netknutý; v docích ho přeznačí na ANS Kaper a od téhle chvíle pluje ve tvé flotile. Kořist, která střílí zpátky.

### `side02-epilog-en.mp3`

> The depot burns behind you like a second sun. But moored at the pier lay an untouched corsair light cruiser — her crew abandoned her before they could cast off. Your boarding party took her intact; the yards will rename her ANS Kaper, and from this moment she sails with your fleet. A prize that shoots back.

## side02 — epilog (porážka) _(volitelné)_

### `side02-epiloglose-cs.mp3`

> Přístav tě čekal lépe, než zpravodajství slíbilo. Rampart i Skua se stáhly v troskách — a depot, nedotčený, do hodiny zmizel do hyperprostoru i se zásobami. Napříště víc trupů, míň sebedůvěry.

### `side02-epiloglose-en.mp3`

> The haven was better prepared for you than intelligence promised. Rampart and Skua withdrew in tatters — and the depot, untouched, vanished into hyperspace with its stores within the hour. Next time: more hulls, less confidence.

## side03 — prolog

### `side03-prolog-cs.mp3`

> Před finálním úderem ti admiralita svěří tichou práci: imperiální hlídka dvou torpédoborců sedí na skokové trase k Cádizu a hlídá příchod posil. Tvoje dvojice ji má vyřadit — potichu a rychle — dřív, než stačí odeslat jediné varování k flotile.

### `side03-prolog-en.mp3`

> Before the final blow, the Admiralty entrusts you with quiet work: an Imperial picket of two destroyers sits on the jump lane to Cádiz, watching for reinforcements. Your pair is to take it out — quickly and quietly — before it can send a single warning to the fleet.

## side03 — epilog (výhra) _(volitelné)_

### `side03-epilog-cs.mp3`

> Obě hlídkové lodě mlčí a Cádiz o tobě pořád neví. V krytém skladišti, které hlídaly, čekaly plošiny odsvahované pro Velkou armádu — teď jsou tvoje. Vplul jsi do slepého místa nepřítele a vyšel z něj silnější, než jsi tam přišel.

### `side03-epilog-en.mp3`

> Both picket ships are silent and Cádiz still does not know you are coming. In the shielded depot they guarded waited missile pods earmarked for the Grand Army — now they are yours. You sailed into the enemy's blind spot and came out stronger than you went in.

## side03 — epilog (porážka) _(volitelné)_

### `side03-epiloglose-cs.mp3`

> Jedna z hlídek stačila odeslat varování dřív, než zhasla — a Cádiz teď ví, že přicházíš. Cena za předsunutou práci, která nevyšla: nepřítel, který tě čeká.

### `side03-epiloglose-en.mp3`

> One of the pickets got its warning out before it went dark — and Cádiz now knows you are coming. The price of forward work gone wrong: an enemy who is waiting for you.

## mission12 — prolog

### `mission12-prolog-cs.mp3`

> Ráno po simulaci. V sále Královny Eleanor ještě uklízejí chlebíčky a tvoje jméno už visí na rozkazu, o který nikdo jiný nestál: celní hlídka v demarkačním pásmu. Mírová smlouva tam nepustí nic většího než křižník, a tak si bereš Auroru. Je o pět let starší než u Cádizu. To ty taky. V pásmu se za poslední čtvrtletí ztratilo jedenáct nákladních lodí a pojišťovny tomu říkají nepřízeň počasí. Piráti tomu říkají Kraken.

### `mission12-prolog-en.mp3`

> The morning after the simulation. They are still clearing sandwiches out of the Queen Eleanor Hall and your name is already on an order nobody else wanted: customs picket in the demarcation zone. The peace treaty allows nothing larger than a cruiser there, so you take Aurora. She is five years older than she was at Cádiz. So are you. Eleven freighters have gone missing in the zone this past quarter and the insurers call it bad weather. The pirates call it Kraken.

## mission12 — epilog (výhra) _(volitelné)_

### `mission12-epilog-cs.mp3`

> Kraken skončil a s ním jedna pohodlná výmluva. Imperiální rakety letošní výroby mu někdo dodával po bednách, pravidelně a s dodacím listem. V jeho deníku stojí u každé dodávky stejná adresa: Almadén, hornická osada v pásmu, kterou Impérium před měsícem uzavřelo kvůli cvičení. Rádio odtamtud mlčí. Admiralita potřebuje, aby se tam někdo podíval, a odmítá to napsat na papír.

### `mission12-epilog-en.mp3`

> Kraken is finished, and so is a comfortable excuse. Somebody was delivering this year's Imperial missiles to him by the crate, on schedule, with a delivery note. Every entry in his log carries the same address: Almadén, a mining settlement in the zone which the Empire closed a month ago for an exercise. Its radio has been silent since. The Admiralty needs somebody to go and look, and declines to put that in writing.

## mission12 — epilog (porážka) _(volitelné)_

### `mission12-epiloglose-cs.mp3`

> Kraken loví dál. Pojišťovny zvedly sazby a v kapitánských hospodách se vypráví, jak na něj námořnictvo políčilo plechovkami od čoček. Směje se u toho čím dál míň lidí.

### `mission12-epiloglose-en.mp3`

> Kraken goes on hunting. The insurers have raised their rates, and in the captains' bars they tell the story of how the Navy tried to trap him with lentil tins. Fewer people laugh at it every week.

## mission13 — prolog

### `mission13-prolog-cs.mp3`

> Almadén leží v pásmu, kde má mír svoje vlastní nařízení. Těží se tam rtuť, žijí tam tři tisíce lidí a před měsícem kolem nich Impérium vyhlásilo cvičení. Od té doby osada mlčí. Admiralita by ráda věděla proč a ještě raději by se neptala nahlas. Tvoje loď na příštích pár dní je kurýr Vlaštovka: dvacet tisíc tun motoru a šest lidí, kteří si musí vybrat, kdo bude zrovna stát.

### `mission13-prolog-en.mp3`

> Almadén lies in the zone where peace comes with its own regulations. They mine mercury there, three thousand people live there, and a month ago the Empire declared an exercise around them. The settlement has been silent since. The Admiralty would like to know why and would prefer not to ask out loud. For the next few days your ship is the courier Vlaštovka: twenty thousand tons of engine and six people who have to take turns standing up.

## mission13 — epilog (výhra) _(volitelné)_

### `mission13-epilog-cs.mp3`

> Předák z Almadénu vyblikal baterkou čtyři jména. Čtyři nákladní lodě, které v uzavřené osadě překládají bedny, o nichž nikdo neví, a pak mizí v Pomezí. Cvičení slouží jako plot, aby se na to nikdo nedíval. Admiralita vyhlásila na trase karanténu a řekla tomu hygienické opatření. Zastavovat lodě budeš ty.

### `mission13-epilog-en.mp3`

> With a torch, the foreman of Almadén flashed out four names. Four freighters that tranship crates nobody admits to in the closed settlement, then vanish into the Marches. The exercise is a fence, put up so that no one looks. The Admiralty has declared a quarantine on the route and called it a sanitary measure. The one stopping the ships will be you.

## mission13 — epilog (porážka) _(volitelné)_

### `mission13-epiloglose-cs.mp3`

> Almadén mlčí dál a za oknem s baterkou nikdo není. Cvičení generál-komodora Queipa pokračuje podle plánu, o kterém se dá číst v každých doradských novinách.

### `mission13-epiloglose-en.mp3`

> Almadén stays silent, and there is nobody at the window with the torch. General-Commodore Queipo's exercise proceeds according to plan, as you can read in every Doradan newspaper.

## mission14 — prolog

### `mission14-prolog-cs.mp3`

> Admiralita vyhlásila na trase z Almadénu karanténu a jako důvod uvedla spalničky. Dostal jsi na ni dva torpédoborce. Na jednom z nich pořád visí v umývárně cedulka, kterou jsi tam kdysi přišrouboval: Dauntless, tvoje první loď. Čtyři jména z baterky se blíží jedno po druhém. Tři patří lidem, kteří jen vezou, co se naloží. Jedno patří někomu, kdo má pod plachtou raketové šachty a výborné vychování.

### `mission14-prolog-en.mp3`

> The Admiralty has declared a quarantine on the Almadén route and given measles as the reason. You have been handed two destroyers for it. In the washroom of one of them there is still a little sign you once screwed to the wall: Dauntless, your first ship. The four names from the torch are coming in one by one. Three belong to people who simply carry whatever is loaded. One belongs to somebody with missile tubes under a tarpaulin and excellent manners.

## mission14 — epilog (výhra) _(volitelné)_

### `mission14-epilog-cs.mp3`

> V bedně mimo manifest leží anténní díly tak jemné, že je Havel nechtěl vzít do holé ruky. Poslouchá se s nimi celá hranice najednou. Na víku stojí místo určení, vytištěné úředním písmem, jako by to bylo nádraží: Tharsis. Pět let tam nikdo nelétal, protože tam není nic než vraky. Na tom místě jsi přišel o eskadru.

### `mission14-epilog-en.mp3`

> In the crate that was not on the manifest lie antenna parts so fine that Havel would not touch them with bare hands. With those you can listen to the whole border at once. The destination is printed on the lid in official type, as if it were a railway station: Tharsis. Nobody has flown there for five years, because there is nothing there but wrecks. It is the place where you lost a squadron.

## mission14 — epilog (porážka) _(volitelné)_

### `mission14-epiloglose-cs.mp3`

> Karanténa skončila dřív než spalničky, kvůli kterým se vyhlásila. Lodě z Almadénu teď létají v noci a v páru a bedny navíc už nikdo nepočítá.

### `mission14-epiloglose-en.mp3`

> The quarantine was over sooner than the measles it was declared for. The ships from Almadén now fly at night and in pairs, and nobody counts the extra crates any more.

## mission15 — prolog

### `mission15-prolog-cs.mp3`

> K Tharsis se nelétá. Na mapách je kolem něj přerušovaná čára a slovo pietní, které tam napsal někdo z kanceláře. Ty víš přesně, kde co leží, protože jsi odtamtud odlétal poslední. Teď se vracíš s Hradbou, sesterskou lodí Bastionu, a tvoje posádka je tišší než obvykle. Havel si dnes ráno vzal kravatu. Nikdo se ho na ni nezeptal.

### `mission15-prolog-en.mp3`

> Nobody flies to Tharsis. On the charts there is a dashed line around it and the word memorial, put there by somebody in an office. You know exactly where everything lies, because you were the last to leave. Now you are going back with Hradba, Bastion's sister ship, and your crew is quieter than usual. Havel put on a tie this morning. Nobody asked him about it.

## mission15 — epilog (výhra) _(volitelné)_

### `mission15-epilog-cs.mp3`

> V paměti stanice je pět let cizích hovorů a jeden rozkaz, starý tři dny. Cvičení u Almadénu skončí ostrou částí: eskadra překročí demarkační čáru a bude čekat, až někdo z Avalonu vystřelí první. Kamery jsou objednané. Datum je pozítří. Admiralita ti dává bitevní křižník, který podle smlouvy v pásmu nesmí být, a prosí tě, abys s ním nic nedělal.

### `mission15-epilog-en.mp3`

> The station's memory holds five years of other people's conversations and one order, three days old. The exercise at Almadén will end with a live phase: a squadron will cross the demarcation line and wait for somebody from Avalon to fire first. The cameras have been booked. The date is the day after tomorrow. The Admiralty is giving you a battlecruiser that the treaty does not allow in the zone, and asks you kindly to do nothing with it.

## mission15 — epilog (porážka) _(volitelné)_

### `mission15-epiloglose-cs.mp3`

> Mezi vraky u Tharsis je o jednu loď víc, nebo o jedno tajemství míň. V Paláci si pouštějí nahrávky z avalonských můstků a u Almadénu se staví tribuna pro novináře.

### `mission15-epiloglose-en.mp3`

> There is one more ship among the wrecks at Tharsis, or one secret fewer. In the Palace they are playing recordings from Avalonian bridges, and at Almadén a stand for the press is going up.

## mission16 — prolog

### `mission16-prolog-cs.mp3`

> U Almadénu postavili tribunu. Přijelo devět kamer, dvě minerálky pro každého hosta a eskadra, která podle programu dopoledne překročí hranici. Tvoje loď je Praporec, bitevní křižník, který v pásmu nesmí být, stejně jako ten jejich. Wessexová ti k němu přibalila jediný rozkaz a ten rozkaz je zákaz. Osada za tvými zády má tři tisíce lidí a mizerný výhled.

### `mission16-prolog-en.mp3`

> They have put up a stand at Almadén. Nine cameras have arrived, two bottles of table water for every guest, and a squadron which according to the programme will cross the border before noon. Your ship is Praporec, a battlecruiser that is not allowed in the zone, just like theirs. Wessex has sent a single order along with her, and that order is a prohibition. The settlement behind your back has three thousand people and a wretched view.

## mission16 — epilog (výhra) _(volitelné)_

### `mission16-epilog-cs.mp3`

> Caudillo Salazar zemřel v pět ráno ve své posteli, což se v jeho rodině ještě nikomu nepodařilo. Moc převzala junta a její tvář už znáš z přenosu. Mír trval pět let a skončil v jedenáct dvacet, s časovým razítkem. Admiralita stahuje lodě na kotviště, aby je přezbrojila. V neděli jich tam bude stát celá eskadra, bok po boku, se zhaslými klíny.

### `mission16-epilog-en.mp3`

> Caudillo Salazar died at five in the morning in his own bed, something nobody in his family had managed before. A junta has taken power, and you know its face from the broadcast. The peace lasted five years and ended at eleven twenty, with a time stamp. The Admiralty is pulling its ships back to the anchorage to rearm them. On Sunday a whole squadron will be lying there side by side with its wedges cold.

## mission16 — epilog (porážka) _(volitelné)_

### `mission16-epiloglose-cs.mp3`

> Večerní vydání doradských novin mělo fotografii přes celou stranu a titulek hotový od středy. Almadén na ní není vidět. Nikdo si toho nevšiml.

### `mission16-epiloglose-en.mp3`

> The evening edition of the Doradan papers carried a full-page photograph and a headline that had been ready since Wednesday. You cannot see Almadén in it. Nobody noticed.

## mission17 — prolog

### `mission17-prolog-cs.mp3`

> Caudillo je po smrti, v metropoli vládne junta a smlouva z Cádizu platí jen na papíře, který nikdo nevypověděl. Dostal jsi čtyři těžké křižníky a kotviště Otava, kde se dá v moři koupat a kde trajekt jezdí podle jízdního řádu. V sobotu večer jsi podepsal vycházky, tři sta dvanáct kusů. V neděli dopoledne piješ na můstku druhou kávu, tvoje Hradba má studené prstence a Viktor Soames se nudí u senzorů. Pak se nudit přestane.

### `mission17-prolog-en.mp3`

> The caudillo is dead, a junta rules the capital, and the Cádiz treaty survives only on paper that nobody has bothered to denounce. You have been given four heavy cruisers and Otava anchorage, where the sea is warm and the ferry runs to a timetable. On Saturday evening you signed the liberty passes, three hundred and twelve of them. On Sunday morning you are on Hradba's bridge with your second coffee, the rings are cold and Viktor Soames is bored at the sensors. Then he stops being bored.

## mission17 — epilog (výhra) _(volitelné)_

### `mission17-epilog-cs.mp3`

> Vyhlášení války dorazilo dvě hodiny po první salvě, jako příloha k žádosti o vrácení nespotřebované munice. Podobné neděle měla ten den ještě čtyři další kotviště a dvě z nich už se neozvala. Flotila se stahuje k vnitřním soustavám a stanice na Pomezí zůstaly bez paliva a bez léků. Někdo jim je musí dovézt. Dostaneš na to šest obchodníků a dva torpédoborce, protože víc jich není.

### `mission17-epilog-en.mp3`

> The declaration of war arrived two hours after the first salvo, attached to a request for the return of unexpended ordnance. Four other anchorages had the same kind of Sunday, and two of them have not been heard from since. The fleet is pulling back to the inner systems, and the stations in the Marches have been left without fuel or medicine. Somebody has to bring it to them. You are given six freighters and two destroyers for the job, because there are no more to give.

## mission17 — epilog (porážka) _(volitelné)_

### `mission17-epiloglose-cs.mp3`

> Kotviště Otava padlo dřív, než prstence stačily vychladnout podruhé. V hlášení junty stojí, že generál-komodor předešel útoku. O neděli se v něm nepíše.

### `mission17-epiloglose-en.mp3`

> Otava anchorage fell before the rings had time to go cold a second time. The junta's communiqué says the General-Commodore forestalled an attack. It does not mention Sunday.

## mission18 — prolog

### `mission18-prolog-cs.mp3`

> Admirálové většinou neveleli dvěma torpédoborcům. Většinou jich ale také měli víc. Stoupáš na můstek Dauntless poprvé po šesti letech a tvoje křeslo je níž, než si pamatuješ. Za oknem stojí šest nákladních lodí a na jejich palubách sto devadesát osm lidí, kteří dostali rozkazy na jedné stránce: držte se u sebe, nevysílejte, nečekejte na nikoho. Námořníci téhle trase říkají jménem, které v rozkazech není. Reyes si před odletem opsala seznamy posádek a na dotaz odpověděla, že je to kvůli hmotnosti.

### `mission18-prolog-en.mp3`

> Admirals do not as a rule command two destroyers. As a rule they also have more of them. You step onto Dauntless's bridge for the first time in six years and the chair is lower than you remember. Outside the window lie six freighters with a hundred and ninety-eight people aboard, who have been given their orders on a single page: stay together, do not transmit, wait for no one. The sailors have a name for this route that is not in the orders. Before departure Reyes copied out the crew lists, and when asked she said it was to do with the mass.

## mission18 — epilog (výhra) _(volitelné)_

### `mission18-epilog-cs.mp3`

> Stanice na Pomezí svítí a na třech z nich už se nestojí fronta na vodu. Admiralita si z tvého hlášení vypsala jediné číslo a poslala další konvoj. A pak ještě něco: obálku s fotografiemi loděnice Santa Brígida, kde stojí v řadě tři rozestavěné trupy a tedy i příští rok nájezdů. Půjčují ti Praporec. Rozkaz má tři slova: udeř a zmiz.

### `mission18-epilog-en.mp3`

> The stations in the Marches have their lights on, and at three of them people no longer queue for water. The Admiralty copied a single number out of your report and sent the next convoy. Then it sent something else: an envelope of photographs of the Santa Brígida yard, where three unfinished hulls stand in a row, and with them next year's raids. You are being lent Praporec. The order is three words long: strike and vanish.

## mission18 — epilog (porážka) _(volitelné)_

### `mission18-epiloglose-cs.mp3`

> Konvoj nedoletěl. Na stanicích Pomezí zhasnou nejdřív reklamy, potom chodby a nakonec nemocnice. Další konvoj vypluje za tři týdny, bude-li s čím.

### `mission18-epiloglose-en.mp3`

> The convoy did not arrive. On the stations in the Marches the advertisements will go dark first, then the corridors and finally the hospitals. The next convoy sails in three weeks, if there is anything to sail in.

## mission19 — prolog

### `mission19-prolog-cs.mp3`

> Praporec si tě pamatuje. Kdysi jsi s ním u Keravu přepadl zlatou flotilu a tvoje kajuta má pořád skříň, která nejde dovřít. Teď letíš vedle deseti tisíc kamenů, které v téhle soustavě padají jednou za jedenáct let, a snažíš se být desetitisící první. Klín je vypnutý, světla také. Dole ve strojovně sedí Havel s Viktorem Soamesem u jedné termosky, a i když si nemají moc co říct, ani jeden zatím neodešel.

### `mission19-prolog-en.mp3`

> Praporec remembers you. You once took her to Kerav to ambush the treasure fleet, and the locker in your cabin still will not close. Now you are flying beside ten thousand rocks that fall through this system once every eleven years, doing your best to be the ten thousand and first. The wedge is off and so are the lights. Down in engineering Havel and Viktor Soames are sharing a thermos, and although they have little to say to each other, neither of them has left yet.

## mission19 — epilog (výhra) _(volitelné)_

### `mission19-epilog-cs.mp3`

> Snímky z loděnice dorazily na Admiralitu dřív než ty. Junta oznámila, že Santa Brígidu zasáhl meteorický roj, a je to poprvé, co jsi s jejím hlášením skoro souhlasil. Na jihu mezitím Impérium zkouší, jestli Kaledon vydrží sám, a Kaledon o pomoc nepožádal. Poslal jen pozvánku na bohoslužbu, s přiloženým seznamem lodí, které nemají velitele. Admiralita usoudila, že pozvánka je určena tobě.

### `mission19-epilog-en.mp3`

> The pictures from the yard reached the Admiralty before you did. The junta announced that Santa Brígida had been struck by a meteor swarm, and for the first time you very nearly agreed with one of its communiqués. In the south, meanwhile, the Empire is testing whether Caledon can stand alone, and Caledon has not asked for help. It has merely sent an invitation to a church service, with a list attached of ships that have no commander. The Admiralty has concluded that the invitation is meant for you.

## mission19 — epilog (porážka) _(volitelné)_

### `mission19-epiloglose-cs.mp3`

> Santa Brígida spustila tři lodě podle plánu a jednu z nich pokřtila Meteoro. V Doradě se tomu smáli celý týden.

### `mission19-epiloglose-en.mp3`

> Santa Brígida launched three ships on schedule and christened one of them Meteoro. They laughed about it in Dorada for a week.

## mission20 — prolog

### `mission20-prolog-cs.mp3`

> Bohoslužba trvala dvě hodiny a tvoje jméno v ní zaznělo jednou, mezi modlitbou za déšť a modlitbou za neposlušné syny. Potom tě odvedli do loděnice. Šest kaledonských lodí má boky zalátané ručně, plošiny uvázané po dvou a na každém můstku kříž, který si posádka vyrobila z prvního zásahu. Mají horší zaměřovače než Avalon a říkají to nahlas, aby to neřekl někdo jiný. Za tři hodiny tu bude imperiální stěna.

### `mission20-prolog-en.mp3`

> The service lasted two hours, and your name was spoken in it once, between a prayer for rain and a prayer for disobedient sons. Then they took you to the yard. The six Caledonian ships have hand-patched flanks, pods lashed together in pairs, and on every bridge a cross that the crew made out of their first hit. Their fire control is worse than Avalon's, and they say so aloud before anybody else can. In three hours an Imperial wall will be here.

## mission20 — epilog (výhra) _(volitelné)_

### `mission20-epilog-cs.mp3`

> Kaledon drží a jeho zvony bylo slyšet i na imperiálních frekvencích. Mezitím ale Impérium udeřilo tam, kde se nezvoní. U Vesperu ztratila Avalonská stěna za jedno odpoledne pět velkých lodí. Vladař mezi nimi není, zato je tam sám, prostřílený a s konvojem raněných, který neumí letět rychleji. Voláš o hodinu později. Odpoví ti hlas, který neznáš, a prosí, abys přijel velet, protože už tam není nikdo, kdo by směl.

### `mission20-epilog-en.mp3`

> Caledon is holding, and its bells could be heard on the Imperial frequencies as well. In the meantime, though, the Empire has struck where there are no bells. At Vesper the Avalonian wall lost five capital ships in one afternoon. Vladař is not among them, but she is out there alone, shot full of holes, with a convoy of wounded that cannot fly any faster. You call an hour later. A voice you do not know answers and asks you to come and take command, because there is nobody left there who is entitled to.

## mission20 — epilog (porážka) _(volitelné)_

### `mission20-epiloglose-cs.mp3`

> Kaledon si své mrtvé pohřbil sám a na pohřeb Avalon nepozval. Spojenectví tím nekončí. Jen o něm od té doby nikdo nezpívá.

### `mission20-epiloglose-en.mp3`

> Caledon buried its own dead and did not invite Avalon to the funeral. The alliance does not end with that. It is only that nobody sings about it any more.

## mission21 — prolog

### `mission21-prolog-cs.mp3`

> Kurýr tě přesadil na Vladaře za letu, protože nebyl čas zastavit. Na vlajkovém můstku chybí strop a tvoje křeslo má na opěradle ruku někoho, kdo se ho držel moc pevně. Bitvu u Vesperu prohrál admirál, jehož jméno se dozvíš až z hlášení. Tobě z ní zbyly čtyři lodě, jeden lazaret a šedesát milionů kilometrů. Halvorsen si prošla seznamy posádek dvakrát. U křižníku Stálice se zastavila a do deníku si k němu zapsala: velitel, zástupce velitele, navigátor. A za každé jméno udělala tečku.

### `mission21-prolog-en.mp3`

> The courier transferred you to Vladař in flight, because there was no time to stop. The flag bridge is missing its ceiling, and on the back of your chair is the handprint of someone who held on to it too hard. The battle of Vesper was lost by an admiral whose name you will only learn from the report. What it left you is four ships, one hospital and sixty million kilometres. Halvorsen has been through the crew lists twice. At the cruiser Stálice she stopped, and wrote beside it in the log: captain, deputy captain, navigator. After each of them she put a full stop.

## mission21 — epilog (výhra) _(volitelné)_

### `mission21-epilog-cs.mp3`

> Generál-komodor Queipo vydal o Vesperu zprávu na šest stran a vítězství v ní popsal střízlivě, což je na tom nejhorší. Naši četli jen seznam lodí, které se vrátily. Vladař zůstane v doku dva měsíce a Impérium to ví. Jeho bitevní křižníky teď loví po dvojicích na trasách, které nemá kdo hlídat, a všiml si toho jen jeden člověk. Leží na ošetřovně, píše levou rukou a svůj nápad nazval Past na lovce.

### `mission21-epilog-en.mp3`

> General-Commodore Queipo issued a six-page communiqué on Vesper and described his victory soberly, which is the worst thing about it. Our people read only the list of ships that came back. Vladař will be in dock for two months, and the Empire knows it. Its battlecruisers are now hunting in pairs along routes that nobody is left to guard, and only one person has noticed. He is lying in sickbay, writing with his left hand, and he has called his idea the Hunter's Trap.

## mission21 — epilog (porážka) _(volitelné)_

### `mission21-epiloglose-cs.mp3`

> Od Vesperu se nevrátil nikdo, kdo by mohl vyprávět, jak to bylo. Generál-komodor to vyprávěl za ně a mluvil o nich s uznáním.

### `mission21-epiloglose-en.mp3`

> Nobody came back from Vesper who could tell how it had been. The General-Commodore told it for them, and spoke of them with respect.

## mission21 — konec „klid" _(volitelné)_

### `mission21-epilog-klid-cs.mp3`

> Generál-komodor Queipo vydal o Vesperu zprávu na šest stran a o čtyřech minutách ticha v ní není ani slovo. Napsal je Okafor do tvého hlášení, s časem začátku a konce. Vladař zůstane v doku dva měsíce a Impérium to ví. Jeho bitevní křižníky teď loví po dvojicích na trasách, které nemá kdo hlídat, a všiml si toho jen jeden člověk. Leží na ošetřovně, píše levou rukou a svůj nápad nazval Past na lovce.

### `mission21-epilog-klid-en.mp3`

> General-Commodore Queipo issued a six-page communiqué on Vesper, and it does not contain a word about four minutes of silence. Okafor put them in your report, with the time they began and the time they ended. Vladař will be in dock for two months, and the Empire knows it. Its battlecruisers are now hunting in pairs along routes that nobody is left to guard, and only one person has noticed. He is lying in sickbay, writing with his left hand, and he has called his idea the Hunter's Trap.

## mission22 — prolog

### `mission22-prolog-cs.mp3`

> Plán má jedenáct stran a je psaný levou rukou. Na první je nakreslená past na myši, na poslední seznam zeleniny. Admiralita ho schválila za dvacet minut, protože nic jiného neměla. Tvoje Aurora je po osmi letech zase celá šedá a v nákladovém prostoru Kapusty tuhne stavební pěna. Praporčík Soames nesmí z ošetřovny. Nechal si tam natáhnout interkom a sestra tvrdí, že od té doby má lepší tlak on i ona.

### `mission22-prolog-en.mp3`

> The plan is eleven pages long and written with the left hand. The first page has a drawing of a mousetrap, the last a list of vegetables. The Admiralty approved it in twenty minutes, having nothing else. After eight years your Aurora is grey all over again, and building foam is setting in Kapusta's hold. Ensign Soames is not allowed out of sickbay. He had an intercom run in there, and the nurse claims that his blood pressure has improved since then, and so has hers.

## mission22 — epilog (výhra) _(volitelné)_

### `mission22-epilog-cs.mp3`

> Impérium přestalo lovit ve dvojicích a začalo hledat zeleninu. Tři týdny nepřepadlo jediný konvoj, protože každý vypadal podezřele. Ty tři týdny stačily: Admiralita sehnala dva dreadnoughty, plošiny z celého Avalonu a mapu soustavy, kterou nikdo z tvých lidí nemá rád. V Seville stojí pevnost, která drží celou frontu. Vedle ní jsou civilní doky. A ty budeš muset rozhodnout, jestli se před útokem zaklepe.

### `mission22-epilog-en.mp3`

> The Empire stopped hunting in pairs and started looking for vegetables. For three weeks it did not attack a single convoy, because every one of them looked suspicious. Those three weeks were enough: the Admiralty scraped together two dreadnoughts, pods from all over Avalon and a map of a system none of your people like. At Sevilla stands a fortress that holds the whole front. Beside it are civilian docks. And you will have to decide whether to knock before you attack.

## mission22 — epilog (porážka) _(volitelné)_

### `mission22-epiloglose-cs.mp3`

> Past sklapla naprázdno. Imperiální rozhlas četl manifest Kapusty v pořadu pro zahrádkáře a tentokrát se smáli i v Avalonu.

### `mission22-epiloglose-en.mp3`

> The trap snapped shut on nothing. Imperial radio read Kapusta's manifest out on its gardening programme, and this time they laughed in Avalon as well.

## mission23 — prolog

### `mission23-prolog-cs.mp3`

> Dva dreadnoughty, jeden bitevní křižník a plošiny, které Admiralita posbírala po celém Avalonu, včetně dvou z muzea. Tak velkou stěnu jsi nevedl od Cádizu. Tvoje mapa má u Sevilly kolečko s číslem čtyřicet, to jsou roky. Postavil ji muž, který předtím stavěl katedrály, a Lindqvistová má jeho výkresy rozložené po celé strojovně. Hned vedle pevnosti je druhé kolečko, menší, a u něj nikdo nenapsal nic. To jsou civilní doky.

### `mission23-prolog-en.mp3`

> Two dreadnoughts, one battlecruiser, and pods the Admiralty has gathered from all over Avalon, two of them out of a museum. You have not led a wall this size since Cádiz. On your map Sevilla is a circle with the number forty in it, which is years. It was built by a man who had built cathedrals before that, and Lindqvist has his drawings spread out all over engineering. Right beside the fortress is a second circle, a smaller one, and nobody has written anything next to it. Those are the civilian docks.

## mission23 — epilog (výhra) _(volitelné)_

### `mission23-epilog-cs.mp3`

> Za Sevillou už je vidět vnitřní Impérium a cesta na Doradu má poprvé délku, která se dá říct nahlas. V archivu pevnosti našla Reyes seznam převozů: vězni, čtyři sta jmen, cíl měsíc bez jména. Jedna z lodí na seznamu se jmenuje Hermes. Okafor si ten řádek přečetl dvakrát, sundal si sluchátka a šel za tebou, a cestou neřekl nikomu ani slovo.

### `mission23-epilog-en.mp3`

> Beyond Sevilla you can already see the inner Empire, and for the first time the road to Dorada has a length that can be said out loud. In the fortress archive Reyes found a list of transports: prisoners, four hundred names, destination a moon without one. One of the ships on the list is called Hermes. Okafor read that line twice, took off his headset and went to find you, and on the way he did not say a word to anybody.

## mission23 — epilog (porážka) _(volitelné)_

### `mission23-epiloglose-cs.mp3`

> Sevilla stojí jedenačtyřicátý rok. Dva dreadnoughty Admiralita odepsala a plošiny z muzea zapsala jako ztrátu kulturní.

### `mission23-epiloglose-en.mp3`

> Sevilla is standing for its forty-first year. The Admiralty has written off two dreadnoughts and entered the pods from the museum as a cultural loss.

## mission24 — prolog

### `mission24-prolog-cs.mp3`

> Rok 429, leden. Seznam ze Sevilly má čtyři sta jmen a měsíc, který na žádné mapě nemá jméno. Kurýr Hermes II je na něm taky, i se všemi devíti lidmi. Rozvědka mezitím koupila od bývalého skladníka účet za brambory: zařízení, které je odebírá, platí za šedesát porcí denně. Čtyři sta jmen, šedesát porcí. Nikdo na poradě ten rozdíl nahlas neodečetl. Tvoje rychlá skupina má tři lodě: Praporec, který už jednou ušel silnějším, starou Auroru a torpédoborec Bouře. Halvorsen položila účet na stůl a dlouho hledala, kam se na takový papír píše rozkaz.

### `mission24-prolog-en.mp3`

> January 429. The list from Sevilla has four hundred names on it and a moon that is nameless on every chart. The courier Hermes II is there too, with all nine of her people. Meanwhile intelligence has bought a potato bill from a former storeman: the facility that takes the potatoes pays for sixty portions a day. Four hundred names, sixty portions. Nobody at the briefing did that subtraction aloud. Your fast group is three ships: Praporec, who has walked away from stronger company before, old Aurora, and the destroyer Bouře. Halvorsen laid the bill on the table and spent a long time looking for the place on it where one writes an order.

## mission24 — epilog (výhra) _(volitelné)_

### `mission24-epilog-cs.mp3`

> V doku u Křižovatky vystupovalo z Aurory a Praporce čtyři sta dvanáct lidí skoro dvě hodiny, protože se pořád zastavovali a pouštěli jeden druhého. Kuchař z Rekreačního zařízení 6 vařil sedmkrát víc, než kolik účtoval, a za brambory navíc platil ze svého; toho muže teď hledá Impérium i Admiralita, každý kvůli něčemu jinému. O dva dny později vyšla v doradských novinách celostránková výzva. Generál-komodor Queipo zve admirála Rowana na souboj. Jedna loď proti jedné, s fotografem.

### `mission24-epilog-en.mp3`

> At the Junction dock it took four hundred and twelve people nearly two hours to come off Aurora and Praporec, because they kept stopping to let each other go first. The cook at Recreational Facility 6 had been making seven times what he billed for and paying for the extra potatoes himself; the Empire and the Admiralty are both looking for him now, for different reasons. Two days later the Doradan papers carried a full-page challenge. General-Commodore Queipo invites Admiral Rowan to a duel. One ship against one, with a photographer.

## mission24 — epilog (porážka) _(volitelné)_

### `mission24-epiloglose-cs.mp3`

> Tábor na San Lázaru druhý den odebral šedesát porcí jako obvykle. Hermes II se dál vede jako nezvěstná.

### `mission24-epiloglose-en.mp3`

> The next day the camp on San Lázaro took delivery of its usual sixty portions. Hermes II is still listed as missing.

## mission25 — prolog

### `mission25-prolog-cs.mp3`

> Výzva zabrala celou stranu a fotografie generála-komodora Queipa tři čtvrtiny z ní. Podle textu Impérium nikdy nechtělo válku, jen satisfakci. Dame Alice Wessexová ti ten výstřižek poslala bez průvodního dopisu, zato s razítkem Přijato. Dokud se všechny doradské objektivy budou dívat k Talaveře, proklouzne Pomezím čtyřicet transportů s posilami. Je to rozumný obchod a tvoje loď je v něm ta zaplacená položka. Vladař vyplul v noci. Halvorsen si do kapsy dala pravidla souboje, i když je Queipo napsal sám.

### `mission25-prolog-en.mp3`

> The challenge took up a whole page and the photograph of General-Commodore Queipo took up three quarters of that. According to the text the Empire never wanted a war, only satisfaction. Dame Alice Wessex sent you the cutting without a covering letter but with an Accepted stamp on it. While every lens in Dorada is pointed at Talavera, forty transports of reinforcements will slip through the Marches. It is a sensible bargain and your ship is the part that has been paid. Vladař sailed at night. Halvorsen put the rules of the duel in her pocket, although Queipo had written them himself.

## mission25 — epilog (výhra) _(volitelné)_

### `mission25-epilog-cs.mp3`

> Doradské večerní zprávy ukázaly Queipa s rukou v šátku. Žádná ze čtyřiceti transportních lodí se do zpráv nedostala, a všechny dorazily. Týden nato ležela na stole tvé kajuty obálka, kterou nikdo neposlal. Byla v ní jediná stránka vytržená ze zápisníku: drobné písmo, čísla z Cádizu hodinu po hodině, a u jednoho z nich poznámka, že tudy letěl stín bez klínu. Na rubu jinou tužkou souřadnice a datum.

### `mission25-epilog-en.mp3`

> The Doradan evening news showed Queipo with his arm in a sling. None of the forty transports made the bulletin, and all of them arrived. A week later there was an envelope on the desk in your cabin that nobody had sent. It held a single page torn from a notebook: small handwriting, figures from Cádiz hour by hour, and beside one of them a remark that a shadow without a wedge had passed this way. On the back, in a different pencil, coordinates and a date.

## mission25 — epilog (porážka) _(volitelné)_

### `mission25-epiloglose-cs.mp3`

> Souboj trval přesně tak dlouho, aby se vešel do večerních zpráv. Transporty se otočily a posily do Pomezí nedorazily.

### `mission25-epiloglose-en.mp3`

> The duel lasted exactly long enough to fit the evening news. The transports turned back and the reinforcements never reached the Marches.

## mission26 — prolog

### `mission26-prolog-cs.mp3`

> Rukopis poznal Okafor. Četl ho po Cádizu ve spisech tak dlouho, až se mu to drobné písmo začalo zdát. Stránka ze zápisníku kapitána Arriagy, souřadnice, datum. Rozvědka tvrdí, že je to past, a uvádí tři důvody. Halvorsen tvrdí, že je to pravda, a uvádí jeden: v pasti by rozvědka nic nenašla. Tvoje Aurora čeká na místě o hodinu dřív a s vypnutými světly. Mezi ní a cestou domů někdo rozložil miny. Podle úhledných rozestupů na nich záleželo někomu, kdo si práci po sobě kontroluje.

### `mission26-prolog-en.mp3`

> It was Okafor who knew the handwriting. After Cádiz he had read it in the files for so long that he began to dream in it. A page from the notebook of Captain Arriaga, coordinates, a date. Intelligence says it is a trap and offers three reasons. Halvorsen says it is genuine and offers one: if it were a trap, intelligence would not have noticed. Your Aurora is waiting on the spot an hour early with her lights off. Between her and the way home somebody has laid mines. To judge by the tidy spacing, they mattered to someone who checks his own work.

## mission26 — epilog (výhra) _(volitelné)_

### `mission26-epilog-cs.mp3`

> V zápisníku je obrana Dorady stránku po stránce: miny, pevnosti, střídání hlídek a na okraji poznámky, komu ta čísla pisatel hlásil a kdo mu neodpověděl. Taky je tam jedna věta podtržená dvakrát. Junta stahuje všechny lodě, které ještě létají, k soustavě Vigilia, na jediný úzký průchod mezi tebou a hlavním městem. Je jich pětadvacet. Tolik jich má i Avalon, když se připočítá Kaledon a nikdo neonemocní.

### `mission26-epilog-en.mp3`

> The notebook holds the defences of Dorada page by page: mines, fortresses, the rota of the pickets, and in the margins the names of the people to whom the writer reported these figures and who never answered. It also has one sentence underlined twice. The junta is pulling every ship that still flies back to the Vigilia system, the only narrow way between you and the capital. There are twenty-five of them. Avalon has as many, if you count Caledon and nobody falls ill.

## mission26 — epilog (porážka) _(volitelné)_

### `mission26-epiloglose-cs.mp3`

> Doradské noviny přinesly krátkou zprávu o zrádci, který neuposlechl výzvu. O zápisníku v ní nebylo nic, takže ho nejspíš hledají taky.

### `mission26-epiloglose-en.mp3`

> The Doradan papers carried a short item about a traitor who failed to answer a challenge. It said nothing about a notebook, so they are probably looking for it too.

## mission27 — prolog

### `mission27-prolog-cs.mp3`

> U Vigilie se nesvítí. Hnědý trpaslík dává tolik tepla co lepší kamna a posádky tomu místu začaly říkat Noc, ještě než sem dorazily. Dvacet avalonských lodí a pět kaledonských stojí v řadě a tvoje je uprostřed. V poledne lodního času přišla z Admirality depeše, že je to nejspíš naposledy. Dopoledne přišla podobná, jenom bez slova nejspíš. Havel ji použil na podložení stolu ve strojovně, protože se kýval. Junta stáhla k Vigilii všechno, co ještě letí. Kdo tudy projde, bude mít za čtrnáct dní Doradu v okně.

### `mission27-prolog-en.mp3`

> There is no light at Vigilia. The brown dwarf gives off about as much heat as a good stove, and the crews were calling the place Night before they ever got here. Twenty Avalonian ships and five Caledonian stand in line with yours in the middle. At noon ship's time a dispatch came from the Admiralty to say that this is probably the last time. There had been a similar one that morning, only without the word probably. Havel used it to level the table in the engine room, which had a wobble. The junta has pulled back to Vigilia everything that still flies. Whoever gets through will have Dorada in the window in a fortnight.

## mission27 — epilog (výhra) _(volitelné)_

### `mission27-epilog-cs.mp3`

> K ránu lodního času napočítala Reyes klíny, které ještě svítily, a předala ti je na lístku, protože to číslo nechtěla říct nahlas. Kaledonci zpívali, dokud nebylo spojení tak dobré, že je mohl někdo okřiknout, a pak ještě chvíli. Junta přišla o stěnu, ne o rádio. Druhý den vyšel z Dorady rozkaz pro všechny ustupující jednotky: nenechat Avalonu nic, co stojí. U Rosalíe jsou tři kolonie, sedmapadesát tisíc lidí, a všechny patří Impériu.

### `mission27-epilog-en.mp3`

> Towards morning, ship's time, Reyes counted the wedges that were still lit and handed you the figure on a slip of paper, because she did not want to say it aloud. The Caledonians sang until the circuits were good enough for somebody to tell them to stop, and then for a while longer. The junta had lost its wall but not its radio. The next day an order went out from Dorada to all retreating units: leave Avalon nothing standing. In the Rosalía system there are three colonies, fifty-seven thousand people, and every one of them belongs to the Empire.

## mission27 — epilog (porážka) _(volitelné)_

### `mission27-epiloglose-cs.mp3`

> Zbytek stěny se vrátil ke Křižovatce a dva dny se tam lodě hlásily opožděně, jedna po druhé, až přestaly. Junta vyhlásila svátek. Cesta na Doradu je zavřená.

### `mission27-epiloglose-en.mp3`

> What was left of the wall came back to the Junction, and for two days ships reported in late, one after another, until they stopped. The junta declared a public holiday. The road to Dorada is shut.

## mission28 — prolog

### `mission28-prolog-cs.mp3`

> Rozkaz z Dorady má jednu větu a žádný podpis: nenechat Avalonu nic, co stojí. Netýká se kasáren ani doků, ty už junta nemá. Týká se domů. Dva dny za frontou letíš kolem míst, která jsou na mapě a jinde ne. Teď tvoje eskadra vystoupila u Rosalíe s hodinou k dobru a na obzoru to ještě svítí jako světla v oknech, ne jako oheň. Okafor si sundal sluchátka, otřel je rukávem a nasadil si je znovu.

### `mission28-prolog-en.mp3`

> The order from Dorada is one sentence long and has no signature: leave Avalon nothing standing. It does not mean barracks or docks, the junta has none left. It means houses. For two days behind the front you have been flying past places that are on the chart and nowhere else. Now your squadron has come out at Rosalía with an hour in hand, and what glows on the horizon still looks like lights in windows and not like fire. Okafor took off his headphones, wiped them on his sleeve and put them back on.

## mission28 — epilog (výhra) _(volitelné)_

### `mission28-epilog-cs.mp3`

> Lidé z Rosalíe vyšli z krytů druhý den ráno a první, co udělali, byla snídaně. Dali ji i tvým výsadkářům, kteří předtím nevěděli, kam s rukama. Odpoledne se u velitelského stanu zastavil starosta a chtěl vědět, komu má teď odvádět daně. Večer přišla depeše z Admirality: Dorada. Vigilia je volná, stěna junty leží u ní a hlavní město brání dvě pevnosti, zbytek flotily a generál-komodor Queipo, který konečně nemá kam odletět.

### `mission28-epilog-en.mp3`

> The people of Rosalía came out of the shelters the next morning and the first thing they did was make breakfast. They gave some to your landing parties, who until then had not known what to do with their hands. In the afternoon the mayor stopped by the command tent and wanted to know to whom he should be paying his taxes now. In the evening a dispatch came from the Admiralty: Dorada. Vigilia is open, the junta's wall lies beside it, and the capital is defended by two fortresses, the remains of a fleet and General-Commodore Queipo, who has finally run out of places to fly to.

## mission28 — epilog (porážka) _(volitelné)_

### `mission28-epiloglose-cs.mp3`

> Majáky z Rosalíe byly slyšet ještě čtyři dny. Doradské zprávy je označily za avalonskou propagandu a na páté ráno měly pravdu aspoň v tom, že už nehrály.

### `mission28-epiloglose-en.mp3`

> The beacons of Rosalía could be heard for four more days. The Doradan news called them Avalonian propaganda, and by the fifth morning there was nothing left to contradict it.

## mission29 — prolog

### `mission29-prolog-cs.mp3`

> Osm let ses díval na Doradu jako na okraj mapy. Teď ji máš v okně a vypadá jako každá jiná planeta, na které bydlí lidé: modrá, trochu zamračená, na noční straně drobná světla. Tvoje flotila má deset lodí, všechny záplatované, a na Vladaři si někdo ke dveřím strojovny připsal křídou počet dní do domova, pak ho setřel a napsal znovu. V kajutě leží rozkaz od Dame Alice Wessexové. Má dvě strany a místo podpisu je prázdná linka.

### `mission29-prolog-en.mp3`

> For eight years you looked on Dorada as the edge of the map. Now you have it in the window and it looks like any other planet with people living on it: blue, rather cloudy, small lights on the night side. Your fleet is ten ships, every one of them patched, and on Vladař somebody has chalked the number of days till home beside the engine room door, rubbed it out and written it up again. In your cabin lies an order from Dame Alice Wessex. It runs to two pages, and where the signature should be there is an empty line.

## mission29 — epilog (výhra) _(volitelné)_

### `mission29-epilog-cs.mp3`

> Válka skončila v jedenáct hodin a čtyři minuty místního času. Ve skutečnosti skončila o něco později, protože dvě hlídky u Pomezí neměly zapnuté rádio.

### `mission29-epilog-en.mp3`

> The war ended at four minutes past eleven, local time. In fact it ended somewhat later, because two pickets out in the Marches did not have their radios switched on.

## mission29 — epilog (porážka) _(volitelné)_

### `mission29-epiloglose-cs.mp3`

> Zbytek flotily se vrátil k Vigilii. Na Doradě se slavilo na rozkaz a ve čtvrtek se zase stála fronta na chleba. Válka bude pokračovat, dokud ji někdo nedokáže přestat vést.

### `mission29-epiloglose-en.mp3`

> What was left of the fleet went back to Vigilia. On Dorada there were celebrations by order, and on Thursday the bread queue was back. The war will go on until somebody manages to stop waging it.

## mission29 — konec „ending-kapitulace" _(volitelné)_

### `mission29-epilog-ending-kapitulace-cs.mp3`

> Generál-komodor Queipo opustil Doradu téhož odpoledne s jedním kufrem a s tvým podpisem. V podpalubí Invicta mezitím stála fronta na jediný telefon a posádka si do ní losovala čísla. Do hlavního města vešla správa, která se představila jménem, a nikdo při tom nevystřelil. O Queipovi budeš číst ještě jednou, v zimě, malým písmem na ekonomické straně: obchodní banka oznamuje nového člena rady. Teď je ale srpen, lodě se vracejí po dvou po třech domů a u Strážné brány se zase vybírá clo. Někdo tu celní hlídku musí sloužit.

### `mission29-epilog-ending-kapitulace-en.mp3`

> General-Commodore Queipo left Dorada that same afternoon with one suitcase and your signature. Below decks on Invicto they were queueing for the only telephone and drawing lots for places. The administration that walked into the capital introduced itself by name, and not a shot was fired. You will read about Queipo once more, in the winter, in small print on the business page: a merchant bank announces a new member of its board. But now it is August, the ships are going home in twos and threes, and at the Watchgate they are collecting customs again. Somebody has to stand that picket.

## mission29 — konec „ending-znicen" _(volitelné)_

### `mission29-epilog-ending-znicen-cs.mp3`

> Osm set dvanáct jmen přišlo z hlavního města druhý den, opsaných rukou, protože tiskárny ještě patřily tiskovému oddělení. Reyes si ten seznam vzala do kajuty. Junta bez Queipa nevydržela do večera a do města vešla správa, která se představila jménem, a nikdo při tom nevystřelil. V Trůnní radě se tě jeden pán zeptal, jestli tu nabídku někdo slyšel. Slyšela ji celá flotila. Teď je srpen, lodě se vracejí po dvou po třech domů a u Strážné brány se zase vybírá clo. Někdo tu celní hlídku musí sloužit.

### `mission29-epilog-ending-znicen-en.mp3`

> Eight hundred and twelve names came up from the capital the next day, copied out by hand, because the printers still belonged to the press office. Reyes took the list to her cabin. Without Queipo the junta did not last until evening, and the administration that walked into the city introduced itself by name, and not a shot was fired. In the Council a gentleman asked you whether anybody had heard that offer. The whole fleet had heard it. Now it is August, the ships are going home in twos and threes, and at the Watchgate they are collecting customs again. Somebody has to stand that picket.

## mission30 — prolog

### `mission30-prolog-cs.mp3`

> Prosinec 429. Pozvánka byla na služebním papíře a zněla: praporčík V. Soames přebírá celní hlídku u Strážné brány a dovoluje si pozvat admirála Rowana, pokud nemá nic lepšího. Neměl jsi nic lepšího. Dauntless má nový nátěr a na můstku jedno křeslo navíc, přišroubované tak, aby se z něj nedalo na nic dosáhnout. Tvoje staré místo je obsazené. U strojovny stojí Havel, který je v penzi, na spojení Okafor, který má od pondělí vlastní loď, a u taktického pultu Reyes, která má dovolenou. Všichni tvrdí, že jdou zrovna kolem. Halvorsen odjíždí zítra na Akademii a v ruce drží posuvné měřítko.

### `mission30-prolog-en.mp3`

> December 429. The invitation was on service paper and read: Ensign V. Soames is taking over the customs picket at the Watchgate and ventures to invite Admiral Rowan, if he has nothing better to do. You had nothing better to do. Dauntless has a new coat of paint and one extra chair on the bridge, bolted down where nothing can be reached from it. Your old place is taken. By the engine room stands Havel, who is retired; at communications Okafor, who has had his own ship since Monday; and at the tactical desk Reyes, who is on leave. They all maintain that they were just passing. Halvorsen leaves for the Academy tomorrow and has a pair of calipers in her hand.

## mission30 — epilog (výhra) _(volitelné)_

### `mission30-epilog-cs.mp3`

> V lodním deníku ANS Dauntless stojí k tomu dni pět řádků. Tři lodě zkontrolovány. Závady žádné. Výstřely žádné. Na palubě hosté. Pátý řádek je připsaný jinou rukou, červeně, a je v něm jedno slovo a datum.

### `mission30-epilog-en.mp3`

> The log of ANS Dauntless has five lines for that day. Three ships inspected. Nothing to report. No shots fired. Guests aboard. The fifth line is in another hand, in red ink, and consists of one word and the date.

## mission30 — epilog (porážka) _(volitelné)_

### `mission30-epiloglose-cs.mp3`

> Hlídka skončila dřív, než měla. Kontrola Brány poslala formulář a prosila, aby ho tentokrát někdo vyplnil čitelně.

### `mission30-epiloglose-en.mp3`

> The watch ended sooner than it should have. Gate Control sent a form and asked if somebody would fill it in legibly this time.

## Obecná porážka (mise bez vlastního epilogu) _(volitelné)_

### `defeat-generic-cs.mp3`

> Mise selhala. Válka se ale neptá, jestli jsi připraven — Admiralita tě posílá znovu. Tentokrát to musí vyjít.

### `defeat-generic-en.mp3`

> Mission failed. But the war does not ask whether you are ready — the Admiralty is sending you back in. This time it has to work.
