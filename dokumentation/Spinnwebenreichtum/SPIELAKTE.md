# Spielakte – Das Land der glitzernden Spinnweben (Silvana)
Stand 22.11.2026. Neuer zentraler Einstieg; historische Akten bleiben bestehen.

## Ziel
Lese-Domino-Geschichte mit Selbstlesen, Aufgaben und originalem Hörtext; konkrete Abfolge pro Abschnitt nach bestätigter Bauanleitung.

## Stand
14 geplante Abschnitte. Laut [Szenen-14-Nachtrag vom 19.11.](../../SPIELAKTE_SZENE14_2026-11-19.md) sind alle 14 technisch umgesetzt. Dies ist ein dokumentierter Entwicklungsstand, keine neue vollständige Gerätetest-Freigabe.

## Verbindliche Quellen
- [Bauplan mit allen 14 Szenen](../../BAUPLAN_ENTSCHEIDUNGEN_2026-11-16.md)
- [Bestätigte Originaltext-Quellenentscheidung](../../ARBEITSANWEISUNG_2026-11-16.md)
- [Gestaltung Pastell/Buttons](../../GESTALTUNGSNACHTRAG_2026-11-16_PASTELL.md)
- [Andika und Buttonmaße](../../NACHTRAG_2026-11-16_BUTTONS_UND_LESENSCHRIFT.md)
- [Ältere Zusammenfassung mit historischen Entwicklungsständen](../../Lese-Domino-Zusammenfassung.md)

## Noch zu prüfen
Für eine Freigabe aktuelle GitHub-Version, Szeneübergänge, Hoch-/Querformat, beide Zoomregler und Vorlesen auf echten Geräten kontrollieren. Einzelne historische Nachträge können älteren Stand beschreiben.

[Entscheidungen dieser Geschichte](ENTSCHEIDUNGEN.md)

## Zur gemeinsamen Spielauswahl · 23.11.2026

„Zur Spielauswahl“ steht als kleine Schaltfläche unten rechts auf der Startseite dieser Geschichte und auf allen Spielseiten. Sie führt zur gemeinsamen Startseite mit „Die Eiche“ und „Silvana“. Beim Wechsel bleibt der vorhandene Spielstand gespeichert.

## Startseite und Vorlesefunktion · 23.11.2026

Das Begrüßungspergament und die darunterliegenden Schaltflächen werden vertikal zentriert. „Geschichte vorlesen“ verwendet die vollständige Textfassung aus Szene 14 mit der Browserstimme. Der Text lässt sich auf Wunsch mitlesen. Der Zugang zur gemeinsamen Spielauswahl bleibt unten rechts auch bei geöffnetem Szenenmenü erreichbar.

## Einheitliche Startseite und Speicherstand · 24.11.2026

Die drei Hauptschaltflächen heißen „Spiel beginnen“, „Spiel fortsetzen“ und „Spiel zurücksetzen“. Beginnen startet vorn; abgeschlossene Szenen bleiben im Dropdown erhalten. Fortsetzen verwendet einen persistent gespeicherten Szenenpfad und Bildschirmcheckpoint statt nur den Browserverlauf. Ohne Spielstand ist die Schaltfläche sichtbar, aber deaktiviert. Der zusätzliche Hinweis „Du warst schon hier“ samt Abfrage entfällt. Zurücksetzen löscht nach Bestätigung nur den Silvana-Fortschritt. Der vorhandene Spinnwebenrahmen bleibt erhalten. Im Hochformat stehen Pergament und Bedienelemente untereinander, im Querformat nebeneinander; der Text bleibt in der Pergamentmitte. Ein alter Spielstand kann nur insoweit wiederhergestellt werden, wie Daten tatsächlich gespeichert wurden. Browserprüfung auf den Zielgeräten noch offen.

## Pergamentlayout · 24.11.2026

Auf Heikes Bildschirmfotos wurde der untere Textabstand im Querformat als zu gering und die obere Leerfläche im Hochformat als zu groß bestätigt. Die gemeinsame Startseiten-CSS erhält deshalb einen größeren unteren Sicherheitsabstand, etwas mehr seitlichen Innenabstand sowie im Hochformat ein größeres Würstchen und einen weiter oben beginnenden Seitenaufbau. Buttonmotive und Fortschritte bleiben unverändert. Sichtprüfung auf den Zielgeräten nach Bereitstellung noch offen.

## Installieren und Aktualisieren · 24.11.2026

[Gemeinsame Startseite mit Installations- und Updatestatus](../GEMEINSAME_STARTSEITE_APP_STATUS_2026-11-24.md).

## Verbindliche Anweisung für Browserprüfungen bei Layoutänderungen · 29.11.2026

- In der Silvana-Einführung stehen „Zur Spielauswahl“ und das Info-I in `.game-header-actions` im Namenskopf. Der Container darf im HTML zwischen `.brand` und `#introTitle` stehen. Eine Prüfung mit `nextElementSibling` würde deshalb trotz korrekter Darstellung fehlschlagen.
- Der [Einführungstest](../../vorschau-einfuehrung/tests/browser.cjs) prüft die **sichtbare Anordnung** anhand der Elementpositionen. Das Titelbild steht unter dem Namenskopf und seinen Kopfschaltflächen sowie vor den Einstellungen, der Szenenauswahl und dem Lesebereich. Diese Prüfungen gelten im Hoch- und Querformat und bei beiden Größenreglern.
- Bei Änderungen am gemeinsamen Seitenkopf, an Navigation oder CSS den Einführungstest vor dem Push aus dem Repository-Stamm mit `node vorschau-einfuehrung/tests/browser.cjs` ausführen. Bei einer Fehlermeldung zuerst die tatsächliche Darstellung mit der hinterlegten Anforderung abgleichen und die veraltete Annahme oder den Layoutfehler an der jeweiligen Stelle korrigieren.
