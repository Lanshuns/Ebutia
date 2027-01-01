<h1><picture>
  <source media="(max-width: 767px)" srcset="https://raw.githubusercontent.com/Lanshuns/ebutia/main/assets/images/logo-small.png 3x">
  <source media="(min-width: 1280px)" srcset="https://raw.githubusercontent.com/Lanshuns/ebutia/main/assets/images/logo-wide.png 2x">
  <source media="(min-width: 768px)" srcset="https://raw.githubusercontent.com/Lanshuns/ebutia/main/assets/images/logo-256.png 2x">
  <img src="https://raw.githubusercontent.com/Lanshuns/ebutia/main/public/icons/ebutia-128.png" alt="Ebutia logo" align="left">
</picture>Ebutia</h1>

<p><b>Know what a YouTube video says before you open it.</b><br>
Summary, chapters, transcript and answers in one panel, with no account and no API key.</p>

<br clear="left">

<p align="center">
  <a href="https://chromewebstore.google.com/detail/ebutia/hkddfhfjnkcjmonhgalhnklgldhlhabm"><picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Lanshuns/ebutia/store-cards/chromium-dark.svg">
    <img src="https://raw.githubusercontent.com/Lanshuns/ebutia/store-cards/chromium-light.svg" alt="Add Ebutia to Chrome, Edge, Brave and other Chromium browsers from the Chrome Web Store" width="380">
  </picture></a>
  <a href="https://addons.mozilla.org/en-US/firefox/addon/ebutia/"><picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Lanshuns/ebutia/store-cards/firefox-dark.svg">
    <img src="https://raw.githubusercontent.com/Lanshuns/ebutia/store-cards/firefox-light.svg" alt="Add Ebutia to Firefox, LibreWolf, Zen and other Firefox-based browsers from Firefox Add-ons" width="380">
  </picture></a>
</p>

https://github.com/user-attachments/assets/852bee9f-25db-4eac-97b3-f93286c31375

## What is Ebutia?

Ebutia is a browser extension that tells you what a YouTube video says. Press its icon on any thumbnail and read a short overview before you open the video. On the video's page, one panel beside the player holds the summary, the chapters, the transcript and your questions.

It is free, needs no account and no API key, and works in Chrome and Firefox, in English and Arabic.

## What you can do

<p align="center">
  <img src="assets/listing/screenshot-1-thumbnail.png" alt="A video summarized from its thumbnail" width="32%">
  <img src="assets/listing/screenshot-4-one-place.png" alt="Summary, chapters and transcript in one panel" width="32%">
  <img src="assets/listing/screenshot-3-ask.png" alt="A question about the video, answered in the panel" width="32%">
</p>

- **Decide before you watch:** a short overview from any thumbnail, on the home feed, in search or on a channel page
- **Read instead of scrubbing:** every point in the summary has its minute, and pressing it jumps there
- **Ask the video:** follow-up questions in the language you ask in, or what viewers say in the comments
- **Find the part you need:** chapters for videos that have none, and a transcript you can search and copy
- **Set it once per channel:** a prompt or a language that applies to every video from that channel
- **Keep what you read:** summaries and questions are saved on your device, searchable, and exported as Markdown
- **Take it further:** continue the conversation in Gemini, ChatGPT, Claude, Grok, Perplexity or Mistral

## How it works

YouTube already has an AI that can summarize a video and answer questions about it. Ebutia asks that same AI, through the YouTube session you are already signed in to, and shows the answer in its own panel.

When YouTube has nothing for a video, Gemini writes the summary instead. It runs in the background, with no Gemini account and no extra tab, and Ebutia asks before using it unless you choose otherwise.

Ebutia has no server of its own, so there is nothing between you and those two services.

## Privacy
- Talks to YouTube, to the chatbot that answers you, and to ebutia.com only for its own pages and the reports you send
- Your summaries and settings stay on your device, with no account, analytics or tracking
- Reads your YouTube session only to sign requests to YouTube, and never stores it
- Open source, so every claim here can be checked

Read the full [privacy policy](PRIVACY.md) for what is stored and why each permission is needed.

## Install

Get it from the [Chrome Web Store](https://chromewebstore.google.com/detail/ebutia/hkddfhfjnkcjmonhgalhnklgldhlhabm) or [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/ebutia/). The store version updates itself.

<details>
<summary>Install without a store</summary>

**Chrome, Edge, Brave and other Chromium browsers**
1. Download `chrome-vX.Y.Z.zip` from the latest [release](https://github.com/Lanshuns/ebutia/releases) and unzip it
2. Open your extensions page (`chrome://extensions`, or `edge://extensions` in Edge) and turn on **Developer mode**
3. Click **Load unpacked** and pick the unzipped folder

A build loaded this way doesn't update itself, so check Releases for new versions.

**Firefox**
1. Download the [latest signed file](https://addons.mozilla.org/firefox/downloads/latest/ebutia/latest.xpi) from Mozilla
2. Open `about:addons`, click the gear icon and choose **Install Add-on From File...**
3. Pick the downloaded file

</details>

## Build it yourself

Requires Node.js 22.18 or newer.

```bash
git clone https://github.com/Lanshuns/ebutia.git
cd ebutia
npm ci
npm run dev            # Chrome, watches into dist_chrome/
npm run dev:firefox    # Firefox, watches into dist_firefox/
npm test               # unit tests
npm run build          # Chrome production build
npm run build:firefox  # Firefox production build
```

Load `dist_chrome/` with "Load unpacked" in `chrome://extensions/`, or load `dist_firefox/manifest.json` from `about:debugging` > This Firefox > "Load Temporary Add-on".

Want to help? Read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## Support the project

- **Star the repository** on GitHub, it helps others discover the project
- **Leave a review** on the [Chrome Web Store](https://chromewebstore.google.com/detail/ebutia/hkddfhfjnkcjmonhgalhnklgldhlhabm/reviews) or [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/ebutia/reviews/), it makes a big difference
- **Take part:** report a bug, suggest an idea or open a pull request, every contribution moves the project forward. Start with [CONTRIBUTING.md](CONTRIBUTING.md)

## License

Ebutia is licensed under the [GNU General Public License v3.0](LICENSE).

The bundled fonts, Geist, Bricolage Grotesque and IBM Plex Sans Arabic, are under the SIL Open Font License; their licenses are in `public/fonts/`. YouTube is a trademark of Google LLC, and the chatbot names and icons belong to their owners; they are used only to name the services Ebutia works with. Ebutia is not affiliated with or endorsed by any of them.
