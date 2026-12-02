# Stundenliste einrichten

Einmalig etwa 20 Minuten. Danach läuft die App ohne laufende Kosten.

## 1. Supabase-Konto und Projekt

1. Auf **supabase.com** ein kostenloses Konto anlegen („Start your project“). Am besten mit einer Firmen-E-Mail, auf die mehr als eine Person Zugriff hat (z. B. `buero@…`), und mit einem sicheren Passwort. Unter *Account → Security* die Zwei-Faktor-Anmeldung einschalten.
2. **New project** anlegen:
   - Name: `stundenliste`
   - Database Password: auf **Generate a password** klicken und das Passwort sicher aufheben (wird im Alltag nicht gebraucht).
   - Region: **Central EU (Frankfurt)**. Damit bleiben die Daten in der EU.
   - Plan: **Free**
3. Ein, zwei Minuten warten, bis das Projekt bereit ist.

## 2. Datenbank anlegen

1. Links **SQL Editor** öffnen → **New query**.
2. Den ganzen Inhalt der Datei `supabase/schema.sql` hineinkopieren und auf **Run** klicken.
3. Es muss „Success. No rows returned“ erscheinen.

## 3. Anmeldung für Chefs einstellen

1. **Authentication → Sign In / Providers → Email**: eingeschaltet lassen, „Confirm email“ eingeschaltet lassen.
2. **Authentication → URL Configuration**: Bei *Site URL* die Adresse der App eintragen (bekommst du in Schritt 5) und speichern. Dorthin führen die Links in den Bestätigungs- und Passwort-E-Mails.

## 4. Zwei Angaben für die App

Unter **Project Settings → API Keys** (bei manchen Projekten **Project Settings → API**):

- **Project URL**, z. B. `https://abcdefgh.supabase.co`
- **anon public** Schlüssel (unter „Legacy API Keys“). Falls es den nicht gibt, den **Publishable key** (`sb_publishable_…`).

Diese zwei Werte kommen in die Datei `config.js`. Sie dürfen öffentlich sein, die Daten sind trotzdem geschützt.
**Nie** den `service_role`- oder `secret`-Schlüssel weitergeben oder eintragen.

## 5. App ins Internet stellen

Die App besteht nur aus Dateien (`index.html`, `app.js`, `style.css`, `config.js`, `sw.js`, `manifest.webmanifest`, `icons/`, `vendor/`). Jeder Hosting-Dienst für einfache Webseiten geht, z. B. kostenlos GitHub Pages oder Netlify. Die Adresse muss mit `https://` beginnen.

## 6. Erster Start

1. App öffnen → **Anmeldung für Chefs → Konto anlegen**. Das erste Chef-Konto ist sofort aktiv. E-Mail bestätigen, dann anmelden.
2. Reiter **Mitarbeiter**: alle Mitarbeiter anlegen. Die App erzeugt Benutzername und PIN. Bitte notieren und übergeben, die PIN ist danach nicht mehr sichtbar.
3. Weitere Chefs legen sich selbst ein Konto an. Du gibst sie danach unter **Zu erledigen** oder **Einstellungen → Chefs** frei.

## 7. Handy und Tablet

- **Handy der Mitarbeiter**: Adresse öffnen, mit Benutzername und PIN anmelden. Über „Zum Home-Bildschirm“ (iPhone: Teilen-Symbol, Android: Menü ⋮) wird daraus ein App-Symbol. Die Anmeldung bleibt gespeichert.
- **Betriebs-Tablet**: Adresse öffnen → als Chef anmelden → **Einstellungen → Dieses Gerät als Betriebs-Tablet einrichten** → abmelden. Danach zeigt das Tablet alle Namen als Kacheln. Mitarbeiter werden dort nach 90 Sekunden ohne Eingabe automatisch abgemeldet, ein Chef nach 5 Minuten.

## Regeln im Alltag

- Ein Tag kann bis zum **Folgetag 10:00 Uhr** eingetragen und geändert werden. Ein Dienst von 16:00 bis 02:00 zählt zum Tag, an dem er beginnt.
- Danach ist der Tag gesperrt. Der Mitarbeiter tippt den Tag an und schickt einen **Nachtrag** mit Begründung. Der Chef gibt ihn unter **Zu erledigen** frei oder lehnt ihn ab.
- Unter **Zu erledigen** stehen außerdem Dienste ohne Ende (Beginn eingetragen, Ende fehlt, Tag schon gesperrt), gesperrte Konten (5 falsche PINs) und neue Chef-Konten.
- Chefs können in der Tagesliste jedes Mitarbeiters jeden Tag ändern. Jede Änderung steht im Änderungsverlauf.
- Feiertage (Österreich) sind gelb hinterlegt.

## Sicherung

Im Chef-Bereich unter **Einstellungen → Sicherung herunterladen**, mindestens einmal im Monat. Die Datei an zwei Orten aufheben. Ist die letzte Sicherung älter als einen Monat, erinnert die App daran.

## Gut zu wissen

- Gratis-Projekte bei Supabase werden nach einer Woche ohne jeden Zugriff pausiert. Im normalen Betrieb passiert das nicht. Nach einem langen Betriebsurlaub im Supabase-Dashboard auf „Restore“ klicken.
- PIN vergessen: Der Chef vergibt unter **Mitarbeiter → Neue PIN** eine neue.
- Mitarbeiter ausgeschieden: **Deaktivieren**, nicht löschen. Die Stunden müssen aufbewahrt werden.
