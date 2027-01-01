<h1><picture>
  <source media="(max-width: 767px)" srcset="https://raw.githubusercontent.com/Lanshuns/ebutia/main/assets/images/logo-small.png 3x">
  <source media="(min-width: 1280px)" srcset="https://raw.githubusercontent.com/Lanshuns/ebutia/main/assets/images/logo-wide.png 2x">
  <source media="(min-width: 768px)" srcset="https://raw.githubusercontent.com/Lanshuns/ebutia/main/assets/images/logo-256.png 2x">
  <img src="https://raw.githubusercontent.com/Lanshuns/ebutia/main/public/icons/ebutia-128.png" alt="Ebutia logo" align="left">
</picture>Ebutia</h1>

<p>Everything about a <b>YouTube</b> video, in one place.<br>
Summary, chapters, transcript and answers, beside the video or before you open it.</p>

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

<p align="center">
<a href="#why-ebutia">Why&nbsp;Ebutia?</a>&nbsp;&nbsp;&bull;&nbsp; <a href="#features">Features</a>&nbsp;&nbsp;&bull;&nbsp; <a href="#privacy">Privacy</a>&nbsp;&nbsp;&bull;&nbsp; <a href="#install-manually">Install</a>&nbsp;&nbsp;&bull;&nbsp; <a href="#development">Development</a>&nbsp;&nbsp;&bull;&nbsp; <a href="#support-the-project">Support</a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/Lanshuns/ebutia/main/assets/banner.webp" alt="Ebutia: a video summarized from its thumbnail on YouTube" width="720">
</p>

# Why Ebutia?

YouTube already has an AI that can summarize a video and answer questions about it, but it sits behind a button on each watch page. The chapters are in one list, the transcript in another, and none of it helps you decide what to open.

Ebutia puts all of it in one panel. Press its icon on any thumbnail and read what the video says before you open it. On the video's page, the summary, chapters, transcript and your questions stay beside the player. It uses YouTube's own AI through the session you are already signed in to, and Gemini, without an account, when YouTube has nothing for a video. There is no API key and no Ebutia account.

# Features
- **Summaries from any thumbnail:** on the home feed, in search or on a channel page, without opening the video
- **One panel for the whole video:** summary, chapters, transcript and questions, beside the player
- **Every point has its minute:** press it to jump there
- **Ask anything:** follow-up questions, in the language you ask in, or what viewers say in the comments
- **Chapters for videos that have none:** made by YouTube's AI, or by Gemini
- **Rules per channel:** a prompt or a language that applies to every video from a channel
- **Works when YouTube's AI doesn't:** Gemini takes over in the background, with no account and no extra tab
- **Continue anywhere:** take the conversation to Gemini, ChatGPT, Claude, Grok, Perplexity or Mistral
- **Saved on your device:** searchable summaries with your questions, exported as Markdown
- **English and Arabic**, light and dark
- **And more on the way**

# Privacy
- Talks to YouTube, to the chatbot that answers you, and to ebutia.com only for its own pages and the reports you send
- Your summaries and settings stay on your device, with no account, analytics or tracking
- Reads your YouTube session only to sign requests to YouTube, and never stores it
- Open source, so every claim here can be checked

Read the full [privacy policy](PRIVACY.md) for what is stored and why each permission is needed.

# Install manually

Every [release](https://github.com/Lanshuns/ebutia/releases) on GitHub includes both builds, if you'd rather not use a store or need a specific version.

**Chrome, Edge, Brave and other Chromium browsers**
1. Download `chrome-vX.Y.Z.zip` from the release and unzip it
2. Open your extensions page (`chrome://extensions`, or `edge://extensions` in Edge) and turn on **Developer mode**
3. Click **Load unpacked** and pick the unzipped folder

A build loaded this way doesn't update itself, so check Releases for new versions.

**Firefox**
1. Download the [latest signed file](https://addons.mozilla.org/firefox/downloads/latest/ebutia/latest.xpi) from Mozilla
2. Open `about:addons`, click the gear icon and choose **Install Add-on From File...**
3. Pick the downloaded file

# Development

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

# Support the project

- **Star the repository** on GitHub, it helps others discover the project
- **Leave a review** on the [Chrome Web Store](https://chromewebstore.google.com/detail/ebutia/hkddfhfjnkcjmonhgalhnklgldhlhabm/reviews) or [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/ebutia/reviews/), it makes a big difference

# License

Ebutia is licensed under the [GNU General Public License v3.0](LICENSE).

The bundled fonts, Geist, Bricolage Grotesque and IBM Plex Sans Arabic, are under the SIL Open Font License; their licenses are in `public/fonts/`. YouTube is a trademark of Google LLC, and the chatbot names and icons belong to their owners; they are used only to name the services Ebutia works with. Ebutia is not affiliated with or endorsed by any of them.
