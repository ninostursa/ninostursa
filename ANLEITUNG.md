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
4. Nach einem Update der App einfach die neue `schema.sql` genauso noch einmal ausführen. Vorhandene Daten bleiben erhalten.

## 3. Anmeldung für Chefs einstellen

1. **Authentication → Sign In / Providers → Email**: eingeschaltet lassen, **„Confirm email“ ausschalten**, **Minimum password length** auf **8** setzen, speichern. (Der eingebaute Mailversand im Gratis-Tarif erreicht nur Mitglieder des Supabase-Teams. Die Bestätigung ist nicht nötig, weil jedes Chef-Konto ohnehin vom Superadmin freigeschaltet wird.)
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

1. App öffnen → **Anmeldung für Chefs → Konto anlegen**. Das erste Chef-Konto ist sofort aktiv und **Superadmin**.
2. Reiter **Mitarbeiter**: alle Mitarbeiter anlegen, mit Name, **Sozialversicherungsnummer**, **Arbeitszyklus** (Arbeitstage und Stunden pro Woche, z. B. 5 Tage / 40 h), **Eintrittsdatum**, **Urlaubstage pro Arbeitsjahr** und bei Bedarf **Resturlaub**, **Guttage** und **Plus-Stunden** (Startwert des Überstunden-Kontos). Die App schlägt den Benutzernamen vor. Die SV-Nummer ist die PIN zum Anmelden. Sie wird nur verschlüsselt gespeichert und ist danach nirgends mehr sichtbar. Neue Mitarbeiter legt jeder Chef jederzeit genauso an.
3. Weitere Chefs legen sich selbst ein Konto an. Der Superadmin gibt sie unter **Zu erledigen** oder **Einstellungen → Chefs** frei.

### Rollen

| | Chef | Superadmin |
|---|---|---|
| Mitarbeiter anlegen, bearbeiten (Name, Arbeitszyklus, Urlaub), Zeitausgleich gutschreiben, SV-Nummer korrigieren, Sperre aufheben, deaktivieren | ✓ | ✓ |
| Nachträge freigeben, Stunden korrigieren, Export, Sicherung, Tablets | ✓ | ✓ |
| Chefs freischalten und entfernen | – | ✓ |
| Andere zum Superadmin machen oder es ihnen entziehen | – | ✓ |

Am besten gibt es mindestens zwei Superadmins, damit bei Urlaub oder Krankheit jemand neue Chefs freischalten kann.

## 7. Handy und Tablet

- **Handy der Mitarbeiter**: Adresse öffnen, mit Benutzername und PIN (= Sozialversicherungsnummer) anmelden. Über „Zum Home-Bildschirm“ (iPhone: Teilen-Symbol, Android: Menü ⋮) wird daraus ein App-Symbol. Die Anmeldung bleibt gespeichert. Beim ersten Anmelden im Browser zeigt die App selbst eine bebilderte Anleitung dafür (passend für iPhone oder Android, bei Android auch mit „App installieren“-Knopf). Danach fragt sie, ob Benachrichtigungen eingeschaltet werden sollen. Beides lässt sich mit „Später“ (fragt nach 3 Tagen wieder) oder „Schon erledigt“/„Nicht mehr fragen“ wegklicken. Die Anleitung gibt es jederzeit wieder: auf der Anmeldeseite, im Mitarbeiter-Menü und bei Chefs unter Einstellungen.
- **Betriebs-Tablet**: Adresse öffnen → als Chef anmelden → **Einstellungen → Dieses Gerät als Betriebs-Tablet einrichten** → abmelden. Danach zeigt das Tablet alle Namen als Kacheln. Mitarbeiter werden dort nach 90 Sekunden ohne Eingabe automatisch abgemeldet, ein Chef nach 5 Minuten.

## Hilfe in der App

Neben fast jedem Feld steht ein graues **i**-Symbol. Maus darüber halten oder am Handy antippen zeigt eine kurze Erklärung. Alle Erklärungen zusammen stehen im Chef-Bereich unter **Hilfe**, für Mitarbeiter unter **Menü → Hilfe zu allen Feldern**. Die Texte stehen in `app.js` im Abschnitt „Hilfe“ (`HELP`) und lassen sich dort anpassen.

## Regeln im Alltag

