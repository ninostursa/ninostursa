# Stundenliste

Web-App zur Arbeitszeiterfassung. Ersetzt die Papierlisten: Mitarbeiter tragen am Handy oder am Betriebs-Tablet „von“, „bis“ und „Pause“ ein. Tages- und Monatssummen werden automatisch gerechnet. Chefs sehen alles zentral.

- Ein Tag ist bis zum Folgetag 10:00 Uhr (Wiener Zeit) offen, danach gesperrt. Für gesperrte Tage gibt es Nachtrag-Anträge, die ein Chef freigibt.
- Chef-Dashboard: offene Nachträge, Dienste ohne Ende, gesperrte Konten, Monatsübersicht aller Mitarbeiter, CSV-Export für Excel, Drucken, Mitarbeiterverwaltung, Sicherung.
- Schichten über Mitternacht, Krankenstand, Urlaub, frei. Österreichische Feiertage hervorgehoben.
- Monatsabrechnung: gearbeitete Feiertage, Krankenstand und Urlaub mit Gutschrift laut Arbeitszyklus (höchstens so viele Tage pro Woche wie im Zyklus).
- Urlaubskonto nach österreichischer Regel und Guttage (Zeitausgleich); Mitarbeiter können nur nehmen, was übrig ist.
- Arbeitszyklus pro Mitarbeiter, auch als Wechselsystem nach Monaten (z. B. Winter 4 Tage, Sommer 5 Tage).
- Soll-Ist-Vergleich pro Monat und Überstunden-Konto mit Buchungen durch die Chefs.
- Dienstplan für Chefs im Look des Papierplans (X, FREI, U, GT, KS, Beginn und Notiz), aufteilbar nach Abteilungen; geplante freie Tage, Urlaub und Krankenstand landen automatisch in der Stundenliste, bei Diensten ist der Beginn vorausgefüllt.
- Urlaubsanträge mit Freigabe durch die Chefs und Urlaubskalender.
- „Heute“-Übersicht, Krankmeldung als Foto, Monatsbestätigung durch die Mitarbeiter.
- Excel-Export für die Lohnverrechnung (Sonntags-, Feiertags- und Nachtstunden).
- Sicherungs-Erinnerung für Superadmins.
- Jede Änderung wird protokolliert.
- Push-Benachrichtigungen: Erinnerung an fehlende Einträge, Nachtrag an Chefs, Entscheidung an Mitarbeiter (Supabase Edge Function `supabase/functions/push`, pg_cron).

Einrichtung: siehe [ANLEITUNG.md](ANLEITUNG.md).

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html`, `style.css`, `app.js` | Die App (ohne Build-Schritt, reines JavaScript) |
| `config.js` | Supabase-Adresse und öffentlicher Schlüssel |
| `supabase/schema.sql` | Datenbank: Tabellen, Sperrregel, Funktionen und Rechte |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installierbar als App auf dem Startbildschirm |
| `vendor/supabase.js` | supabase-js 2.45.4 (MIT), lokal mitgeliefert |

Mitarbeiter greifen nie direkt auf Tabellen zu, sondern nur über die Funktionen `emp_*` mit einem Sitzungs-Token (Anmeldung mit Benutzername und Sozialversicherungsnummer als PIN, nur als bcrypt-Hash gespeichert; 15 Minuten Sperre nach 5 Fehlversuchen, dauerhafte Sperre bis zur Freigabe durch einen Chef nach 10). Chefs melden sich über Supabase Auth an. Alle Prüfungen, auch die 10-Uhr-Sperre, passieren in der Datenbank.
