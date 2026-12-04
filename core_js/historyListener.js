/*
* ClearURLs2
* Copyright (c) 2026  Chris McGimpsey-Jones <chrisjones.unixmen@gmail.com>
* Copyright (c) 2017-2025  Kevin Röbert
*
* This program is free software: you can redistribute it and/or modify
* it under the terms of the GNU Lesser General Public License as published by
* the Free Software Foundation, either version 3 of the License, or
* (at your option) any later version.
*
* This program is distributed in the hope that it will be useful,
* but WITHOUT ANY WARRANTY; without even the implied warranty of
* MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
* GNU Lesser General Public License for more details.
*
* You should have received a copy of the GNU Lesser General Public License
* along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

/*jshint esversion: 6 */
/*
* This script is responsible for listen on history changes.
* This technique is often used to inject tracking code into the location bar,
* because all feature events will use the updated URL.
*/

function historyListenerStart() {
    if(storage.historyListenerEnabled) {
        browser.webNavigation.onHistoryStateUpdated.addListener(historyCleaner);
    }
}

function isUrlWhitelisted(rawUrl, whitelist) {
    if (!whitelist || typeof whitelist !== "object") return false;
    try {
        const hostname = new URL(rawUrl).hostname.toLowerCase();
        return Object.keys(whitelist).some((domain) => {
            const d = domain.toLowerCase();
            return hostname === d || hostname.endsWith("." + d);
        });
    } catch (e) {
        return false;
    }
}

/**
* Function that is triggered on history changes. Injects script into page
* to clean links that were pushed to the history stack with the
* history.replaceState method.
* @param  {state object} details The state object is a JavaScript object
* which is associated with the new history entry created by replaceState()
*/
function historyCleaner(details) {
    chrome.storage.local.get(["globalStatus", "localHostsSkipping", "whitelist"], (res) => {
        const isGlobalEnabled = typeof res.globalStatus === "boolean"
            ? res.globalStatus
            : (typeof storage !== "undefined" && storage.globalStatus);
        const skipLocal = typeof res.localHostsSkipping === "boolean"
            ? res.localHostsSkipping
            : (typeof storage !== "undefined" && storage.localHostsSkipping);

        if (typeof storage !== "undefined") {
            storage.globalStatus = Boolean(isGlobalEnabled);
            storage.localHostsSkipping = Boolean(skipLocal);
        }

        if (!isGlobalEnabled) return;
        if (isUrlWhitelisted(details.url, res.whitelist)) return;
        if (skipLocal && typeof isLocalHostUrl === "function" && isLocalHostUrl(details.url)) {
            return;
        }

        const urlBefore = details.url;
        const urlAfter = pureCleaning(details.url);

        if (urlBefore !== urlAfter) {
            browser.scripting.executeScript({
                target: { tabId: details.tabId, frameIds: [details.frameId] },
                func: (cleanUrl) => { history.replaceState(null, "", cleanUrl); },
                args: [urlAfter]
            }).then(() => {}, onError);
        }
    });
}
