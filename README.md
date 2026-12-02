# LEBERCUT

Statyczna aplikacja do optymalizacji rozkroju płyt. Desktop PRO i mobilne LITE (równe kawałki); pełna wersja na telefonie: ?mode=pro. Opcjonalny motyw LIQUID: ?liquid=1.

## Kod

- index.html — interfejs i konfiguracja.
- assets/app.js — obsługa zamówień, formatek, ustawień i wydruków.
- assets/engine.js — heurystyczna optymalizacja gilotynowa, wymiary, rzaz i okleiny.
- assets/material-scene.* — aktualny wybór dekoru i grubości OSB.
- assets/workflow-ux.* — etapy i mobilny układ formatek.
- assets/cinema-intro.* — aktywne intro poza trybem LIQUID.
- engine.test.mjs — testy silnika.

npm test uruchamia testy silnika; npm run build przygotowuje dist. Publikacja na GitHub Pages przez .github/workflows/deploy.yml.

Nie usuwać zasobów potrzebnych w druku ani zależności wspólnych z NØBODY.LAB. Algorytm jest heurystyczny; nie gwarantuje globalnego optimum. Sprawdzać wykonalność rozkroju na stanowisku.

Kopia stanu przed sprzątaniem: branch backup/pre-cleanup-2026-12-03. Starsze generacje motywów są dostępne w historii Git.
