# Deset průchodů hrou (25. 12. 2026)

Po každém průchodu jedna změna. Čísla jsou z automaticky odehraných bitev, ne od lidí.

1. **Bojové plány.** Místo zdi tlačítek pět plánů pro celou flotilu: přímý útok, kleště, odstup, obrana, ústup (`src/ui/plany.ts`). Plán se skládá z běžných rozkazů; vlastní rozkaz k pohybu ho ukončí.
2. **Telefon.** Kleště nakloní kameru, aby byla vidět výška.
3. **Co kdyby.** Po volné a denní bitvě se na pozadí přehraje tatáž bitva s ostatními plány (`src/ui/coKdyby.ts`) a jde ji zopakovat.
4. **Výcvik** k plánům se spustí sám při první nabídce.
5. **Velitel nepřítele** ve volné bitvě: útočný, opatrný, lstivý nebo náhodný. Přímý útok čeká s plošinami na dostřel 6,5 M km. Sestava se pamatuje.
6. **Denní bitva.** Z 24 náhodných dnů jich 10 nevyhrál žádný plán a 4 vyhrály všechny. Bitvy se teď vybírají (`src/data/denniVyber.ts`, skript `scripts/denni-vyber.mts`), aby je vyhrál jeden nebo dva plány ze čtyř a nejlepší plán se střídal. Tabulka je na 90 dnů, do 25. 3. 2027; po jejím konci platí původní náhodné složení. V tabulce je nejlepší plán odstup 39×, útok 23×, obrana 22×, kleště 6×. Po větší změně pravidel boje tabulku přegenerovat.
7. **Výprava.** Po výhře si flotila odveze jednu věc ze tří. Obrana Kolébky je těžší (dřív ji automat nikdy neprohrál).
8. **Pomezí.** Tři koncese na začátek (osadníci, námořníci, inženýři), soupeři dostanou zásoby navíc.
9. **Tahová bitva.** Jednou za bitvu jde vrátit kolo; proti tvrdému soupeři ne.
10. **Telefon na šířku.** Hlavní tlačítka dlouhých oken jsou vidět bez posouvání.

## Navazující změny

- **Obrana** je skutečný plán: loď s rozkazem `setStraz` se 12 s před dopadem salvy o pěti a víc raketách sama odvalí za klín a pak střílí dál (`src/sim/straz.ts`). Výhry ve zkušebních bitvách stouply z 0–25 % na 20–70 % podle složení. S prahem tří raket vyhrávala 75–100 %, proto je práh pět.
- **3D pohled** se v bitvách s výškou otevře sám, se záběrem na obě flotily. Volba hráče (šikmo, shora) se pamatuje.
- **Rychlá tahová bitva**: hráč vidí nepřítele a bojiště a vybírá ze tří flotil (`src/bitva/nahodna.ts`). Po boji se ukáže, jak by dopadli kapitáni bez něj.
- Zkoušeno a zahozeno: opatrný nepřítel, který se také kryje klínem. Bitvy ztížil proti všem plánům a žádný tím nevynikl.

## Co z měření zbylo otevřené

- Odstup zůstává nejčastěji nejlepší plán, kleště jsou v denních bitvách nejlepší jen zřídka.
- Povaha „plýtvá raketami“ se na 6 M km hraje stejně jako žádná, proto se ve volné bitvě nenabízí.
- Obtížnost pro živé hráče a plynulost na skutečném telefonu nikdo neměřil.
