# Spurwerk für Android

In Android Studio diesen Ordner öffnen. Die App verwendet Kotlin und Android WebView und packt die Dateien aus dem benachbarten Ordner `Server/wwwroot` in die APK. Es wird kein laufender Server benötigt. Die App hat keine Internetberechtigung.

## Auf dem Handy starten

1. Auf dem eigenen Android-Gerät die Entwickleroptionen aktivieren und USB-Debugging einschalten.
2. Per Datenkabel verbinden. Die Abfrage auf dem entsperrten Gerät für diesen Rechner prüfen und bestätigen.
3. In Android Studio nach der Gradle-Synchronisierung das Gerät und das Modul **app** wählen und auf **Run** klicken.
4. Den Kamerazugriff erlauben. Die Galerie verwendet die Bildauswahl des Systems.

Für den Terminal-Build werden JDK 17 oder neuer, Android SDK 36 und die Build-Tools 36.0.0 benötigt. Auf diesem Gentoo-Rechner:

```bash
export JAVA_HOME=/opt/openjdk-bin-17
export ANDROID_HOME="$HOME/Android/Sdk"
./gradlew :app:assembleDebug
"$ANDROID_HOME/platform-tools/adb" devices
```

Die Testdatei liegt unter `app/build/outputs/apk/debug/app-debug.apk`. Für Google Play müssen ein eigener Signierschlüssel und ein Release-Bundle erstellt werden. Die MAUI- und die Kotlin-Version nutzen dieselbe Paket-ID. Bei unterschiedlicher Signatur ist ein direktes Update zwischen beiden Varianten nicht möglich.

## Fahrzeugerkennung ab Version 1.2

Die Android-App nutzt zusätzlich zum allgemeinen MobileNet-Modell einen lokalen EfficientNet-B4-Klassifikator über ONNX Runtime. Das Modell deckt 8.949 Klassen bis Modelljahr 2020 ab. Die US-geprägte Auswahl lässt viele europäische Fahrzeuge aus. Auch bei hohen Scores können jüngere Modelle einer ähnlichen älteren Klasse zugeordnet werden. Die App schätzt das Modelljahr. Produktionsdatum, Erstzulassung und Zulassungsstatus des fotografierten Autos sind daraus nicht ableitbar.

Das Bild bleibt auf dem Gerät. Die App übergibt den auf 380 × 380 Pixel skalierten Ausschnitt an Kotlin. Sie fasst die 100 höchstbewerteten Klassen nach Modell zusammen. Schwache oder nahezu gleichwertige Ergebnisse werden als unsicher gekennzeichnet. Die Schwellenwerte sind heuristisch. Die Preisspanne umfasst das 25. bis 75. Perzentil deutscher Angebotspreise für vergleichbare Modellbezeichnungen und Erstzulassungsjahre. Die App versucht zuerst 2025, danach 2023, jeweils bei mindestens sechs Angeboten und bis zu zwei Jahren Abstand. Die Schätzung ist kein aktueller Verkaufspreis. Bei einer manuellen Modellkorrektur werden Preis und Modelljahr verworfen.

Herkunft und Lizenzen stehen in app/src/main/assets/NOTICE.txt. Die Aufbereitungsskripte liegen unter ../tools/vehicles. Für eine erneute Aufbereitung in einem separaten Arbeitsordner mit Python, NumPy und ONNX die Dateien vehicle_classifier.onnx und vehicle_classifier.pth des angegebenen Modells sowie die Kaggle-Archive clkmuhammed.zip und wspirat.zip bereitstellen. convert.py, prices.py und catalog.py in dieser Reihenfolge ausführen. cars.onnx und catalog.json nach app/src/main/assets kopieren. Die Rohdaten gehören nicht in die App.

Die Tests im Projektstamm laufen mit node tests/vehicles.cjs und node tests/camera.cjs. Der optionale Debug-Start mit --ez checkModel true verarbeitet einen leeren Ausschnitt und prüft zusätzlich einen festen Vergleichspreis. Nur der Teststatus wird unter WainkModel protokolliert.
