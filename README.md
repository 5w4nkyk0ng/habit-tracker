# Habit Tracker

Keep up the habits you want and drop the ones you don't. Runs in the browser, needs no account, and nothing you enter leaves your device.

[Deutsche Version](README.de.md)

![Day view with categories, green positive habits and red bad habits](docs/today.png)

## What it does

- **Your own categories and habits.** Create, rename, reorder and delete them. Deleting can be undone for a few seconds.
- **Positive and bad habits.** Positive habits are green, tick them when you did them. Bad habits are red, tick them when you stayed away from them.
- **Daily progress.** `3/9 habits done`, with a bar that fills as you tick.
- **Fair counting.** Today stays open until the day is over. Only then does a missing tick count as not done or as a relapse. Past days can be filled in later.
- **Fixed days or a weekly goal.** Every day, only on the weekdays you choose, or a number of times per week on any days. A weekly goal is only missed once the week is over. Changing the plan later does not rewrite your history.
- **Statistics.** Success rate by week, month and year, positive and bad habits separately, calendar, current and longest streak per habit.
- **ADHD mode.** Optional, in the settings. Warm colors, 10 XP for every tick that fly into your level, a pixel XP bar, a loud full-screen level-up, and levels that take a little more each time.
- **Yours to adjust.** German and English, light and dark, week starting on Monday or Sunday.
- **Installable and offline.** Add it to your home screen and it works without a connection.

![Statistics with calendar](docs/statistics.png)

## Your data

Everything is stored in the local storage of your browser. Devices do not sync. Use **Settings → Export** for a backup and **Import** to move to another device.

Clearing the browser data deletes your habits. Safari can also remove the data of websites you have not opened for a while, so add the app to your home screen there and export a backup now and then.

## Run it

There is no build step and nothing to install.

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080>. Opening `index.html` directly does not work, because browsers block JavaScript modules on `file://`.

### Publish your own copy with GitHub Pages

1. Fork this repository or push it to your own.
2. Open **Settings → Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. After a moment the app is available at `https://<your-name>.github.io/<repository>/`.

## Change it

| File | Contents |
| --- | --- |
| `js/i18n.js` | All texts, the examples and the languages |
| `css/style.css` | Colors, sizes and motion, as variables at the top |
| `js/model.js` | Dates, schedules and statistics |
| `js/store.js` | Saving, undo, import |
| `js/today.js`, `js/stats.js`, `js/dialogs.js`, `js/xp.js` | The screens |

If you add a file, also add it to the list in `sw.js` so it works offline.

Run the tests with Node 20 or newer:

```bash
npm test
```

## License

[MIT](LICENSE). Included third-party work keeps its own license: [Preact](vendor/preact-LICENSE.txt) (MIT), [htm](vendor/htm-LICENSE.txt) (Apache 2.0), [Lucide icons](icons/lucide-LICENSE.txt) (ISC), [Instrument Sans](fonts/OFL.txt) (OFL 1.1).
