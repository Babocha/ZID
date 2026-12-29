![ZID: move forward every day with Mmi Lhaja](docs/en/banner.webp)

<p align="center"><b><a href="../../releases/latest">Download for Windows</a></b> &nbsp;·&nbsp; <a href="README.fr.md">Lire en français</a></p>

"ZID" means "keep going" in Darija, Moroccan Arabic. **Mmi Lhaja**, a little Moroccan grandma, tells you what to do now, reminds you, and congratulates you out loud when your day is done. She can be gentle, teasing or strict. You choose.

![The Today screen, with Mmi Lhaja](docs/en/today.webp)

## What ZID does

- **Today**: the next task, and nothing else to decide.
- **Schedule**: your week, your calendar and your typical week.
- **Challenges**: one challenge for the month, with a final goal.
- **Progress**: your streak and your results by category.
- **Notes**: sticky notes for your desktop, with reminders.
- **PC shutdown**: turn off or sleep at the time you want.

Turn these on if you want them:

- **Prayers**: times for your city, nearby mosques and the adhan.
- **Duas**: matched to the time of day.
- **Sadaqa and savings**: give a little, and put money aside for your projects.
- **Weight**: your curve, once a week.

## Screens

| Dark mode | Schedule |
|---|---|
| ![Dark mode](docs/en/dark.webp) | ![Schedule](docs/en/week.webp) |

| Progress | Notes |
|---|---|
| ![Progress](docs/en/progress.webp) | ![Notes](docs/en/notes.webp) |

| Prayers | Sadaqa and savings |
|---|---|
| ![Prayers](docs/en/prayers.webp) | ![Sadaqa and savings](docs/en/giving.webp) |

## Install (Windows 10 and 11)

1. Go to [**Releases**](../../releases/latest) and download `ZID-Installation-….exe`.
2. Open the file.
3. Windows may show a warning because the app isn't signed. Click **More info**, then **Run anyway**.

When a new version comes out, an **Update** button appears in ZID with what's new. Nothing is installed unless you click.

## Your data

Your tasks, notes and settings stay on your PC. No account, no ads, no tracking.

ZID uses the Internet only to:

- ask GitHub whether there is a new version, and download it if you click;
- run the Prayers module, if you turn it on: find your city and nearby mosques (OpenStreetMap), and download the adhan voice.

## For developers

You need [Node.js](https://nodejs.org) 22 or later.

```
npm install
npm start       # run the app
npm test        # run the tests
npm run dist    # build the Windows installer
```

ZID is built with Electron and plain JavaScript, no framework. The logic is in `src/core/`, the screens in `src/renderer/`. Code comments are in French.

An idea or a problem? Open an [issue](../../issues).

## Sources and licences

- The code is under the [MIT](LICENSE) licence.
- Mmi Lhaja (images, voice) and the logo are part of ZID's identity and are not covered by the MIT licence. Images made with Gemini, voice made with ElevenLabs.
- Duas: Hisn al-Muslim and the Quran. The French and English meanings are a help, not an official translation.
- Prayer times: [adhan-js](https://github.com/batoulapps/adhan-js) (MIT)
- Adhan voices: they come from the GitHub project [abodehq/Athan-MP3](https://github.com/abodehq/Athan-MP3), with thanks. ZID downloads them on demand.
- Places: © OpenStreetMap contributors
- Icons: Lucide (ISC). Font: Inter (OFL).
