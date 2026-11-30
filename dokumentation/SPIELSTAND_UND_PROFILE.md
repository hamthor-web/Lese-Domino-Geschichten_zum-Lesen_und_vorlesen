# Spielstand und Spielerprofile

## Verbindliche Bedienung

| Aktion | Ergebnis |
| --- | --- |
| Spiel fortsetzen | Öffnet die zuletzt verlassene Seite des Hauptdurchgangs. Gelöste Aufgaben und gespeicherte Teilschritte bleiben erhalten. |
| Spiel noch einmal starten | Beginnt einen neuen Hauptdurchgang auf der ersten Seite. Aufgaben beginnen von vorn. Bereits vollständig abgeschlossene Abschnitte bleiben im Wiederholungsmenü verfügbar. |
| Anderen Abschnitt noch einmal erleben | Öffnet einen freigeschalteten Abschnitt auf dessen erster Seite. Abbruch und Abschluss lassen den Hauptdurchgang unverändert. „Wiederholung beenden“ führt zurück zum Hauptdurchgang. |
| Spiel zurücksetzen | Löscht nach Bestätigung Durchgang, Wiederholungsstände und Freischaltungen des gewählten Profils für diese Geschichte. |
| Zurück | Öffnet die vorherige Spielseite. Auf der ersten Seite eines Eichenabschnitts führt die Schaltfläche zum Buchausblick des vorherigen besuchten Abschnitts. |
| Profil wählen | Die Spielauswahl bietet das Anlegen, Auswählen und bestätigte Löschen lokaler Profile. Beim Profilwechsel bleiben die übrigen Profile und ihre Spielstände verfügbar. |

## Regeln für Änderungen am Code

- Alle produktiven Einstiegspfade verwenden `shared/spielerprofile.js`. Die Sitzung merkt sich das ausgewählte Profil. Der Browser speichert pro Profil und Geschichte einen eigenen Datensatz dauerhaft.
- Hauptdurchgang und Wiederholung nutzen getrennte Checkpoints. Eine Wiederholung erhält ihre eigene URL-Kennung. Neuladen derselben Wiederholung liest ihren Checkpoint. Eine erneute Wahl im Menü startet auf Seite eins.
- Freischaltungen sind vom Checkpoint des Durchgangs unabhängig. Nur der Hauptdurchgang vergibt neue Freischaltungen. Ein Neustart behält sie. Ein vollständiger Reset entfernt sie. Eine neue Durchgangskennung verhindert Schreibzugriffe aus vorherigen, noch geöffneten Spielseiten.
- Speichere fachliche Änderungen unmittelbar, etwa wenn ein Buchstabe abgelegt wird, bevor eine Fluganimation abläuft. Die Animation liest den Zustand der Aufgabe und entscheidet nicht darüber, ob der Spielstand gespeichert wird.
- Bewahre die für Rücksprünge benötigten Lösungen. Ein abschnittsübergreifender Wechsel auf eine erste oder letzte Seite ändert nur die Position innerhalb des Abschnitts.
- Ältere anonyme Browserdaten bleiben gespeichert. Sie sind in neuen Profilen nicht verfügbar. Ob ein anonymer Altstand aus einem früheren Spiel oder einem Entwicklungsdurchlauf stammt, lässt sich an seinen Schlüsseln nicht erkennen.

## Befunde zum Ausgangsstand

Geprüfter Startpunkt auf `main` war `bc85cd80bc34835ab59ea66bd5d2e4a9da0f2002`. Das archivierte Referenz-Repository `Lesen-entdecken-erzaehlen` enthielt auf `41ab951` keine Profilverwaltung. Seine README verweist auf `Spielesammlung-fuer-Lesefreude-`. Aus dessen `home.html` auf `7c1c137` stammen der Ablauf „Wer spielt heute?“, benannte lokale Profile und die bestätigte Profil-Löschung.

- Eichen-Neustart und Reset nutzten dieselbe Löschfunktion. Beim Start einer Abschnittswiederholung wurde nur das initiale Lesen des Checkpoints unterdrückt. Die Wiederholung schrieb daraufhin in den Checkpoint des Hauptdurchgangs und änderte auch die zuletzt besuchte Seite.
- In „Veränderung“ setzte „Noch eine Lesetreppe lösen“ bei fünf gelösten Treppen die zweite Treppe neu auf. Die optionale Auswahl behält jetzt auch die Lösungen bereits fertiger Treppen.
- Die Eiche speicherte bisher für alle Spieler desselben Browsers in einem gemeinsamen Satz von Schlüsseln. Die Vermischung von Hauptlauf und Wiederholung erklärt, wie eine Aufgabe im Hauptlauf trotz fehlender Bearbeitung in diesem Lauf gelöst erscheinen konnte. Die Herkunft der konkreten auf dem Handy beobachteten Lösungen ist offen.
- Das Schneefinale war als 11 Sekunden langes H.264-Video ohne Tonspur vorhanden. Sein Start nach dem Seitenwechsel konnte an der Autoplay-Entscheidung des Browsers hängen. Die gemeinsame Filmsteuerung unterdrückte in diesem Fall die Meldung. Das Finale ist jetzt als stummes Inline-Video markiert. Ist Wiedergabe blockiert, bleibt der Abspielknopf erreichbar und zeigt seinen Hinweis. Der historische Handyfehler ließ sich keiner einzelnen Ursache sicher zuordnen.
- Silvana speicherte ursprünglich vor allem besuchte Seiten und Kurzdaten der Einführung. Die Szenen speichern nun ihre Aufgabenstände unter dem Profil und trennen wiederholte Szenen und Aufgaben vom Hauptdurchgang.

## Prüfungen

- `node shared/progress.test.cjs` prüft Profile, Geschichten, getrennte Checkpoints, alte Daten, Neustart und Reset.
- `node shared/spielstand-browser.test.cjs` prüft die mobile Bedienung in Chromium. Die Lesetreppe wird über ihre Schaltflächen gelöst. Der Test schließt den Tab nach der ersten Platzierung und wählt das Profil im neuen Tab erneut. Der Lauf geht über das Blattspiel und „Abschied“ bis zur vollständigen Wiedergabe des Films. Frühere Freischaltungen für die Wiederholungsprobe sind Testdaten.
- `node shared/parchment-actions.test.cjs` sowie die vorhandenen Szenentests ergänzen die Prüfung zu Navigation, Bedienung und Medien.
- Lokal bestanden die Logiktests, die vorhandenen Browserprüfungen für die Einführung und Szenen 3–7 und 13–14 sowie die übergreifende Pergament- und Eichenprüfung. Die Tests liefen in Chromium mit Maus- und Touch-Interaktion und mehreren Ansichtsgrößen.
- Die Android-App wurde nicht veröffentlicht.
