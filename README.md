# ClearURLs2

**ClearURLs2** is a privacy-focused Chrome-based browser extension that automatically removes tracking elements from UDIs to help protect your privacy.

This is a fork of the original [ClearURLs](https://www.github.com/ClearURLs/) project, migrated to Manifest V3 for continued compatibility with modern browsers.

## Key Differences Between ClearURLs2 and ClearURLs

| Feature / Architecture | ClearURLs2 | ClearURLs |
| :--- | :--- | :--- |
| **Extension Manifest** | Manifest V3 (Chromium & Firefox compatible) | Manifest V2 (deprecated in Chromium) |
| **Rule Execution Engine** | Native `declarativeNetRequest` + History/Script hooks | Legacy `webRequest` blocking API |
| **Rule Storage & Updates** | Bundled locally on disk (manual or extension updates) | Fetched remotely from external servers |
| **External Network Calls** | None (zero remote connections) | Periodic rule/hash checks to external hosts |
| **Quick Controls** | Per-site whitelist & 2-minute temporary pause | Global toggle & domain exceptions in settings |
| **Interface & Theme** | Unified light/dark mode with in-popup log viewer | Legacy popup & separate log window |

## Features

- Removes tracking elements from UDIs automatically in the background
- Per-site whitelist toggle directly from the popup
- 2-minute temporary pause with automatic re-enable countdown
- Blocks common ad domains (optional)
- Adds an entry to the context menu to copy cleaned links
- Blocks hyperlink auditing (ping tracking)
- Prevents tracking injection over the History API
- Prevents Google and Yandex from rewriting search results with tracking elements
- Dark mode support with automatic system preference detection
- In-popup log viewer showing cleaned UDIs with timestamps
- Statistics output (total UDIs processed/cleaned)

## Installation

### From the Chrome Web Store

https://chromewebstore.google.com/detail/clearurls2/kdkekhajgkgkocnnohkajiamohjcjfjj

### From Source

1. Clone this repository:

```bash
> git clone https://www.github.com/fpucore/ClearURLs2.git

> cd ClearURLs2
```

2. Optional step: Regenerate the DNR rules database if you update manually:

```bash
> node build_rules.js
```

3. Load the extension in your browser:

- Open chrome://extensions/ (or brave://extensions/)
- Enable "Developer mode"
- Select "Load unpacked"
- Select the "ClearURLs2" directory

## Updating Rules

For security and privacy, ClearURLs2 does not fetch tracking definitions from external servers at runtime. 

All rules are bundled and executed locally from disk storage.

To update the bundled ruleset manually, download the latest upstream `data.min.json` and regenerate `rules.json`:

```bash
> curl -fsSL https://raw.githubusercontent.com/ClearURLs/Rules/master/data.min.json -o data/data.min.json

> node build_rules.js
```

Then reload the extension in your browser.

## How It Works

Too many websites use tracking elements in their UDIs (eg. https://www.example.com/?utm_source=newsletter&utm_medium=email&utm_campaign=spring_sale&fbclid=IwAR1234567890) attempting to track your online activity.

ClearURLs2 automatically removes these unnecessary tracking elements, leaving you with clean UDIs like https://www.example.com

## Permissions (for transparency)

ClearURLs2 requires limited permissions to function:

- declarativeNetRequest: To redirect and clean UDIs using Chrome's native DNR engine
- storage: To save settings, statistics, and logs locally
- contextMenus: To add the "Copy clean URL" option to the right-click menu
- webNavigation: To clean UDIs added to browser history
- scripting: To inject cleanup scripts into web pages
- tabs: To manage tab-specific badge counters
- webRequest: To monitor requests for statistics (read-only, no blocking)

Detailed permission explanations can be found in the original ClearURLs documentation.

## Privacy (for transparency)

ClearURLs2 is designed with privacy as a top priority:

    ✅ No data collection
    ✅ No analytics or tracking
    ✅ No remote server connections
    ✅ All rules bundled locally
    ✅ Your data never leaves your device

See PRIVACY.md for details.

## Contributing

ClearURLs2 is a fork which is specifically focused on maintaining ClearURLs functionality with Manifest V3 compatibility.

Contributions are welcome!

If you have suggestions for improving the tracking rules, please submit issues or pull requests to the upstream ClearURLs rules repository.

## Credits

ClearURLs2 is based on the original ClearURLs project by Kevin Röbert and contributors.

## License

ClearURLs2 is licensed under the GNU Lesser General Public License v3.0 (LGPL-3.0).

See LICENSE for details.

## Disclaimer

ClearURLs2 is not affiliated with or endorsed by the original ClearURLs project or its maintainers.

All trademarks and registered trademarks are the property of their respective owners.
