# 🔍 Homoglyph Detector Chrome Extension

[![Version](https://img.shields.io/badge/version-1.1.0-blue.svg)](https://github.com/pOH7/homoglyph-detector-extension/releases/tag/v1.1.0)
[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Available-brightgreen.svg)](https://chromewebstore.google.com/detail/homoglyph-detector/lebfojooofeohniapabcoaoclidhhelb)
[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)

A Chrome extension that highlights Unicode lookalikes (homoglyphs) and unusual invisible variation selectors in web pages, including displayed source code.

## What are Homoglyphs?

Homoglyphs are characters that look visually identical or very similar but have different Unicode code points. For example:

- Latin "a" (U+0061) vs Cyrillic "а" (U+0430) 
- Latin "s" (U+0073) vs Cyrillic "ѕ" (U+0455)
- Latin "master" vs "maѕter" (with Cyrillic ѕ)

These can be used in:
- Phishing domain names (e.g., аpple.com instead of apple.com)
- Deceptive text content
- Social engineering attacks

## Features

- 🔍 **Real-time Detection**: Automatically scans web pages for suspicious Unicode characters
- 🎯 **Visual Highlighting**: Highlights suspicious characters with yellow background and red underline
- 📊 **Detailed Analysis**: Shows Unicode code points, script origins, and character information
- 🚨 **Badge Notifications**: Displays count of suspicious characters in extension badge
- ⚙️ **Easy Controls**: Enable/disable detection and manual scanning
- 🧪 **Test Examples**: Built-in test page with common homoglyph examples
- 🏪 **Chrome Web Store**: [Available for easy installation](https://chromewebstore.google.com/detail/homoglyph-detector/lebfojooofeohniapabcoaoclidhhelb)

## Installation

### From Chrome Web Store (Recommended)

[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Available-brightgreen?style=for-the-badge&logo=googlechrome)](https://chromewebstore.google.com/detail/homoglyph-detector/lebfojooofeohniapabcoaoclidhhelb)

**Install directly from the Chrome Web Store:** [Homoglyph Detector](https://chromewebstore.google.com/detail/homoglyph-detector/lebfojooofeohniapabcoaoclidhhelb)

1. Visit the [Chrome Web Store listing](https://chromewebstore.google.com/detail/homoglyph-detector/lebfojooofeohniapabcoaoclidhhelb)
2. Click "Add to Chrome" 
3. Confirm by clicking "Add extension"
4. The extension icon will appear in your toolbar

### From Source (Development)

1. Download or clone this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension folder
5. The extension icon should appear in your toolbar

## Usage

1. **Install**: Get the extension from the [Chrome Web Store](https://chromewebstore.google.com/detail/homoglyph-detector/lebfojooofeohniapabcoaoclidhhelb) (recommended) or load from source
2. **Automatic Scanning**: The extension automatically scans pages when loaded
3. **Manual Control**: Click the extension icon to open the popup
4. **Toggle Detection**: Use the switch in the popup to enable/disable scanning
5. **View Results**: Suspicious characters are highlighted in yellow with red underlines
6. **Get Details**: Hover over highlighted characters to see detailed information
7. **Badge Counter**: The extension badge shows the number of suspicious characters found

### Reviewing invisible Unicode

Variation selector detection requires version 1.1.0 or later. If the store still lists an earlier version, download the [GitHub release](https://github.com/pOH7/homoglyph-detector-extension/releases/latest) and load it unpacked.

Some [GlassWorm variants](https://attack.mitre.org/software/S9010/) hide data in apparently empty strings. [Nikkei xTECH](https://xtech.nikkei.com/atcl/nxt/column/18/00989/040100204/) describes how these strings can pass unnoticed during code review. The detector checks both [Unicode variation selector blocks](https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-23/#G19053), U+FE00–U+FE0F and U+E0100–U+E01EF.

- A red `VS × 4` marks four consecutive selectors in one text node. A single unexpected selector shows its code point. Hover for a preview of up to six code points. The badge counts each flagged character.
- The popup shows how many selectors were flagged out of all selectors found. **Find next** cycles through visible markers. **Show all selectors** also marks common variants in blue on this page without raising the badge count.
- By default a single U+FE0E or U+FE0F after an emoji base, or U+FE00–U+FE02 or U+E0100–U+E01EF after an ideograph, counts as a common variant. This is a context heuristic. The detector always flags consecutive selectors within a text node.

**Review flagged text before copying or running it.** The labels are visual aids. Copying the original text retains the invisible characters. The extension never decodes or runs the hidden data. A match alone cannot establish that a file is malicious.

The extension checks text nodes in the current page, skipping scripts, styles and editable fields. It cannot inspect unloaded repository files, local dependencies or downloads.

### Checking a local dependency directory

To list files containing any of the 256 selectors, run one of these commands from the project root. Adjust `node_modules/` to the directory you want to inspect. Both commands include common emoji and ideographic variants.

```sh
# GNU grep with PCRE in a UTF-8 locale (use ggrep on macOS with GNU grep installed)
grep -rlP '[\x{E0100}-\x{E01EF}\x{FE00}-\x{FE0F}]' node_modules/

# ripgrep, including hidden and ignored files
rg --hidden --no-ignore -l '[\x{E0100}-\x{E01EF}\x{FE00}-\x{FE0F}]' node_modules/
```

## File Structure

```
homoglyph-detector-extension/
├── 📁 Extension Files
│   ├── manifest.json              # Extension manifest (Manifest V3)
│   ├── homoglyph-detector.js      # Core detection library
│   ├── content.js                 # Content script for page scanning
│   ├── background.js              # Background service worker
│   ├── popup.html                 # Extension popup interface
│   ├── popup.js                   # Popup functionality
│   ├── styles.css                 # Highlighting styles
│   ├── icon16.png                 # Extension icons (16x16, 48x48, 128x128)
│   ├── icon48.png
│   ├── icon128.png
│   └── create-icons.html          # Icon generation utility
│
├── 📁 Documentation (GitHub Pages)
│   ├── docs/
│   │   ├── index.html             # Project homepage
│   │   ├── test.html              # Interactive test page
│   │   └── about.html             # Detailed documentation
│
├── 📁 CI/CD & Configuration
│   ├── .github/workflows/ci.yml   # GitHub Actions pipeline
│   ├── .gitignore                 # Git ignore patterns
│   ├── CLAUDE.md                  # Claude Code guidance
│   └── README.md                  # This file
```

## Technical Details

### Detection Capabilities

The extension detects:

- **Cyrillic Lookalikes**: а, с, е, о, р, ѕ, etc.
- **Greek Lookalikes**: α, ε, ο, ρ, etc.  
- **Mathematical Unicode**: 𝐀, 𝟏, 𝟐, 𝟑, etc.
- **Mixed Script Usage**: Text containing multiple Unicode scripts
- **Unusual Unicode Blocks**: Characters from suspicious Unicode ranges

### Performance

- Changes within a 500 ms window share a scan, even when the page updates continuously
- Minimal impact on page loading performance
- Uses mutation observers for dynamic content
- Optimized text node traversal

### Privacy

- All processing happens locally in your browser
- No data is sent to external servers
- Settings stored locally using Chrome storage API
- No tracking or analytics

## Examples

The extension will highlight these suspicious characters:

| Normal | Suspicious | Script | Unicode |
|--------|------------|--------|---------|
| master | ma**ѕ**ter | Cyrillic ѕ | U+0455 |
| apple | **А**pple | Cyrillic А | U+0410 |
| google | g**о**gle | Cyrillic о | U+043E |
| paypal | **р**aypal | Cyrillic р | U+0440 |

## Testing

1. Click the extension icon
2. Click "Open Test Page" to open the [GitHub Pages test page](https://poh7.github.io/homoglyph-detector-extension/test.html) with various homoglyphs
3. Enable detection and click "Scan Current Page"
4. In [the local test fixture](docs/test.html), expect 5 of 7 selectors flagged across two red markers. Choose "Show all selectors" for two additional blue markers. Clearing highlights should restore the original text.

**Live Demo Pages:**
- 🏠 [Project Homepage](https://poh7.github.io/homoglyph-detector-extension/) - Overview and features
- 🧪 [Test Page](https://poh7.github.io/homoglyph-detector-extension/test.html) - Try the detector
- 📖 [About Page](https://poh7.github.io/homoglyph-detector-extension/about.html) - Detailed documentation

## Development

### Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/pOH7/homoglyph-detector-extension.git
   cd homoglyph-detector-extension
   ```

2. **Load in Chrome**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the project folder

3. **Development Workflow**
   - Make changes to the extension files
   - Click the reload button in `chrome://extensions/` to update
   - Test using the [test page](https://poh7.github.io/homoglyph-detector-extension/test.html)

### Building & CI/CD

- **No build process required** - This is a vanilla JavaScript extension
- **GitHub Actions** automatically:
  - Validates code on every push/PR
  - Runs security scans
  - Deploys documentation to GitHub Pages
  - Creates release packages when tagged

### Testing

1. **Manual Testing**
   - Load the extension in developer mode
   - Open the [test page](https://poh7.github.io/homoglyph-detector-extension/test.html) via popup or directly
   - Enable detection and click "Scan Current Page"
   - Check console for debugging information

2. **Automated Testing**
   - Run `node --test` with Node.js 18 or newer. No packages need to be installed.
   - GitHub Actions runs validation on every commit
   - Includes manifest validation, JavaScript syntax checking, and security scans

### Contributing

Contributions welcome! Areas for improvement:

- Additional Unicode script detection
- Better performance optimization
- Enhanced UI/UX
- More comprehensive homoglyph database
- Whitelist/blacklist functionality

## Chrome Web Store

**🏪 Official Extension Listing**: [Homoglyph Detector on Chrome Web Store](https://chromewebstore.google.com/detail/homoglyph-detector/lebfojooofeohniapabcoaoclidhhelb)

- **Category**: Productivity & Security Tools
- **Permissions**: Minimal (activeTab, storage only)
- **Privacy**: No data collection, all processing local
- **Updates**: Automatic through Chrome Web Store

For support, reviews, and ratings, visit the official Chrome Web Store listing.

## Browser Compatibility

- Chrome 88+ (Manifest V3)
- Chromium-based browsers (Edge, Brave, etc.)

## License

This project is licensed under the Apache License 2.0 - see the [LICENSE](LICENSE) file for details.

```
Copyright 2025 pOH7

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

## Security Note

This extension is designed to help detect potential security threats, but it should not be your only line of defense. Always verify suspicious content through multiple means and keep your security practices up to date.
