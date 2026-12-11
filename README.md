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
| `logo.svg` | Club logo. | if the logo changes |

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

## Adding a player to a running evening

At the bottom of an open evening, under **Spieler nachtragen**, every club player (Einstellungen > Kegler) who is not playing yet appears as a button: one tap adds them. The text field below is for guests. If a club player's name is typed there anyway (any upper/lower case, extra spaces), the app uses the spelling from the club list (`stammName` in section 3), so they count as club player and not as guest. The same check applies to guests added when starting a new evening.

## Light and dark mode

The app follows the light/dark setting of the phone or computer automatically. Under **Einstellungen > Gerät > Darstellung** each device can instead choose *Hell* or *Dunkel* (saved only on that device, in the browser's `localStorage` as `kegel-theme`).

- All colours are CSS variables at the top of the `<style>` block in `index.html` (`--bg`, `--surf`, `--ink`, `--red`, ...).
- The dark values (anthracite greys, red accent) are in the **DARK MODE** block right below. That block exists twice (once for "device is dark", once for "Dunkel" chosen): when you change a dark colour, change it in both.
- The colours of the lines in the Statistik chart are `--c0` to `--c11`, with lighter versions in dark mode.
- A small script in `<head>` (`applyTheme`) applies the saved choice before the page is drawn and sets the colour of the phone's status bar (`theme-color`).

## Domain (web address)

The app runs at **https://yogibaeren.de** (also `www.yogibaeren.de`). The second domain **yogibären.de** only forwards visitors to yogibaeren.de.

- Both domains are registered at **netcup** (no hosting there, only DNS). netcup's DNS points them to GitHub Pages.
- `yogibaeren.de` in netcup DNS: four `A` records for `@` (185.199.108.153, .109.153, .110.153, .111.153), four `AAAA` records for `@` (2606:50c0:8000::153, 8001::153, 8002::153, 8003::153) and a `CNAME` record `www` → `theabysz89.github.io.`
- This repository: **Settings > Pages > Custom domain** = `yogibaeren.de`, "Enforce HTTPS" on. GitHub stores this in a file called `CNAME` in this repository. Do not delete it, otherwise the domain stops working.
- `yogibären.de` (written `xn--yogibren-4za.de` for computers) has the same DNS records and is served by a second, tiny repository `theabysz89/yogibaeren-weiterleitung`. That repository only contains a page that forwards to https://yogibaeren.de, because GitHub can serve only one domain per repository.
- Saved login name and the light/dark choice are stored per web address, so on a new address each device has to log in once again.
- Firebase needs no change for the domain: the login uses e-mail and password, which works on any address.

## Data in the database

| Collection | Contents |
|---|---|
| `abende/{id}` | One evening: date, players, guests, games, penalty counts, who has paid, closed yes/no |
| `config/app` | Settings: player list, penalties, game catalogue, price of a lost game |
| `kasse/{id}` | Cash book entries (amount in cents, negative = expense) |
| `termine/{id}` | Planned dates with replies |

Amounts are always stored in **cents** (e.g. `50` = 0,50 €) to avoid rounding errors.

## Making a small change yourself

1. Open `index.html` on GitHub and click the pencil icon (Edit).
2. Change for example a text in quotes, such as `'Abend starten'`.
3. Click **Commit changes**. After 1–2 minutes the change is live.

If something breaks, every earlier version is kept under **History** and can be restored. A backup of all data can be downloaded in the app under Einstellungen > Export.
