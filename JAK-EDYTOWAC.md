# Jak edytować LEBERCUT

## Mapa kodu

| Co zmienić | Plik |
|---|---|
| Układ formularza i treść | index.html |
| Materiały, nominalne wymiary, rzaz w obliczeniach, algorytmy | assets/engine.js |
| Stan projektu, formatki, numer zamówienia, zapis i druk | assets/app.js |
| Próbki dekorów i grubości OSB | assets/material-scene.js i .css |
| Parametry techniczne i ergonomia | assets/workflow-ux.js i .css |
| Widoki i style przeniesione z HTML | assets/modules/ |
| Testy obliczeń | engine.test.mjs |

## Zasady edycji

- Kod, który liczy, nie powinien zależeć od wyglądu strony.
- Wymiary wewnętrzne są w milimetrach. Nie zmieniaj brzegowania, rzazu ani kierunku słojów przy modyfikacji UI.
- Zachowaj identyfikatory elementów HTML używane przez app.js.
- Reguły wydruku zostaw oddzielnie od ekranowych.
- Zmiana kluczy lokalnego zapisu wymaga migracji danych.
- Przed zmianą algorytmu dodaj przypadek testowy. Uruchom npm test oraz npm run build.
- W plikach engine.js i app.js komentarze nad głównymi funkcjami wyjaśniają ich zadania. Nazwy funkcji pozostają po angielsku, by nie łamać zależności.

Refaktoryzacja nie zmienia matematyki ani strategii optymalizacji. W kolejnych etapach można rozdzielić app.js na stan, walidację, rysowanie, druk i magazyn po testach zachowania.
