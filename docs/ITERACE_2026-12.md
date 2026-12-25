# Deset průchodů hrou (25. 12. 2026)

Po každém průchodu jedna změna. Čísla jsou z automaticky odehraných bitev, ne od lidí.

1. **Bojové plány.** Místo zdi tlačítek pět plánů pro celou flotilu: přímý útok, kleště, odstup, obrana, ústup (`src/ui/plany.ts`). Plán se skládá z běžných rozkazů; vlastní rozkaz k pohybu ho ukončí.
2. **Telefon.** Kleště nakloní kameru, aby byla vidět výška.
3. **Co kdyby.** Po volné a denní bitvě se na pozadí přehraje tatáž bitva s ostatními plány (`src/ui/coKdyby.ts`) a jde ji zopakovat.
4. **Výcvik** k plánům se spustí sám při první nabídce.
5. **Velitel nepřítele** ve volné bitvě: útočný, opatrný, lstivý nebo náhodný. Přímý útok čeká s plošinami na dostřel 6,5 M km. Sestava se pamatuje.
6. **Denní bitva.** Z 24 náhodných dnů jich 10 nevyhrál žádný plán a 4 vyhrály všechny. Bitvy se teď vybírají (`src/data/denniVyber.ts`, skript `scripts/denni-vyber.mts`), aby je vyhrál jeden nebo dva plány ze čtyř a nejlepší plán se střídal. Tabulka je na 90 dnů, do 25. 3. 2027; po jejím konci platí původní náhodné složení. V tabulce je nejlepší plán odstup 38×, útok 32×, kleště 19×, obrana 1×. Po větší změně pravidel boje tabulku přegenerovat.
7. **Výprava.** Po výhře si flotila odveze jednu věc ze tří. Obrana Kolébky je těžší (dřív ji automat nikdy neprohrál).
8. **Pomezí.** Tři koncese na začátek (osadníci, námořníci, inženýři), soupeři dostanou zásoby navíc.
9. **Tahová bitva.** Jednou za bitvu jde vrátit kolo; proti tvrdému soupeři ne.
10. **Telefon na šířku.** Hlavní tlačítka dlouhých oken jsou vidět bez posouvání.

## Co z měření zbylo otevřené

- Odstup je nejčastěji nejlepší plán, obrana skoro nikdy.
- Povaha „plýtvá raketami“ se na 6 M km hraje stejně jako žádná, proto se ve volné bitvě nenabízí.
- Obtížnost pro živé hráče a plynulost na skutečném telefonu nikdo neměřil.