- Ein Tag kann bis zum **Folgetag 10:00 Uhr** eingetragen und geändert werden. Ein Dienst von 16:00 bis 02:00 zählt zum Tag, an dem er beginnt.
- Danach ist der Tag gesperrt. Der Mitarbeiter tippt den Tag an und schickt einen **Nachtrag** mit Begründung. Der Chef gibt ihn unter **Zu erledigen** frei oder lehnt ihn ab. Sind mehrere offen, gibt **Alle freigeben** alle auf einmal frei (vorher einzelne ablehnen, wenn etwas nicht stimmt).
- Unter **Zu erledigen** stehen außerdem Dienste ohne Ende (Beginn eingetragen, Ende fehlt, Tag schon gesperrt), gesperrte Konten und neue Chef-Konten.
- Falsche PIN: nach 5 Fehlversuchen 15 Minuten Sperre, nach 10 bleibt das Konto gesperrt, bis ein Chef die Sperre aufhebt.
- Chefs können in der Tagesliste jedes Mitarbeiters jeden Tag ändern. Jede Änderung steht im Änderungsverlauf.
- Feiertage (Österreich) sind gelb hinterlegt.

## Monatsabrechnung

Unter jeder Stundenliste steht die Monatsabrechnung: gearbeitete Tage und Stunden, davon an Feiertagen gearbeitet (nur Feiertage mit eingetragenem Dienst), Krankenstand, Urlaub und die Gesamtsumme.

- Für Krankenstand und Urlaub werden **Stunden pro Woche ÷ Arbeitstage pro Woche** gutgeschrieben (5 Tage / 40 h = 8 h pro Tag).
- Pro Kalenderwoche (Montag bis Sonntag) zählen höchstens so viele Tage, wie die Person laut Zyklus arbeitet. Tage mit Dienst in dieser Woche zählen dabei mit. Wer bei 5 Tagen zwei Wochen durchgehend krank ist, bekommt also 2 × 5 Tage gerechnet, nicht 14.
- Darüber hinausgehende Tage stehen mit „–“ in der Liste und werden nicht gerechnet.
- Der Zyklus wird unter **Mitarbeiter → Bearbeiten** geändert. Die Änderung gilt für alle Monate, auch vergangene. Darum vor einer Änderung den abgeschlossenen Monat exportieren.
- Im Reiter **Monat** und in der CSV-Datei stehen dieselben Summen für alle Mitarbeiter.

## Wechselsystem (Sommer/Winter)

Wer z. B. von November bis März 4 Tage und sonst 5 Tage arbeitet: unter **Mitarbeiter → Bearbeiten** (oder beim Anlegen) den Grundzyklus eintragen (5 Tage / 40 h), **Wechselsystem** anhaken, die Monate antippen (Nov, Dez, Jän, Feb, Mär) und dafür Tage und Stunden eintragen (z. B. 4 Tage / 32 h).

- Soll, Krankenstand, Urlaub und Zeitausgleich werden in jedem Monat mit dem dort gültigen Zyklus gerechnet.
- Geht eine Woche über einen Monatswechsel, gilt für die Wochen-Obergrenze bei Krankenstand, Urlaub und Zeitausgleich der Zyklus des Montags.

## Soll-Ist-Vergleich und Überstunden

