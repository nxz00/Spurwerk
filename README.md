# WAINK · Spurwerk

![WAINK](publishing/icon-512.png)

WAINK ist ein unabhängiger Offline-Fahrzeugscanner für Android. Die Kamera oder ein einzelnes Galeriebild liefert den Bildausschnitt. Die App schätzt Marke, Modell und Modelljahr direkt auf dem Gerät. Sie hat keine Internetberechtigung.

## Was die Angaben bedeuten

- Die Android-Erkennung unterscheidet 8.949 Fahrzeugklassen bis Modelljahr 2020. Das Modell hat einen US-Schwerpunkt. Auch ein eindeutiger Vorschlag kann falsch sein.
- Der Oldtimer-Katalog enthält 847 Einträge für 1970 bis 1982, davon 58 für 1970. Varianten und Schreibweisen können sich überschneiden. Der manuelle Abgleich ergänzt den Bildvergleich. Das tatsächliche Baujahr und die Zulassung lassen sich aus einem Außenfoto nicht bestätigen.
- Deutsche Preisvergleiche beruhen auf Inseraten von 2025 oder 2023. Nur bei mindestens sechs vergleichbaren Angeboten erscheint die mittlere Hälfte der Angebotspreise. Die App kennt weder Kilometerstand noch Zustand.
- Die Garage speichert Fahrzeugdaten und gegebenenfalls Bildmerkmale lokal. Einträge lassen sich einzeln löschen.

## Android-Build

Benötigt werden Python 3.12 oder neuer, curl, Node.js, JDK 17 und Android SDK 36 mit Build-Tools 36.0.0. Das Setup lädt einmalig die externen Modelle und TensorFlow.js und prüft die Quelldateien vor der Verarbeitung. Die Rohdaten der Inserate werden für den Build nicht benötigt.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install numpy onnx
.venv/bin/python tools/prepare.py
node tests/camera.cjs
node tests/vehicles.cjs
node tests/classic.cjs
cd AndroidStudio
bash gradlew :app:assembleDebug
```

Alternativ nach dem Setup den Ordner [AndroidStudio](AndroidStudio) in Android Studio öffnen. Für ein reales Android-Gerät die Kamera freigeben. Die Debug-APK ist für lokale Tests vorgesehen. Es sind keine Signierschlüssel im Repository enthalten.

## Browser-Vorschau

Mit .NET 10 startet `dotnet run --project Server --urls http://127.0.0.1:5182` die lokale Oberfläche. Die Vorschau enthält den Oldtimer-Katalog, die Garage und den allgemeinen Bildvergleich. Die spezialisierte Fahrzeugerkennung läuft in der Kotlin-App.

## Daten und Lizenzen

Quinlan, R. (1993). [Auto MPG](https://doi.org/10.24432/C5859H), UCI Machine Learning Repository, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Ausgewählte Datenfelder wurden gruppiert, Modellbezeichnungen normalisiert und Hubraumangaben in Liter umgerechnet.

Siehe [Modell- und Datenquellen](AndroidStudio/app/src/main/assets/NOTICE.txt) sowie [Apache 2.0](Server/wwwroot/LICENSE.txt) für TensorFlow.js, MobileNet und den Gradle-Wrapper. Die Android-Anwendung ist ein unabhängiges Projekt ohne Verbindung zu einem Spielehersteller.
