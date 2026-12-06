# Discipline · 30 Days

A mobile app (PWA) for the **"How to Build Discipline in 30 Days"** list. It works offline, needs no account, and keeps all data on your phone.

## Features

**The core rule**
- All 30 habits from the list plus **#31 Drink 4 litres of water** and **#32 Daily devotion**, shown as a daily checklist grouped into Morning, Daytime and Evening.
- **Once you check a habit, it stays locked for the rest of the day.** It can't be unchecked.
- **The list resets every day.** You get a fresh, empty checklist each morning, and past days are saved as read-only history.
- Optional *Hold to check* mode (Settings) to prevent accidental taps.
- *New day starts at* setting (12 to 5 AM) for night owls.

**Extra features to build discipline**
- 💧 **Water tracker (#31).** Log +250 ml, +500 ml or +1 L, with a glass grid, a pace guide (spread from 7 AM to 9 PM) and undo. The habit **checks itself at 4 L** and can't be ticked by hand. Undo corrects the amount but never unlocks the habit.
- 🕯️ **Daily devotion (#32).** Tick it by hand, or use the Devotion timer (5 min or more checks it off).
- 🔥 **Streaks.** A day counts toward your streak when you reach your goal (default 70%, adjustable).
- 🗓️ **30-day challenge tracker** with a *spotlight habit* for each day, and new rounds when you finish.
- ⭐ **XP and levels** (Beginner → Legend) plus **16 achievements**.
- 📝 **Top 3 priorities** for the day. Planning tomorrow's priorities in the journal pre-fills the next day.
- ⏱️ **Timers** (Focus, Workout, Silence, Walk, Custom). They keep the screen on and survive closing the app.
- 🌬️ **Guided breathing** (Box, 4-7-8, Calm) with an animated orb.
- 🛡️ **Distraction shield.** Tap it every time you say "no" to a distraction.
- 📔 **Journal:** gratitude, lessons learned, a daily prompt, plan for tomorrow, mood, and history.
- 📊 **Progress:** 30-day grid, last 7 days, an 18-week heatmap, habit strength and per-day details.
- **Tools check off habits for you.** For example, a 10-min workout timer checks #5, breathing checks #18, 3 gratitudes check #15 and a 25-word journal checks #17.
- A soft, minimal look: light DM Sans text, Instrument Serif headings, pastel accents. Dark, warm-light and auto themes, 5 accent colours, sounds, vibration and gentle animations.
- Add, edit or hide habits. Export and import a backup (.json).

## Get the APK on your phone

The app is static files (`index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `icons/`). It must be hosted on **HTTPS** before you can turn it into an APK.

### 1. Host it (pick one)
- **GitHub Pages:** merge to `main`, then go to **Settings → Pages → Source: GitHub Actions**. The included workflow deploys it to `https://<user>.github.io/<repo>/`. (Pages on a private repo needs a paid GitHub plan. Otherwise make the repo public or use the next option.)
- **Netlify Drop:** open https://app.netlify.com/drop and drag the project folder in. You get an HTTPS URL instantly.

### 2. Make the APK
1. Open https://www.pwabuilder.com and paste your URL.
2. Click **Package for stores → Android → Generate**. Download the zip and install the `.apk` (allow "Install unknown apps").

Or, without an APK: open the URL in Chrome on Android and choose **⋮ → Add to Home screen / Install app**.

> Existing users keep all their history: #31 and #32 are added automatically, and a custom habit already using one of those numbers is moved to the next free number.

> Your data is stored on the device (localStorage). Use **Settings → Export backup** before uninstalling or switching phones.

## Develop locally
```bash
python3 -m http.server 8000   # then open http://localhost:8000
```
After changing files, bump `CACHE` in `sw.js` so installed apps pick up the update.

## Credits
Fonts: [DM Sans](https://fonts.google.com/specimen/DM+Sans) and [Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif), both SIL Open Font License, bundled in `fonts/` for offline use.
