# Changelog

## 3.1.0

### Added
- **Summary detail** - choose Brief, Standard or Detailed in Settings, or write your own prompt there. Summaries from thumbnails stay short
- **Skip music** - Ebutia no longer opens by itself or auto-summarizes on music videos; its buttons still work there, and Settings has the switch
- **Full summary after an overview** - a summary made from a thumbnail says so on the video's page and offers the full one with times
- **Don't show again** - on the note that says Gemini is used because YouTube's AI has nothing for a video

### Changed
- **Fewer permissions** - Ebutia asks for YouTube and Gemini only. ChatGPT, Claude, Grok, Perplexity and Mistral are asked for one at a time, the first time you continue a chat there
- **Thumbnail summaries** - shorter: the main point and two short paragraphs
- **Closing the panel** - shows the comments beside the video instead of more videos
- **Settings** - "Side panel starts on" comes first, with the switches under it
- **What's new** - the popup lists every change of every release, newest first

### Removed
- **Keyboard shortcut** - Alt+Shift+S is gone; the buttons on the video and its thumbnail do the same

### Fixed
- **Fullscreen** - the panel no longer stays over a fullscreen video
- **Overview note** - it now shows when you open a video straight from its thumbnail summary, without reloading the page

## 3.0.0

### Added
- **Everything in one place** - the summary, chapters, transcript and your questions share one panel beside the video, on both of YouTube's watch pages
- **Chapters** - YouTube's own, with pictures, or made by AI when a video has none
- **Transcript** - read, search and copy what is said, in any language the video has captions for
- **Gemini without an account** - when YouTube has no summary for a video, Gemini can write it in the background, with no extra tab
- **Overview from a thumbnail** - a few short paragraphs that tell you what a video says before you open it
- **What viewers say** - Gemini's summaries end with what the comments agree on and question
- **Beside every video** - Ebutia opens next to the video and sends nothing until you ask; choose something else in Settings
- **Auto-summarize** - summarize each video you open, if you turn it on
- **Move and resize** - put the panel anywhere on the page and pull its edges; it remembers
- **Mark as watched** - from the panel, without playing the video
- **Search everything** - your questions and their answers too, with Arabic words found however they are spelled
- **Export** - save all your summaries and questions as a Markdown file
- **Keyboard shortcut** - Alt+Shift+S summarizes the video you are watching
- **Videos without captions** - summarized from the title, description and comments, and the summary says so
- **Undo** - bring back a summary or a rule you just deleted
- **Open source** - the code is on GitHub under the GPL-3.0

### Changed
- **Summaries** - one sentence with the point, then key points, each with its minute
- **One summary per video** - summarizing again updates it and keeps your questions
- **Questions in any language** - ask in Arabic and the answer is in Arabic
- **A simpler popup** - summarize the open video, find old summaries, and one settings page
- **Lighter** - less than half the code on every YouTube page
- **Privacy** - your YouTube session is no longer saved with your chats, and error logging stays off until you turn it on

### Fixed
- **YouTube's AI** - works again after YouTube changed how its Ask feature is loaded
- **Long videos** - captions no longer freeze the page, and Gemini gets the whole video instead of its beginning
- **Lost summaries** - saving from two tabs at once keeps both, and starred ones stay when the list is full
- **Leaving a video** - the panel no longer follows you to other pages
- **Fullscreen and playlists** - buttons no longer stay on a fullscreen video or cover small thumbnails

## 2.0.1

### Added
- **Clickable links** - links inside summaries open in a new tab
- **Text size** - small, medium or large, from the button on the panel or a chat's menu
- **A short tour** - points out the panel's features the first time you use them

### Changed
- **Summaries in the sidebar** - open a video you already summarized and the summary docks itself
- **Messages** - confirmations show inside the summary panel, and every message follows your light or dark theme
- **Continue chat with** - choose what to send, the transcript or this conversation, and see each step as it happens

### Fixed
- **Sidebar docking** - works after browsing the home page
- **First install** - the extension opens in your browser's language

## 2.0.0

### Added
- **Summarize from a thumbnail** - hover any video or use the button on the video page, with no account with us and no API keys
- **Ask questions** - ask about a video without opening it, then keep asking follow-ups
- **Dashboard** - the time you saved, with charts by week, month and range
- **Chats** - every summary is saved as a chat you can reopen, search, favorite and continue later
- **Your prompts and rules** - a custom prompt, a summary language, or per-channel rules that apply automatically
- **Continue in another AI** - send any video to ChatGPT, Claude, Perplexity, Gemini, Grok or Mistral with the prompt filled in
- **Two languages** - English and Arabic, in light and dark, in Chrome and Firefox
