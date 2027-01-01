# Contributing

Thanks for wanting to help. Bug reports, translations and pull requests are all welcome.

## Reporting a bug

Open an [issue](https://github.com/Lanshuns/Ebutia/issues) with:

- Your browser and its version, and Ebutia's version (at the bottom of Settings)
- Your YouTube interface language
- What you did, what you expected, and what happened
- If you can, a diagnostics report: turn on "Collect error reports" under Advanced in Settings, reproduce the problem, then copy the text shown by **Send report**

## Before you write code

- Run the tests and build both browsers before opening a pull request: `npm test && npm run build:all`
- Run `npx tsc --noEmit --noUnusedLocals --noUnusedParameters -p .` too, the checks on GitHub do
- No comments in code
- English and Arabic strings in `_locales/` stay at full key parity
- Layout CSS uses logical properties, and colours come from the tokens in `src/styles/tokens.css`
- Nothing may add idle cost on YouTube pages: the content script runs on every page you open there

## Where things are

| Folder | Role |
|---|---|
| `src/content/` | Everything on YouTube: the panel, the buttons, reading the video |
| `src/background/` | Saves summaries, runs Gemini's jobs, reads YouTube's page data |
| `src/hidden/` | The hidden page that holds Gemini |
| `src/chatbot/` | Runs inside a chatbot's page: sends the prompt and reads the answer |
| `src/popup/` | The popup, in React |
| `src/allow/` | The small window that asks for access to one chatbot site |
| `src/lib/` | Shared code. Messages between the parts are typed in `messages.ts` |
| `config.json` | The selectors for YouTube and each chatbot; start here when a site changes its page |

Keep a pull request to one change, and say how you verified it in a real browser.

## Licensing of contributions

Ebutia is licensed under the GPL-3.0. By submitting a contribution you agree that it is licensed under the GPL-3.0, and you also grant the maintainer a perpetual, irrevocable, worldwide license to distribute your contribution under other license terms. This keeps future licensing options open for the project, for example if a paid edition is ever offered. If you do not agree, please say so in your pull request before it is merged.