- **Soll** pro Monat: Wochenstunden × Kalendertage ÷ 7 (Gastronomie: Wochenenden zählen mit). Feiertage senken das Soll nicht. Bei 40 h und 31 Tagen: 177,14 h. Auch in Arbeitstagen angezeigt (z. B. 3 Tage pro Woche → 13,3 Tage).
- **Feiertag bezahlt**: Ein Feiertag ohne Dienst (oder mit Frei, Urlaub oder ZA) zählt mit den Tagesstunden laut Zyklus, solange in dieser Woche (Mo–So) noch Tage laut Zyklus fehlen. Weitere Feiertage sind normale freie Tage. Bei 3 Tagen pro Woche und zwei Feiertagen: 2 Tage gearbeitet = 1 Feiertag zählt; 1 Tag gearbeitet = beide zählen; 3 Tage gearbeitet = keiner. Krankenstand, Urlaub und ZA zählen als geleistete Tage. In der Monatsliste steht so ein Tag als **Feiertag** mit seinen Stunden, in der Abrechnung als eigene Zeile. Er zählt ins Ist und ins Überstunden-Konto.
- **Guttag für Feiertagsarbeit**: Für einen Feiertag mit eingetragenem Dienst (ab dem Stichtag) gibt es automatisch einen Tag Zeitausgleich, aber nur, wenn in dieser Woche (Mo–So) trotzdem alle Tage laut Zyklus geleistet wurden. Bei 3 Tagen pro Woche: 3 Tage gearbeitet, einer davon am Feiertag = 1 Guttag; nur 2 Tage gearbeitet = Guttag verbraucht. Krankenstand, Urlaub und Zeitausgleich in der Woche zählen als geleistete Tage.
- **Ist**: gearbeitete Stunden plus gutgeschriebene Stunden für Krankenstand, Urlaub und Zeitausgleich.
- **Differenz** = Ist − Soll. Im laufenden Monat wird bis heute verglichen.
- **Überstunden-Konto**: Summe aller Differenzen seit dem Stichtag plus Buchungen der Chefs. Unter **Mitarbeiter → Urlaub, ZA & Überstunden** bucht ein Chef Stunden dazu oder weg, z. B. „+25 Übertrag aus dem alten System“, „-10 ausbezahlt“ oder „-8 in Zeitausgleich umgewandelt“ (dazu zusätzlich +1 Tag Zeitausgleich buchen).
- Alles steht unter jeder Stundenliste, im Reiter **Monat** und in der CSV-Datei.

## Urlaub und Zeitausgleich

- **Urlaubsanspruch** in Arbeitstagen pro Arbeitsjahr (bei 5 Tagen pro Woche meist 25). Gerechnet nach der österreichischen Regel ab dem Eintrittsdatum: in den ersten 6 Monaten anteilig, danach der volle Anspruch, ab dem zweiten Arbeitsjahr jeweils der volle Anspruch am Jahrestag des Eintritts. Nach 25 Dienstjahren (30 Werktage) den Anspruch unter **Bearbeiten** erhöhen.
- **Wer schon länger da ist:** Beim Anlegen den **Resturlaub heute** eintragen. Die App rechnet dann ab heute weiter. Bleibt das Feld leer, rechnet sie ab dem Eintrittsdatum. Später lässt sich das unter **Bearbeiten** mit *Stichtag* und *Resturlaub am Stichtag* ändern.
- **Zeitausgleich (Guttage):** Unter **Mitarbeiter → Urlaub, ZA & Überstunden** schreibt ein Chef Tage gut (z. B. „+2, Überstunden Lese“) oder zieht welche ab („-1“). Dort lässt sich auch der Urlaub korrigieren. Jede Buchung wird mit Name und Zeit gespeichert.
- Mitarbeiter tragen „Urlaub“ oder „Zeitausgleich“ als Tagesart ein. Ist nicht genug übrig, lässt die App das nicht zu und schickt den Mitarbeiter zum Chef. Chefs dürfen trotzdem eintragen und sehen dann einen Hinweis, dass das Konto im Minus ist.
- Abgezogen werden nur Tage, die laut Wochen-Zyklus zählen. Urlaub oder Zeitausgleich an einem Feiertag zählt nicht.
- Der Stand („Urlaub übrig“, „Zeitausgleich übrig“) steht unter jeder Stundenliste und in der Mitarbeiterliste.

## Push-Benachrichtigungen

Nachrichten aufs Handy, auch wenn die App geschlossen ist:

- **Mitarbeiter**: wenn der Chef über ihren Nachtrag entschieden hat (mit Begründung), und am Morgen (Standard 8:00 Uhr) eine Erinnerung für den Vortag, wenn dort ein Dienst ohne Ende steht oder gar nichts eingetragen ist, obwohl die Woche laut Arbeitszyklus noch nicht voll ist. Bis 10:00 Uhr können sie es dann noch selbst eintragen.
- **Chefs**: bei jedem neuen Nachtrag. **Superadmins** zusätzlich, wenn ein neues Chef-Konto auf Freigabe wartet.

Kosten: keine (im Gratis-Tarif von Supabase enthalten).

### Einmal einrichten (am Computer)

