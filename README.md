# Wall of Battle

Browserová taktická simulace vesmírných bitev v původním světě:
Hvězdné království Avalon (královna Eleanor III. a Parlament) proti
Doradskému impériu caudilla Ferranteho Salazara, pirátské Pomezí mezi nimi.
Alžbětinská paralela ve vesmíru: kaperské listy, zlaté flotily izotopů,
Velká armáda plující na Avalonskou křižovatku — a Cádiz na konci.
Fyzikální model inspirovaný tvrdou space operou (rozbor viz
docs/GAME_DESIGN.md): impelerové klíny, rakety s laserovými hlavicemi,
vrstvená obrana. Kampaň o 12 misích a 3 vedlejší operace, minimalistická
vektorová grafika.

**Samostatné režimy:** Výprava (putující flotila), Dobývání Pomezí (stavba
a boj o sektor) a Tahové bitvy ve 3D. Pravidla a měření:
[docs/TAHOVE_BITVY.md](docs/TAHOVE_BITVY.md).

**Stav projektu:** hratelná hra — mise `mission00`–`mission11` a vedlejší
`side01`–`side03` (viz `src/data/missions/`).

## Vývoj

```bash
npm ci          # instalace závislostí
npm run dev     # vývojový server
npm test        # testy (Vitest)
npm run build   # kontrola typů (tsc) a produkční build do dist/
```

CI (GitHub Actions, `.github/workflows/ci.yml`) spouští kontrolu typů a testy
u každého pull requestu a po pushi do výchozí větve.

📄 **[Rešerše předlohy a kompletní herní návrh](docs/GAME_DESIGN.md)** —
rozbor fyziky boje v sérii Honor Harrington (rešerše cizího díla, hra sama
běží ve vlastním světě), klíčová čísla pro simulaci, původní návrh 10 misí
se zvraty, technická architektura (TypeScript + Canvas + Web Worker)
a plán vývoje po fázích.
