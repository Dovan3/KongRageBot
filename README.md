# KongRage · Windows-Startanleitung

Die Oberfläche des Bots und der Discord-Server sind englisch. Diese Anleitung führt dich durch die Einrichtung auf deinem PC. Verwende eine eigene Discord-Anwendung für genau einen Server. Der Bot registriert beim Start alle 82 Serverbefehle neu und ersetzt dabei die bisherigen Serverbefehle dieser Anwendung.

## 1. Bot auf dem PC vorbereiten

1. Wenn du das ZIP nutzt, entpacke es vollständig. Im Projektordner sind die Pakete bereits installiert. Auf einem neuen PC installierst du [Node.js 24 LTS](https://nodejs.org/) inklusive npm und öffnest danach **install.bat**. Das Skript richtet die Abhängigkeiten und eine leere `.env` ein und führt die Tests aus. Eine vorhandene Konfiguration bleibt erhalten.
2. Erstelle im [Discord Developer Portal](https://discord.com/developers/applications) über **New Application** deine eigene Anwendung. Kopiere unter **General Information** die **Application ID**.
3. Aktiviere unter **Bot → Privileged Gateway Intents** die Schalter **Server Members Intent** und **Message Content Intent**. Speichere die Einstellungen. Der Bot braucht sie für Beitritte, Nachrichten und Ticketverläufe.
4. Öffne **invite.bat** und gib nur die numerische Application ID ein. Öffne den erzeugten Link im Browser, wähle deinen Server und prüfe die Rechte. Der Link fordert kein Administratorrecht an. Schiebe in **Server Settings → Roles** die Bot-Rolle über die Rollen, die der Bot verwalten soll.
5. Aktiviere **Community** in den Servereinstellungen für [Discord-Foren](https://support.discord.com/hc/en-us/articles/6208479917079-Forum-Channels-FAQ). Wähle für bereits vorhandene Kanäle bei Namenskonflikten eigene eindeutige Namen wie `legacy-general`. Nach der Einrichtung kannst du den neuen Kanal `rules` in den Community-Einstellungen als Regelkanal wählen.
6. Aktiviere in den Discord-Benutzereinstellungen unter **Advanced** den **Developer Mode**. Rechtsklick auf das Serversymbol → **Copy Server ID**.
7. Öffne `.env` im Editor. Trage die Server-ID hinter `GUILD_ID=` ein. Kopiere den Bot-Token aus dem Bereich **Bot** des Developer Portals direkt hinter `DISCORD_TOKEN=`. Bei einer neuen Anwendung kannst du ihn über **Reset Token** erzeugen. Das macht einen früheren Token ungültig. Speichere die Datei direkt als `.env`, ohne zusätzliche Endung. Teile den Token niemals in Chats oder Screenshots.

## 2. Server einrichten

Öffne **start.bat** und lasse das Fenster laufen. Wenn die Meldung „online • 82 commands“ erscheint, führe als tatsächlicher Serverinhaber **/setupserver** aus. Prüfe `preview.txt`, insbesondere bestehende Kanäle. Erst **Confirm Setup** startet die Änderungen. Die Vorschau gilt zehn Minuten. Bei einer Warnung behebst du zuerst die aufgeführten Punkte und wiederholst den Befehl.

- Der Bot legt 36 Rollen und 27 Kanäle in 7 Kategorien an. Darunter sind 3 Foren, eine Stage, 6 Sprachkanäle (General VC 1–2, Comp VC 1–2, AFK und Staff Meeting) und 17 Textkanäle. Tickets kommen bei Bedarf hinzu. Der Kanal AFK ist ein normaler Sprachkanal. Du kannst ihn bei Bedarf selbst als Inaktivitätskanal festlegen.
- Gleichnamige fremde Rollen und Kanäle blockieren die Einrichtung. Benenne sie nach Prüfung um. Der Bot erkennt eigene Elemente an gespeicherten IDs. Er löscht beim Setup keine vorhandenen Inhalte. Bei einem Abbruch kannst du den Befehl erneut ausführen. Bestehende eigene Kanäle werden nicht auf die Standardrechte zurückgesetzt. Prüfe nach manuellen Rollenlöschungen die Kanalrechte und Rollenzuweisungen.
- Bei alten öffentlichen Kanälen entzieht der Bot nach Bestätigung @everyone und Unverified die Sichtbarkeit und erlaubt sie Verified, wenn keine bestehende Sperre dagegen spricht. Dabei kann die Synchronisierung mit einer Kategorie enden. Private Kanäle bleiben privat. Individuelle Freigaben, andere Rollen und Discord-Administratoren können Sperren überstimmen. Prüfe bestehende Sonderrechte selbst. [Discord-Berechtigungen](https://docs.discord.com/developers/topics/permissions)
- Teste mit **View Server As Role** und einem normalen Mitglied. Vor der Bestätigung sollten von den neuen Kanälen nur welcome, rules und verify sichtbar sein. Nach **Accept Rules & Verify** sind Community und Support zugänglich. Das Team vergibst du manuell. Eine angenommene Bewerbung gibt keine Rechte. Die Rolle Kong Founder ersetzt den tatsächlichen Serverinhaber nicht. Die Rolle Admin verwaltet Kanäle, Rollen unterhalb ihrer Position und Banns. Admin und Mod können Mitglieder kicken, stummschalten, verschieben und zeitweise einschränken sowie Nachrichten, Threads und Spitznamen verwalten. Beide Rollen unterliegen den Kanalrechten. Nur Admin und der tatsächliche Serverinhaber haben Zugriff auf die Admin-Befehle. Die übrigen Teamrollen nutzen gezielte Kanalrechte und Bot-Befehle. Gib selbst wählbaren Rollen, VIP und Levelrollen keine zusätzlichen Rechte.
- Eröffne testweise ein Staff Report Ticket. Prüfe, dass ein normales Mitglied und Support Team es nicht lesen können. Schließe es, bewerte es und öffne es als Management erneut. Wiederhole /setupserver und kontrolliere, ob die Vorschau keine doppelten Einträge anbietet.

## Vollständiger Neuaufbau mit /resetserver

**Achtung, endgültige Löschung.** Nur der Serverinhaber kann den Neuaufbau auslösen. Öffne **/resetserver** oder **Full rebuild** in der Vorschau von /setupserver. Prüfe die Datei deletion-list.txt. Die Liste enthält auch fremde Kanäle und Rollen. Klicke innerhalb von 60 Sekunden auf **Delete & Rebuild**. Der Klick startet den unwiderruflichen Neuaufbau sofort. **Cancel** bricht ab. Eine Eingabe der Server-ID entfällt. Ein Neustart verwirft offene Bestätigungen.

Der Bot baut zuerst die neuen 36 Rollen und 26 Kanäle auf und stellt die Community-Kanäle auf rules und mod-logs um. Dann entfernt er die bestätigten alten Kanäle mit Nachrichten, Threads, Foren und Ticketkanälen sowie alle löschbaren Rollen samt Zuweisungen. Mitglieder, Servername, Serverbild, Server-Emojis, @everyone, verwaltete Rollen, Rollen oberhalb des Bots und lokale Daten bleiben erhalten. Alle müssen sich neu verifizieren. Vergib Teamrollen erneut. Das Ergebnis steht im neuen staff-chat. Discord kann einzelne Aktionen blockieren. Unterbrich während des Umbaus weder den Bot noch die Verbindung. Bei Fehlern prüfe den Server auf teilweise angelegte Elemente. Es gibt keine automatische Wiederherstellung.

**Neue Rechte** – Lade den Bot über die aktualisierte invite.bat erneut ein oder ergänze Mute Members, Move Members und Request to Speak für die Stage sowie Manage Server für den vollständigen Neuaufbau. Schiebe den Bot über alle Rollen, die gelöscht werden sollen. Er braucht Zugriff auf die alten Kanäle. Für den temporären Parallelaufbau müssen 36 Rollen und 34 Kanalplätze inklusive Kategorien frei sein.

**🎙️ KongRage Live** – Stage Host und die Administration können eine Stage starten und Sprecher verwalten. Verifizierte Mitglieder können zuhören und sich melden. Die Stage ist nach der Erstellung noch nicht live. Bei einem bereits eingerichteten Server erzeugt das sichere Setup nur fehlende Elemente. Für das komplette neue Design nutze den Neuaufbau.

## 3. Betrieb und Daten

**/help** zeigt die Übersicht. [COMMANDS.md](COMMANDS.md) enthält alle Befehle. Mit **/audit** prüft der Inhaber fehlende Elemente. **/panel** aktualisiert ein bestehendes Panel. In `config.json` stehen Name, Farbe, Löschfrist, Spamgrenze und XP pro Nachricht. Starte den Bot nach Änderungen neu. Beende ihn mit Strg+C. Während der PC schläft oder ausgeschaltet ist, sind Befehle, Moderation und Verifizierung offline.

**Tickets** werden als private Textkanäle angelegt. General Support geht an Support und Administration, Player Report an die Moderation, Bug Report zusätzlich zu Support und Administration an Entwickler, Ban Appeal an die Moderation, Partnership und Staff Report an Management, Owner und Co-Owner. Discord-Administratoren und der Serverinhaber können private Kanäle einsehen. Admin und Mod können alle Tickets außer Staff Reports lesen und bearbeiten, einschließlich Bewerbungen. Entscheidungen über Bewerbungen bleiben der Bewerbungsleitung und Administration vorbehalten. Staff Reports erscheinen nicht im allgemeinen Ticket-Log. Ban Appeal betrifft Spielbanns. Das Spiel ist nicht mit dem Bot verbunden. Mitglieder mit Discord-Serverbann können dort kein Ticket öffnen.

Nach dem Schließen speichert der Bot Text und Dateinamen lokal unter `transcripts`. Er löscht geschlossene Ticketkanäle und gespeicherte Verläufe nach 24 Stunden beim nächsten minütlichen Prüflauf oder beim Start. Erneutes Öffnen hebt die Frist auf. Beim nächsten Schließen beginnt sie von vorn. Heruntergeladene Kopien und separate Logeinträge sind davon ausgenommen. Schütze den Projektordner vor fremdem Zugriff.

SQLite speichert IDs, XP, virtuelle Bananen, Moderationsfälle, Bewerbungen und Events unter `database`. Behalte diese Daten beim Aktualisieren. Erstelle Sicherungen bei beendetem Bot und nutze pro Server nur eine laufende Kopie. Kein Echtgeld, keine Verbindung zu Spielkonten. Events verwaltest du mit Freitext, Datum und Zeitzone. Entferne abgeschlossene Events mit /cancelevent.

## Fehlerbehebung

- **node nicht gefunden** — Installiere Node.js 24 LTS für Windows und öffne install.bat erneut.
- **Disallowed intents** — Prüfe beide Schalter im Developer Portal.
- **Missing Permissions / 50013** — Prüfe die Bot-Rolle, die Kanalrechte und die Position über der Zielrolle. Die [Rollenhierarchie](https://docs.discord.com/developers/topics/permissions) gilt auch für Moderation.
- **Kein Slash-Befehl sichtbar** — Prüfe Server-ID, Bot-Einladung, das Konsolenfenster und die Berechtigung Use Application Commands.
- **Tests** — `node --test` nutzt eine eigene Datenbank im Arbeitsspeicher und simuliert Discord. Die Tests ersetzen keinen Durchlauf auf einem echten Server.

## XP und Level

Mit /level siehst du deine Gesamt-XP und den Fortschritt zum nächsten Level. Jede Mitgliedsnachricht zählt 5 XP ohne Wartezeit, auch in Tickets. Bot-, System- und Webhook-Nachrichten sowie erkannter Spam zählen nicht. Level 2 kostet 100 XP, Level 3 weitere 150 XP, Level 4 weitere 200 XP. Die Kosten steigen jeweils um 50 XP bis Level 100. Vorhandene XP bleiben erhalten. Level werden neu berechnet.
"# KongRageBot" 

## Hosting auf Wispbyte

Der Bot sortiert vorhandene, in der Datenbank erfasste Tickets beim Start. Neue Kategorien entstehen bei Bedarf pro Tickettyp und für geschlossene Tickets. Beim Verschieben bleiben die privaten Kanalrechte erhalten. Beim erneuten Öffnen kehrt das Ticket in seine ursprüngliche Kategorie zurück. Über **Delete** können zuständige Teammitglieder einen geschlossenen Kanal samt lokalem Transkript sofort löschen. Staff Reports bleiben dem Management vorbehalten. Für das Update genügt ein Neustart mit dem neuen Code und der bisherigen Datenbank.

Verwende Node.js 24 oder neuer und `index.js` als Startdatei. Bewahre `DISCORD_TOKEN` und `GUILD_ID` in den privaten Einstellungen des Hosters oder in einer privaten `.env` auf. Betreibe nur eine Instanz. Halte `database/` und `transcripts/` bei Updates persistent und sichere sie separat. GitHub enthält keine Zugangsdaten oder Datenbank.

Beim ersten Umzug von KongRage erkennt der Bot die ursprünglichen 36 Rollen und 33 Kanäle einschließlich Kategorien. Er überprüft die Zuordnung aller IDs gegen einen gespeicherten Prüfwert und sucht die sechs eigenen Panels. Bei einer Abweichung übernimmt er keine fremden Rollen. Schon gespeicherte Zuordnungen bleiben bestehen. Die Wiederherstellung erzeugt oder löscht keine Discord-Kanäle. Für XP, Bananen, Moderationsfälle und Tickets ist eine separate Sicherung erforderlich. Verwende zur Wiederherstellung niemals /resetserver.