1. **schema.sql** wie gewohnt im SQL Editor komplett ausführen. Das schaltet die Erweiterungen `pg_cron` und `pg_net` ein und legt einen Auftrag an, der jede Minute prüft, ob etwas zu senden ist.
2. Im Supabase-Dashboard links **Edge Functions** → **Deploy a new function** → **Via Editor**.
3. Als Namen genau **`push`** eintragen. Den Beispiel-Code komplett löschen und den Inhalt der Datei `supabase/functions/push/index.ts` aus diesem Projekt einfügen. **Deploy** klicken.
4. Bei der Funktion `push` die Einstellungen öffnen (**Details** bzw. **Settings**) und **„Verify JWT“ / „Enforce JWT verification“ ausschalten**, dann speichern. Die Datenbank ruft die Funktion ohne Anmeldung auf. Mehr als bereits wartende Nachrichten verschicken kann man über sie nicht.
5. 1–2 Minuten warten. Dann in der App **Chef → Einstellungen → Benachrichtigungen**: Der gelbe Hinweis „noch nicht fertig eingerichtet“ ist weg. **Benachrichtigungen einschalten** → **Test senden**.

Geheime Schlüssel braucht es dafür keine: Die Funktion erzeugt die nötigen Schlüssel beim ersten Lauf selbst und legt sie in der Datenbank ab.

### Einschalten am Handy

Jede Person schaltet es auf ihrem eigenen Gerät ein: Mitarbeiter unter **Menü → Benachrichtigungen einschalten**, Chefs unter **Einstellungen**. Das Handy fragt dann, ob die Stundenliste Mitteilungen senden darf, hier **Erlauben** tippen.

- **iPhone**: geht nur, wenn die App auf dem **Home-Bildschirm** liegt (siehe oben, „Handy und Tablet“) und von dort geöffnet wird, ab iOS 16.4.
- **Android**: in Chrome direkt, auf dem Home-Bildschirm genauso.
- Auf dem **Betriebs-Tablet** gibt es keine persönlichen Benachrichtigungen.
- Wer sich abmeldet, bekommt auf diesem Gerät keine Nachrichten mehr. Meldet sich danach jemand an, gehen sie an diese Person.

### Wenn nichts ankommt

- Chef → Einstellungen → Benachrichtigungen: Steht dort „noch nicht fertig eingerichtet“, Schritt 2–4 prüfen.
- Supabase → **Edge Functions → push → Logs**: Fehler der Funktion.
- Supabase → **Integrations → Cron** (bzw. **Database → Cron Jobs**): Der Auftrag `stundenliste-push` muss dort stehen und jede Minute laufen.
- Am Handy: In den Einstellungen bei „Stundenliste“ müssen Mitteilungen erlaubt sein. Fokus/Nicht stören unterdrückt sie.

## Dienstplan

Im Chef-Bereich unter **Dienstplan → Wochenplan**, aufgebaut wie der Papierplan: eine Zeile pro Mitarbeiter in eigener Farbe, Montag bis Sonntag, rechts die Spalte **GT** (übrige Guttage).

