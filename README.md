# Kegelapp – Die Yogi-Bären

Web app for our bowling evenings: players and guests, individual and team games with placement points, lost games, penalties (Gosse, Offener Kreis, ...), cash book, planned dates, statistics and export.

Live: https://yogibaeren.de (old address https://theabysz89.github.io/kegelapp/ forwards there automatically)

## How it works (the big picture)

```
 Phone / iPad / PC                      Google Firebase (online)
 ┌──────────────────────┐   login     ┌──────────────────────────┐
 │ index.html           │ ──────────▶ │ Authentication           │
 │  (the app, runs in   │             │  one club login          │
 │   the browser)       │   read /    ├──────────────────────────┤
 │                      │ ◀── write ─▶│ Firestore database       │
 └──────────────────────┘   live      │  abende, config, kasse,  │
        ▲                             │  termine                 │
        │ files served by             └──────────────────────────┘
 GitHub Pages (this repository)
```

- **GitHub** stores the files and serves them as a website (GitHub Pages). Every change pushed to `main` is live after 1–2 minutes.
- **Firebase** stores the data and handles the login. Only the club account can read or write (security rules in Firebase).
- There is no server of our own. All the logic runs in the browser.

## Files

| File | What it is | Edit it? |
|---|---|---|
| `index.html` | The whole app: design (CSS), page skeleton (HTML) and logic (JavaScript). Read the comments, they explain each section. | yes |
| `config.js` | Address of our Firebase project. Not secret. | rarely |
| `fb.js` | The Firebase library, packed into one file. Machine-generated, unreadable on purpose. | no |
| `logo.svg` | Club logo. Shown only after login. | if the logo changes |
| `placeholder.svg` | Neutral bowling pin shown instead of the logo before login (header, login page, browser tab icon). | rarely |
| `manifest.webmanifest` | App name, colours and icons for the home screen (PWA). | rarely |
| `sw.js` | Service worker: keeps a copy of the app files on the phone. Never caches database data. | rarely |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` | Home screen icons, made from `logo.svg`. | if the logo changes |
| `fonts/` | The app's font (Plus Jakarta Sans) as files, plus its free licence `OFL.txt`. Shipped with the app so nothing is loaded from Google. | no |

## Where to find things in index.html

The JavaScript part is divided into numbered sections (search for `// 1)`, `// 2)` and so on):

1. **Load building blocks**: Firebase and config
2. **App state**: variables that remember what is loaded or open
3. **Small helpers**: formatting dates, euros, numbers
4. **Scoring**: points per place, lost games, penalties, evening totals
5. **Saving**: writes only changed fields, so several phones can enter data at the same time
6. **Display**: one function per page (`vStart`, `vAbend`, `vKasse`, `vStat`, `vEinst`, ...)
7. **User actions**: what happens when a button is tapped (`data-act="..."`)
8. **Startup**: connect to Firebase, login, live updates

## Player order of a new evening

