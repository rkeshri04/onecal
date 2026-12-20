<div align="center">

<img src="public/icon.svg" width="72" alt="">

# OneCal

**Open it and see what's happening today.**

[**onecal-lake.vercel.app**](https://onecal-lake.vercel.app)

Sports, economic releases, rocket launches, F1 and earnings on one page, with the big things on top.

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Astro](https://img.shields.io/badge/built_with-Astro-ff5d01)
![Preact](https://img.shields.io/badge/UI-Preact-673ab8)
![Node](https://img.shields.io/badge/node-%E2%89%A5_22.18-339933)

<br>

<img src="docs/images/phones.png" width="900" alt="OneCal on a phone in light mode, in dark mode, and with the menu for one game open">

</div>

## Why

Finding out what's on today usually means checking a sports app, a launch tracker, an economic calendar and an earnings site. OneCal puts them on one page in your own time zone. There's no account and nothing to set up.

## Features

- **A one-sentence summary of the day**, followed by a timeline that starts at the current time.
- **Ranking by importance.** A playoff game or a Fed decision gets a large row. Minor games are grouped together.
- **Live scores** for NFL, college football, NBA, MLB, NHL, Premier League and Champions League games.
- **Your interests.** Follow a team, ask for more or less of something, or mute a category. These choices stay in your browser.
- **Calendar feeds.** Subscribe to a category or league from Apple Calendar, Google Calendar or anything else that reads ICS.
- **Works offline** and can be added to your home screen.
- **A link for every day**, such as `/2027-03-14`.
- **Light and dark**, following your device.
- **Small.** About 25 KB of JavaScript, gzipped.

## Tablet and desktop

The phone layout came first. Wider screens get the same page with more room, including a ruler for the whole day and a countdown to the next big event.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/desktop-dark.png">
  <img src="docs/images/desktop-light.png" alt="OneCal on a desktop screen, with an hour ruler, the day's summary and the timeline">
</picture>

On a keyboard:

| Key | Action |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> | Previous or next day |
| <kbd>J</kbd> <kbd>K</kbd> | Move between events |
| <kbd>Enter</kbd> | Open the menu for an event |
| <kbd>T</kbd> | Jump to now |

## Run it locally

You need [Node](https://nodejs.org) 22.18 or newer and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm fetch-events   # downloads the current schedules
pnpm dev
```

Then open the address shown in the terminal. It also works from a phone on the same network.

To try the page without downloading anything, add `?fixture=quiet`, `?fixture=normal` or `?fixture=insane` to the address. These load made-up days with few, some or lots of events.

| Command | What it does |
|---|---|
| `pnpm build` | Builds the site into `dist/` |
| `pnpm preview` | Serves the built site |
| `pnpm check` | Checks types |
| `pnpm test` | Runs the tests |
| `pnpm check-health` | Reports sources that failed or changed sharply in the last fetch |

## How it works

```mermaid
flowchart LR
  A[Public sources] --> B[One adapter per source]
  B --> C[Shared event format]
  C --> D[Static site]
  C --> E[ICS calendar feeds]
  D --> F[Your browser]
```

A scheduled job reads each source and converts the results into one event format. The site and the calendar feeds are built from that. If a source fails, OneCal keeps its last good data and says that it's out of date.

All times are stored in UTC. Your browser converts them to local time and applies your interests.

## Data sources

| Events | Source |
|---|---|
| NFL, college football, NBA, MLB, NHL, Premier League, Champions League | ESPN (unofficial API) |
| Tour de France, Giro d'Italia, Vuelta a España | Wikipedia |
| Formula 1 | [Jolpica](https://github.com/jolpica/jolpica-f1) |
| Rocket launches | [Launch Library 2](https://thespacedevs.com/llapi) |
| Jobs, inflation, GDP, retail and other releases | BLS, BEA and the US Census Bureau |
| Fed meetings | Federal Reserve |
| Earnings, for companies worth $50B or more | Nasdaq (unofficial API) |

The unofficial APIs can change without warning. Check each source's terms before running your own copy.

## Deploying

OneCal runs on Vercel. The site is built on your computer or in GitHub Actions, where the fetched data is, and then uploaded.

```sh
npx vercel login
npx vercel link
pnpm fetch-events
npx vercel pull --yes --environment=production
npx vercel build --prod
npx vercel deploy --prebuilt --prod
```

To keep the data fresh, add `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` as repository secrets on GitHub. The [included workflow](.github/workflows/fetch.yml) then fetches and deploys every three hours, and on every push to `main`. The two IDs are in `.vercel/project.json` after `vercel link`.

All of these settings are optional:

| Name | Used for |
|---|---|
| `SITE_URL` | The public address used in link previews, if yours isn't `onecal-lake.vercel.app` |
| `ONECAL_CONTACT` | A contact address sent to BLS, which asks automated clients for one |
| `CF_BEACON_TOKEN` | Cloudflare Web Analytics. In a local build, set `PUBLIC_CF_BEACON_TOKEN` |

Cloudflare Pages also works, using the function in `functions/`.

## Privacy

Your interests are saved in your browser's local storage and are never sent anywhere. Page views are only counted if whoever runs the site adds an analytics token.

## Contributing

New sources are very welcome. Each one is a single small file, and [CONTRIBUTING.md](CONTRIBUTING.md) walks through adding it.

## License

[MIT](LICENSE)