- Zelle antippen und wählen: **X** (Dienst, optional mit Beginn und Notiz wie „SP“ oder „Buffet“), **FREI**, **U** (Urlaub), **GT** (Guttag/Zeitausgleich), **KR** (Krankenstand) oder leer. Mit **Speichern, nächster Tag ›** geht es gleich zum nächsten Tag.
- **FREI, U, GT und KR** stehen sofort in der Stundenliste der Person. Die Person muss nichts tun.
- Bei **X** ist der Beginn beim Eintragen schon ausgefüllt, die Person wählt nur noch das Ende.
- **Beginnzeiten** (unter dem Plan, pro Abteilung): je Wochentag und für Feiertage, z. B. Buffet Mo–Sa 14:00, So 12:00; Service Mo–Fr 15:30. Beim Setzen einer Zelle auf X ist diese Zeit schon eingetragen und lässt sich ändern. Wo der Beginn wechselt (Wochenende, Feiertage), das Feld leer lassen, dann wählt man ihn jedes Mal selbst.
- Was die Person tatsächlich eingetragen hat, steht klein unter jeder Zelle. Fehlt für einen vergangenen Dienst der Eintrag, steht dort „fehlt“. Echte Einträge überschreibt der Plan nie.
- **Vorwoche übernehmen** kopiert X und FREI der Vorwoche in leere Zellen.
- **Mitarbeiter benachrichtigen** schickt allen, deren Plan sich geändert hat, eine Push-Nachricht mit ihren nächsten Diensten.
- **Mitarbeiter & Farben**: wer im Plan steht, Reihenfolge und Farbe.
- **Zeitraum auf einmal** (z. B. zwei Wochen Urlaub oder eine Woche Krankenstand): Zelle des ersten Tages antippen, FREI, U, GT oder KR wählen, darunter bei **bis einschließlich** den letzten Tag wählen oder „1 Woche“, „2 Wochen“, „3 Wochen“ antippen. Bei U, GT und KR trägt die App pro Woche nur so viele Tage ein, wie die Person laut Arbeitszyklus arbeitet; die übrigen Tage werden FREI (z. B. 5-Tage-Zyklus: 5 × U, 2 × FREI). Feiertage (im Plan „FT“), laut Plan freie Tage und Tage mit eingetragenem Dienst bleiben unberührt. Genauso beim Genehmigen eines Urlaubsantrags. Das geht genauso in der Monatsliste einer Person (Reiter „Monat“, Tag antippen).
- **Abteilungen** (z. B. Küche, Service): über dem Plan **+ Abteilungen anlegen**, dann im Plan auf einen **Namen tippen** und die Abteilungen anhaken (oder die Abteilung antippen und bei **Mitarbeiter & Farben** anhaken, wer dazugehört). Unter jedem Namen steht klein, zu welchen Abteilungen die Person gehört, sonst „+ Abteilung“. Jede Abteilung hat ihre eigene Reihenfolge. Eine Person kann in mehreren Abteilungen sein, hat aber pro Tag nur einen Eintrag, deshalb sieht man in jeder Abteilung, wenn sie schon woanders eingeteilt ist. „Vorwoche übernehmen“, „Mitarbeiter benachrichtigen“, Drucken und der Urlaubskalender beziehen sich auf die gewählte Abteilung. **Alle** zeigt alle angehakten Personen wie bisher.
- **Drucken** druckt den Plan im Querformat. **Als Bild teilen** macht ein Bild vom Plan, z. B. für WhatsApp. Am iPhone geht Drucken in der App vom Home-Bildschirm nicht (Einschränkung von Apple): Dort öffnet „Drucken“ das Teilen-Menü, darin „Drucken“ wählen.
- Mitarbeiter sehen oben unter **Dienstplan** ihre Tage der nächsten drei Wochen. Tippen sie einen Tag an, steht darunter, wer an dem Tag mit ihnen im Dienst ist und ab wann (bei mehreren Abteilungen getrennt), dazu wer frei oder auf Urlaub ist. Gezeigt werden die Kollegen aus den eigenen Abteilungen, ohne Abteilung alle im Dienstplan. Krankenstand anderer wird nicht angezeigt.

## Dienstplanwünsche

- Mitarbeiter tippen auf **Dienstplanwunsch**, wenn sie in einem Zeitraum **frei** brauchen, **später anfangen** oder **früher gehen** müssen (oder **Sonstiges** mit Beschreibung). Auf Wunsch nur an bestimmten Wochentagen, z. B. „jeden Dienstag erst ab 16:00“. Das ist kein Urlaub und zieht keine Tage ab.
- Chefs bekommen eine Push-Nachricht und entscheiden unter **Zu erledigen → Dienstplanwünsche**. Beim **Berücksichtigen** kann die App frei gewünschte Tage gleich auf FREI setzen bzw. den Beginn geplanter Dienste auf die gewünschte Uhrzeit schieben (Urlaub, Guttage, Krankenstand und schon eingetragene Tage bleiben unverändert).
- Im Wochenplan sind Wünsche mit **★** markiert (mit „?“ noch offen). **Rot umrandet** heißt: der Plan passt nicht zum Wunsch, z. B. Dienst an einem frei gewünschten Tag. Beim Antippen der Zelle steht der Wunsch oben im Dialog.
- Die Person bekommt die Entscheidung per Push. Wird ein Wunsch nicht mehr gebraucht, tippt sie „Zurückziehen“ bzw. „Nicht mehr nötig“; die Chefs bekommen dann Bescheid.

## Urlaubsanträge und Urlaubskalender

- Mitarbeiter tippen auf **Urlaub beantragen** und wählen Urlaub oder Zeitausgleich und den Zeitraum. Die App zeigt sofort, wie viele Tage abgezogen werden und was übrig bleibt. Feiertage, laut Plan freie Tage und Tage über dem Wochen-Zyklus zählen nicht. Mehr als übrig ist, lässt sich nicht beantragen.
- Chefs bekommen eine Push-Nachricht und entscheiden unter **Zu erledigen → Urlaubsanträge**. Genehmigt trägt die App die Tage als U oder GT in Plan und Stundenliste ein. Die Person bekommt die Entscheidung per Push.
- Solange der Antrag offen ist, kann ihn die Person zurückziehen.
- **Dienstplan → Urlaubskalender** zeigt pro Monat, wer wann weg ist. Beantragte Tage sind schraffiert.