The order of the players in an evening (penalty counters, game buttons, list at the top) is the order in which they throw. When a new evening is created ("Abend anlegen"), the app sorts the players by the **final standings of the previous evening** (Tobias's rule, December 2026): place 1 first, last place last. Players who were not there last time (absent club players, new guests) go to the **end of the list**, in club-list order, guests after them. The new-evening form shows the resulting order under **Reihenfolge** before the evening is saved.

- "Previous evening" = the most recent **closed** evening (with at least one game) dated on or before the new evening's date. If there is none yet, the order of the club list is used.
- Ties at the end of an evening are settled by the Auswerfen, so the order is always clear.
- Players added later with **Spieler nachtragen** are added at the end.
- To let the **last place** start instead of the winner, change `WINNER_FIRST = true` to `false` at the end of section 4 of `index.html` (`startOrder` / `prevAbend`, right above "5) SAVING TO THE DATABASE"). The order is only set once, when the evening is created; existing evenings don't change.

## Adding a player to a running evening

At the bottom of an open evening, under **Spieler nachtragen**, every club player (Einstellungen > Kegler) who is not playing yet appears as a button: one tap adds them. The text field below is for guests. If a club player's name is typed there anyway (any upper/lower case, extra spaces), the app uses the spelling from the club list (`stammName` in section 3), so they count as club player and not as guest. The same check applies to guests added when starting a new evening.

## Rare penalties (Klingeln, Pudel)

Some penalties happen only now and then (December 2026: **Klingeln** 0,50 € and **Pudel** 0,10 €, both paid by the thrower). A full counter list for them would almost always show zeros, so each penalty in Einstellungen > Strafen has a switch **Selten: nur ein Knopf statt Zählerliste**. A rare penalty:
- has no counter list; on the evening it appears as a dashed button **+ Klingeln** next to the normal penalty buttons,
- opens a small window when tapped: pick the player, then *Klingeln eintragen*,
- shows what was entered in a short list right under the buttons ("Maria: Klingeln 0,50 €"); ✕ takes one off again, *Rückgängig* works as usual.

Internally it is a normal penalty (`selten: true` on the entry in `strafen`), counted in `z.{id}.{name}` like Gosse, so totals, Kasse, sharing text and exports need nothing special.

Klingeln and Pudel were added automatically once (December 2026, like the game Mittelmaß): the first phone that loads the new version adds them to the settings (or switches an existing penalty with that name to "selten") and sets the flag `strafSelten` in `config/app`, so if they are deleted later they do not come back. Like all penalty settings they apply to evenings created afterwards; an evening that is already running keeps its penalties.

## Removing a player who isn't there

When a new evening is started, all club players are preselected. If someone was left in by mistake, the section **Doch nicht da?** at the bottom of the running evening lists every player for whom nothing has been entered yet (no game result, no penalty, nothing paid). One tap takes them out of the evening; *Rückgängig* in the bar at the bottom brings them back. This matters for money: with *Offener Kreis* every other player of the evening pays, so a player who isn't there would otherwise pay too, and would also count as "Letzter" and as present in the statistics.

## Drawing teams now, entering the result later (open games)

Many team games start with **Spiel eintragen** just to draw the teams; the result is entered after the game. Such a started but unsaved game is an **open game**:

- It is stored in the evening in the database (`abende/{id}.offen`, one entry per open game, keyed by its `oid`), a moment after each change. **Every phone** shows it in the game list as a card with the drawn teams, **Weiter** (open the form and enter the result) and **Verwerfen** (throw it away for everyone, asks once more).
- It is also kept on the phone that is editing it (browser `localStorage`, key `kegel-draft`), so the form, including anything typed, survives closing the app, locking the phone, reloading or switching tabs. After reopening, the start page shows **Angefangenes Spiel … Weiter**.
- In the form, **Schließen** closes it on this phone only; the game stays open for everyone.
- **Spiel speichern** saves it as a normal game (its `oid` becomes the game id, so saving it on two phones can't create it twice) and removes it from the open games on all phones. *Rückgängig* brings both back. Closing the evening also removes open games.
- If another phone changes the open game (e.g. *Neu mischen*), the change appears here as long as nothing was typed here that hasn't been sent yet. If another phone saves or throws it away, the form here closes (at the latest when *Spiel speichern* is tapped here: it then only closes the form and does not save the game a second time).
- Editing an already saved game (*Bearbeiten*) stays on the phone doing it.

Code: end of section 5 (`draftSync`, `shareLater`, `openGames`), `saveGame` before the click handler, `vOffen` in section 6.

## Several phones and poor signal

- Penalty taps are saved as "+1 / −1" (increments), so taps from several phones add up. If two phones press "−" on the same counter at the same moment, the stored number can drop below 0; the app shows it as 0, counts it as 0 and corrects it on the next tap (`zRaw` / `cnt` in section 4).
- When another phone changes something, the page is redrawn. Text typed into fields **and** choices in drop-down lists (e.g. *Einnahme/Ausgabe* in the cash book) are kept (`keep` in section 6).
- Without internet, a red note says so. Entries stay on the phone and are sent automatically once there is signal again (Firestore's offline copy).
- New ids (evenings, games, cash entries, dates) contain the time plus a random part (`newId`), so two phones saving at the same moment can't overwrite each other.
- If a game can't be saved (tie without Auswerfen, missing result), the message appears inside the game form right above *Spiel speichern*.

## Safeguards added after the December 2026 re-check

- **Logging out reloads the page** (`onAuthStateChanged`, section 8). Firebase ends all live updates at logout; without the reload a new login would have shown old data.
- **Evening closed on another phone:** a form or window still open here is closed with a note, and nothing more is written to the closed evening (`closedStop`, section 5). Changes need **Abend wieder öffnen**.
- **Open game form stays open:** an older update from another phone that arrives right after the game was shared no longer closes the form or takes back the last tap (`seenShared`, `sharedAt` in section 5).
- **Auswerfen at the end of the evening is always confirmed** if there is a tie, even if values from before *Abend wieder öffnen* are stored. They are filled in already.
- **Typos in results** (`4x`) are reported instead of silently counting the player as "not playing".
- **Cent fields accept whole cents only** (`centOf`, section 3): `0,50` used to become 1 cent.
- **Removing a club player or a catalogue game takes two taps** ("Wirklich entfernen?").
- **Latecomers in team games:** a player added after the draw appears in the form under **Noch in keinem Team**; one tap puts them into the smallest team (`vTeams`, action `tadd`).
- **Undo of "Doch nicht da?"** puts the player back in the old place of the throwing order.
- **Old copies on a phone never overwrite the settings** (23 December 2026, `subscribe` and `live` in section 8). Firestore first shows the copy stored on the phone and then the answer of the database. The one-time additions (Mittelmaß, Klingeln, Pudel) used to run on that first copy: a phone that had not opened the app since before the additions still had the old lists and wrote them back, so newer games and changed penalties were lost. They now wait for the answer of the database.
- **No signal right after the login:** the app keeps showing "Lade gespeicherte Abende …" until the real data is there. It used to look empty, and adding a player in that state replaced the whole player list later.
- **Penalty editor:** it always starts with the saved penalties and follows changes from other phones, as long as nothing was changed in it on this phone.

## Who loses a game

- **Individual game**: the bottom half of the places loses (`lossCount` in section 4). With an odd number of players the setting *Ungerade Spielerzahl* (Einstellungen) decides: smaller half (7 players → 3 lose) or larger half (7 → 4).
- **Team game** (rule since 18 December 2026, `teamRes` in section 4): the number of losers from the individual rule is the upper limit. Teams are taken from last place upwards, and a team only loses if all its members still fit under that limit. The last team always loses, even if it alone is bigger than the limit. Teams tied on one place are taken together.
  - 7 players, Zweier (3/2/2), smaller half loses (limit 3): 3-team wins → only the last 2-team loses (2 players). 3-team last → only the 3-team loses (3 players). 3-team in the middle → only the last 2-team loses.
  - Same with larger half (limit 4): 3-team wins → both 2-teams lose (4 players).
  - 8 players, Zweier (2/2/2/2): the last two teams lose. 2 teams 4/4: the last team loses.
- **Older evenings keep their old rule**: only evenings started after this change carry `teamRegel: 2`. Evenings without it still use the old team rule (a team loses if its middle place is in the bottom half; with 3/2/2 both 2-teams lost when the 3-team won), so results and amounts that were already scored never change.

## Light and dark mode

The app follows the light/dark setting of the phone or computer automatically. Under **Einstellungen > Gerät > Darstellung** each device can instead choose *Hell* or *Dunkel* (saved only on that device, in the browser's `localStorage` as `kegel-theme`).

- All colours are CSS variables at the top of the `<style>` block in `index.html` (`--bg`, `--surf`, `--ink`, `--red`, ...).
- The dark values (anthracite greys, red accent) are in the **DARK MODE** block right below. That block exists twice (once for "device is dark", once for "Dunkel" chosen): when you change a dark colour, change it in both.
- The colours of the lines in the Statistik chart are `--c0` to `--c11`, with lighter versions in dark mode.
- A small script in `<head>` (`applyTheme`) applies the saved choice before the page is drawn and sets the colour of the phone's status bar (`theme-color`).

## iPad held sideways (landscape layout)

On screens that are **wider than tall and at least 1000 px wide** (an iPad held sideways, a laptop) the app uses more of the width (pages up to 1280 px instead of 960 px), and the page of an evening shows **two columns**:

- **left:** Strafen (penalty counters, one per row). This column stays in place while the right side scrolls, so the counters are always reachable.
- **right:** Zwischenstand on top (winner, second last and last side by side, then the table), the games below.
- The top part (date, players) and the bottom part (close evening, add players) keep the full width.

Phones (also held sideways, they are narrower than 1000 px) and an iPad held upright keep the normal one-column layout. Nothing in the data changes; it is CSS only (block "WIDE LANDSCAPE" at the end of the styles in `index.html`), plus one line in `render()` that marks the evening page with the class `pg-abend`.

Note: `manifest.webmanifest` still says `"orientation": "portrait"`. That only locks the installed app on Android phones; iPhone and iPad ignore it, so the iPad turns freely.

## Installing as an app (PWA)

The app can be put on the home screen of a phone and then opens full screen like a normal app, with the club logo as icon.

- **iPhone/iPad:** open the site in Safari, tap *Teilen* (square with arrow), then *Zum Home-Bildschirm*.
- **Android:** open the site in Chrome, menu (⋮) > *App installieren*, or tap the button under Einstellungen > Gerät.

Einstellungen > Gerät shows these instructions (section 8, `installHint`); they are hidden when the app is already opened from the home screen.

How it works:
- `manifest.webmanifest` tells the phone the name (*Kegelabend*), icons and colours. All paths are relative, so it works both on `theabysz89.github.io/kegelapp/` and on a custom domain.
- `sw.js` (service worker) stores the app files on the phone so the app opens fast and even without internet. The page itself is always loaded fresh from the internet first, so changes are visible on the next start. Requests to Firebase (database and login) are never touched, so the data is always live.
- To force all phones to drop their stored files (rarely needed), change `CACHE = 'kegel-v14'` in `sw.js` to a new name, e.g. `'kegel-v15'`.
- iPhone screen edges ("safe areas"): the viewport tag has `viewport-fit=cover`, and the CSS block *Safe areas* (end of the styles) uses `env(safe-area-inset-*)` so the header stays below the status bar. The bottom tab bar uses `--navpad` (home-indicator inset minus 18px, at least 6px): like in native iOS apps the labels sit just above the home indicator and the bar's background runs to the screen edge, without a big empty strip. In a normal browser tab the insets are 0, so only the 6px minimum applies.
- No double-tap zoom: `html` has `touch-action: manipulation`, so tapping quickly twice (e.g. on buttons) no longer zooms the app. Pinch-to-zoom still works on purpose (accessibility). Inputs use 16px text so iPhones don't zoom in when typing.
- Drop-down lists: `keep()` (section 6) re-focuses the field you were typing in after the page is redrawn, but never a `<select>`, because on phones that reopens the list (bug: the game list did not close after picking a game).
- The icons were generated from `logo.svg`. If the logo changes, the PNG icons need to be recreated.

## Logo only after login

Before login the header, the login page and the browser tab show `placeholder.svg` (a plain bowling pin). After login `showLogo()` (section 8, called from `onAuthStateChanged`) swaps in the real `logo.svg`, and back on logout.

Note: this only hides the logo on the page. Because this repository is public, `logo.svg` and the home-screen icons made from it (`icon-*.png`, `apple-touch-icon.png`) can still be opened directly by anyone who knows the address.

## Game type "Zielwert" (e.g. Mittelmaß)

Besides *Platzierung*, *Höchster Wert gewinnt* and *Niedrigster Wert gewinnt*, a game can be scored as **Am nächsten am Zielwert** (December 2026, for the game *Mittelmaß*):

- Everyone enters their result; whoever is closest to the target wins (default **555**), no matter if above or below. 550 and 560 are both 5 away, so they are level and go to Auswerfen.
- The Auswerfen of such a game is won by whoever is closest to its own target (default **5**), not by the most Holz.
- Both targets can be changed in the game form and are stored with the catalogue entry (Einstellungen > Spielekatalog, Wertung *Am nächsten am Zielwert*). Only for individual games.
- The game *Mittelmaß* (555 / 5) is added to the catalogue automatically, once, the first time the app is opened after this update (flag `katMittelmass` in `config/app`). If it is deleted later, it does not come back.
- In the game list the result shows the distance, e.g. "560 (Abstand 5)".
- Stored in the game as `modus: 'ziel'`, `ziel` and `zielA` (`gameRes`, `zielOf`, `zielAOf` in section 4).

**Several Auswerfen rounds** (all individual games): if the Auswerfen ends level again, the form shows another round for the players who are still level, as often as needed (`stichPlan` in section 4). A single round is stored as one number, as before; several rounds as a list, e.g. `stich: {Anna: [4, 5], Ben: [6, 3]}` (`stichList`, `stichSave`). The game list shows them as "(A 4 / 5)". Older games are scored exactly as before.

**Statistik pro Spiel** counts games with the same name together, ignoring upper/lower case and spaces, and shows the catalogue spelling. So the *Mittelmaß* typed by hand on 18.12.2026 (before it was in the catalogue) counts together with the catalogue game. That evening's points and amounts don't change.

## "In den Spielekatalog aufnehmen?"

When a game is saved under a name that is not in the game catalogue yet (e.g. typed by hand), a small card appears above the game list on the phone that saved it: **„Fuchsjagd“ in den Spielekatalog aufnehmen?** (December 2026)

- **Aufnehmen** adds it to Einstellungen > Spielekatalog with its name, single/team and scoring mode (and for Zielwert games both targets), so next time it can be picked from the list.
- **Nein danke** hides the card; this phone won't ask again for that name (browser `localStorage`, key `kegel-katnein`).
- Names are compared like in the statistics (upper/lower case and spaces don't matter). No question for the automatic names "Spiel 3" / "Teamspiel".
- The card only shows on the evening the game belongs to and goes away when the next game is started.
- Code: `katFrage`, `vKatAsk` (section 7, next to `saveGame`) and the actions `katja` / `katnein` (section 7).

**Changing the scoring later:** every saved game has **Bearbeiten**; there the *Wertung* can be switched (e.g. from Platzierung to Am nächsten am Zielwert) and the results entered again. A closed evening can be changed after **Abend wieder öffnen**.

## Domain (web address)

The app runs at **https://yogibaeren.de** (also `www.yogibaeren.de`). The second domain **yogibären.de** only forwards visitors to yogibaeren.de.

- Both domains are registered at **netcup** (no hosting there, only DNS). netcup's DNS points them to GitHub Pages.
- `yogibaeren.de` in netcup DNS: four `A` records for `@` (185.199.108.153, .109.153, .110.153, .111.153), four `AAAA` records for `@` (2606:50c0:8000::153, 8001::153, 8002::153, 8003::153) and a `CNAME` record `www` → `theabysz89.github.io.`
- This repository: **Settings > Pages > Custom domain** = `yogibaeren.de`, "Enforce HTTPS" on. GitHub stores this in a file called `CNAME` in this repository. Do not delete it, otherwise the domain stops working.
- `yogibären.de` (written `xn--yogibren-4za.de` for computers) has the same DNS records and is served by a second, tiny repository `theabysz89/yogibaeren-weiterleitung`. That repository only contains a page that forwards to https://yogibaeren.de, because GitHub can serve only one domain per repository.
- Saved login name and the light/dark choice are stored per web address, so on a new address each device has to log in once again.
- Firebase needs no change for the domain: the login uses e-mail and password, which works on any address.
- An app icon put on the home screen under the old address should be removed and added again from https://yogibaeren.de.

## Safety and privacy checks

These came out of an external code review (December 2026):

- **Everything from the database is shown as plain text.** Names, texts and dates are escaped (`esc`, `fdat` in section 3) before they go on the page, so even text written straight into the database can never run as code on members' phones.
- **Numbers are read strictly** (`num` in section 3): `1,5`, `1.5` and `1.000,50` work; typos like `12abc` are rejected instead of silently saving a wrong amount.
- **CSV exports are safe for Excel** (`csv` in section 5): a text that starts with `=`, `+`, `-` or `@` gets a `'` in front, so Excel shows it as text instead of running it as a formula.
- **No Google Fonts.** The font is in `fonts/` and loaded from our own site, so no member's IP address goes to Google.
- **WhatsApp share** opens with `noopener`, so the WhatsApp page cannot reach back into the app.

## Data in the database

| Collection | Contents |
|---|---|
| `abende/{id}` | One evening: date, players, guests, games, penalty counts, who has paid, closed yes/no, `teamRegel` (2 = team loss rule from 18 Dec 2026) |
| `config/app` | Settings: player list, penalties (`strafen`: id, name, cent, wer = `werfer`/`andere`, optional `selten`), game catalogue, price of a lost game |
| `kasse/{id}` | Cash book entries (amount in cents, negative = expense) |
| `termine/{id}` | Planned dates with replies |

Amounts are always stored in **cents** (e.g. `50` = 0,50 €) to avoid rounding errors.

Details worth knowing:
- Games are stored in the map `games` of an evening (one entry per game), so several phones can add games at the same time.
- Started but unsaved games (e.g. teams drawn, result still missing) are in the map `offen` of an evening, one entry per open game (see "Drawing teams now, entering the result later").
- Firestore cannot store a list inside a list. A team game's teams are therefore saved as a numbered map (`{0: [...], 1: [...]}`) and turned back into a list when loaded (`gameToDb` / `gameFromDb` in `index.html`).
- `bezahlt.{name}` holds the amount in cents that the player paid on that evening. If a penalty is added after paying, the difference shows as "Rest" and stays open in the Kasse. Older evenings may still contain `true`, which means "everything paid".
- **Paying and rounding up** (December 2026): tapping "offen"/"Rest" in an evening, or "Bezahlen" in the Kasse tab, opens a pay window with the exact amount ("passend"), the next round amounts (e.g. 3,50 € / 4,00 € / 5,00 € / 10,00 € for 3,40 €), "Teilbetrag" and a field for any other amount. Money is booked onto the person's open evenings in order (the evening the window was opened from first, then oldest first), so paying more first clears old debts. Whatever is left over is a **round-up**: a donation to the Kasse (Tobias's decision), stored simply as `bezahlt.{name}` being larger than the amount owed on that evening. The evening shows "✓ 4,00" with "+0,60 aufgerundet", and the Kasse shows the round-up total next to "Bezahlt aus Kegelabenden". If an old debt exists, the window also offers "nur heute". Tapping "✓" sets the player back to open, as before.

## Testing

Changes can be tried without touching the real data: run the Firebase emulator (Firestore + Auth) locally, point a copy of the app at it and play evenings in a browser. In December 2026 about 15 random evenings (2–12 players, guests, team games, ties, penalties, undo, two phones at once) were played this way and the totals compared with independently calculated values. Before the evening of 18 December 2026 this was repeated more thoroughly: about 25 evenings (2–9 players, odd and even, guests, late arrivals, players taken out again, all game kinds, ties with Auswerfen, editing and deleting games, undo, paying and reopening), three phones on the same evening at once and one phone offline for a while. Points, lost games, penalties and amounts matched the independent calculation every time; statistics and exports were checked too.

Layout check (17 December 2026): every page was screenshotted at iPhone SE and iPhone 15 width, in light and dark mode, and on a computer screen. Fixed: the two buttons at the bottom of an evening now share the width or stack evenly (before, "Abend löschen" jumped to its own line on the right); headings and the button next to them are centred on one line; text fields and their "Hinzufügen" button have the same height; table buttons ("offen", Kassenbuch "Löschen") no longer stick out on small phones; "Abrechnung teilen" has an outline so it is visible on the grey background.

## Making a small change yourself

1. Open `index.html` on GitHub and click the pencil icon (Edit).
2. Change for example a text in quotes, such as `'Abend starten'`.
3. Click **Commit changes**. After 1–2 minutes the change is live.

If something breaks, every earlier version is kept under **History** and can be restored. A backup of all data can be downloaded in the app under Einstellungen > Export.
