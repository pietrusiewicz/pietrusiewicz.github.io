# Build produkcyjny portfolio

Źródła pozostają w obecnych plikach. Bez zmiany klasycznych skryptów i modułów ES.
Wydanie powstaje w odseparowanym katalogu `dist/`, bez map źródłowych, plików
testowych ani zależności developerskich. JavaScript oraz CSS wizytówki minifikuje
esbuild; pozostałe podstrony, grafiki i pliki do pobrania są kopiowane bez zmian.

```sh
npm ci
npm test
npm run build
npm run test:build
python -m http.server 8000 --directory dist
```

Otwórz http://localhost:8000. Wersja produkcyjna ma wspólne wersjonowanie adresów
skryptów i stylów na podstawie zawartości źródeł, aby przeglądarka nie mieszała
wydania z wcześniejszymi plikami. Test przeglądarkowy: `python tests/built-smoke.py`
(po zainstalowaniu Playwright i Chromium).

Workflow GitHub Actions buduje, testuje i archiwizuje `dist/`. **Nie publikuje** go
automatycznie i nie zmienia konfiguracji GitHub Pages. Publikacja po osobnej
akceptacji powinna korzystać z artefaktu `dist/`, nie z całego repozytorium.

Minifikacja utrudnia odczyt kodu z przeglądarki, ale nie jest ochroną poufności.
Publiczne źródła nadal można odczytać z GitHuba. Jeśli potrzebna jest poufność
czytelnych źródeł, trzymaj je w prywatnym repozytorium, a w publicznym wydaniu
publikuj wyłącznie `dist/`. Historii wcześniej opublikowanych plików nie da się
odwołać na cudzych kopiach.