## Heute, Krankmeldung, Monatsbestätigung

- **Zu erledigen → Heute**: wer heute laut Plan Dienst hat, wer schon eingetragen ist und wer fehlt.
- **Krankmeldung:** Mitarbeiter fotografieren die Bestätigung mit **Krankmeldung schicken** (Foto wird verkleinert, PDF bis 3 MB) und wählen den ersten Krankenstandstag und **Krank bis (voraussichtlich)**. Die Tage kommen gleich als **KR** in Dienstplan und Stundenliste, pro Woche so viele wie laut Arbeitszyklus, der Rest FREI (Feiertage, laut Plan freie Tage und schon gearbeitete Tage bleiben). Ändert sich die Dauer, passt der Chef den Plan an. Die eigene Krankmeldung können Mitarbeiter jederzeit wieder ansehen: über die Büroklammer in ihrer Monatsliste oder unter **Krankmeldung schicken → Schon geschickt → Ansehen**. Nach dem Eintragen von Krankenstand fragt die App danach. Chefs bekommen eine Push-Nachricht und sehen das Bild unter **Zu erledigen** oder über die Büroklammer in der Stundenliste. Es sind Gesundheitsdaten: nach der Ablage in der Personalakte in der App löschen. In der Sicherung steht nur, dass es eine Krankmeldung gab, nicht das Bild. Aus Datenschutzgründen löscht die App die Fotos und PDFs 12 Monate nach dem Krankenstandstag automatisch; der Krankenstand in der Stundenliste bleibt.
- **Monat bestätigen:** Ist ein Monat vorbei und gesperrt, bestätigt die Person unter der Liste, dass alles stimmt. Die App erinnert am 2. und 6. des Monats. Im Reiter **Monat** steht in der Spalte **Bestätigt**, wer bestätigt hat. Wird danach noch etwas geändert, steht dort „geändert“ und die Person muss neu bestätigen.

## Excel für die Lohnverrechnung

Reiter **Monat → Excel für die Lohnverrechnung** erstellt eine Excel-Datei mit drei Blättern:

1. **Lohnverrechnung**: pro Person Arbeitstage und -stunden, davon Sonntag-, Feiertags- und Nachtstunden (22–6 Uhr), Krankenstand, Urlaub, Zeitausgleich, bezahlte Feiertage, Ist, Soll, Differenz, Überstunden-Konto, Resturlaub, Guttage, offene Dienste und Monatsbestätigung, mit Summenzeile.
2. **Einzelaufstellung**: jeder Tag jeder Person.
3. **Kalender**: Monatsübersicht wie auf Papier.

Die Datei per Mail an die Lohnverrechnung schicken. CSV gibt es weiterhin.

## Sicherung

Im Chef-Bereich unter **Einstellungen → Sicherung herunterladen**, mindestens einmal im Monat. Die Datei an zwei Orten aufheben.

- Jeder Superadmin sieht unter **Einstellungen** und oben als gelben Hinweis, ob für den aktuellen Monat schon jemand gesichert hat, und wer wann.
- Fehlt die Sicherung, bekommen alle Superadmins am 1., 8., 15., 22. und 29. eine Push-Nachricht, bis einer gesichert hat.

## Gut zu wissen

- **Nach einem Update der App** mit neuen Funktionen den Inhalt von `supabase/schema.sql` noch einmal im Supabase **SQL Editor** ausführen (alles markieren, Run). Bestehende Daten bleiben erhalten.

- Gratis-Projekte bei Supabase werden nach einer Woche ohne jeden Zugriff pausiert. Im normalen Betrieb passiert das nicht. Nach einem langen Betriebsurlaub im Supabase-Dashboard auf „Restore“ klicken.
- Tippfehler bei der SV-Nummer beim Anlegen: unter **Mitarbeiter → SV-Nummer ändern** neu eintragen.
- Mitarbeiter ausgeschieden: **Deaktivieren**, nicht löschen. Die Stunden müssen aufbewahrt werden.
