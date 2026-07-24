# NoteFlix

Chrome extension for **timestamped YouTube notes**. Notes are stored locally in your browser.

## Features

- Floating panel on YouTube watch pages
- **Start typing on a line** → timestamp at that moment (Enter alone does not stamp)
- **Stamp** button → refresh timestamp for the line your cursor is on
- Click timestamps in the gutter to seek the video
- Extension popup: browse all videos, search notes, jump to timestamps, export JSON/Markdown

## Install (developer mode)

1. Open Chrome → `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `extension` folder in this repo

## Usage

1. Play any YouTube video
2. Use the NoteFlix panel (bottom-right)
3. Type notes; press **Enter** for a new timestamped line
4. Click **⏱ Stamp** to re-stamp the current line
5. Click the extension icon to open your library

## Privacy

All data stays in `chrome.storage.local` on your device. No servers.
