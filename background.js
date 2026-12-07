/*
 ClearURLs2
 Copyright (c) 2026  Chris McGimpsey-Jones <chrisjones.unixmen@gmail.com>

 This program is free software: you can redistribute it and/or modify
 it under the terms of the GNU Lesser General Public License as published by
 the Free Software Foundation, either version 3 of the License, or
 (at your option) any later version.

 This program is distributed in the hope that it will be useful,
 but WITHOUT ANY WARRANTY; without even the implied warranty of
 MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 GNU Lesser General Public License for more details.

 You should have received a copy of the GNU Lesser General Public License
 along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

// background.js
importScripts(
  "browser-polyfill.js",
  "core_js/utils/Multimap.js",
  "core_js/utils/URLHashParams.js",
  "core_js/message_handler.js",
  "external_js/ip-range-check.js",
  "core_js/tools.js",
  "core_js/badgedHandler.js",
  "core_js/pureCleaning.js",
  "core_js/context_menu.js",
  "core_js/historyListener.js",
  "clearurls.js",
  "core_js/storage.js",
  "core_js/dnrTracker.js",
  "core_js/watchdog.js",
  "core_js/eTagFilter.js"
);

const PAUSE_ALARM_NAME = "clearurls_temp_pause";
const STATIC_RULESET_ID = "clearurls_rules";

async function setTemporaryPause(paused, durationMinutes = 2) {
  if (paused) {
    const resumeAt = Date.now() + durationMinutes * 60 * 1000;
    await browser.storage.local.set({
      globalStatus: false,
      tempPauseActive: true,
      tempPauseResumeAt: resumeAt
    });
    await browser.declarativeNetRequest.updateEnabledRulesets({
      disableRulesetIds: [STATIC_RULESET_ID]
    }).catch(() => {});
    await browser.alarms.create(PAUSE_ALARM_NAME, {
      delayInMinutes: durationMinutes
    });
  } else {
    await browser.alarms.clear(PAUSE_ALARM_NAME);
    await browser.storage.local.set({
      globalStatus: true,
      tempPauseActive: false,
      tempPauseResumeAt: null
    });
    await browser.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: [STATIC_RULESET_ID]
    }).catch(() => {});
  }
}

const WHITELIST_RESOURCE_TYPES = ["main_frame", "sub_frame"];

async function toggleDomainWhitelist(domain) {
  const { whitelist = {} } = await browser.storage.local.get("whitelist");

  if (whitelist[domain]) {
    const ruleIds = Array.isArray(whitelist[domain])
      ? whitelist[domain]
      : [whitelist[domain]];
    delete whitelist[domain];
    await browser.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ruleIds
    });
    await browser.storage.local.set({ whitelist });
    return false;
  } else {
    const existingRules = await browser.declarativeNetRequest.getDynamicRules();
    const maxId = existingRules.reduce((max, rule) => Math.max(max, rule.id), 900003);
    const reqRuleId = maxId + 1;
    const initRuleId = maxId + 2;

    await browser.declarativeNetRequest.updateDynamicRules({
      addRules: [
        {
          id: reqRuleId,
          priority: 10000,
          action: { type: "allow" },
          condition: {
            requestDomains: [domain],
            resourceTypes: WHITELIST_RESOURCE_TYPES
          }
        },
        {
          id: initRuleId,
          priority: 10000,
          action: { type: "allow" },
          condition: {
            initiatorDomains: [domain],
            resourceTypes: WHITELIST_RESOURCE_TYPES
          }
        }
      ]
    });

    whitelist[domain] = [reqRuleId, initRuleId];
    await browser.storage.local.set({ whitelist });
    return true;
  }
}

// Automatically re-enable when the 2-minute alarm fires
browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === PAUSE_ALARM_NAME) {
    setTemporaryPause(false);
  }
});

// Recover or finish an active 2-minute pause across browser restarts
browser.runtime.onStartup.addListener(async () => {
  const { tempPauseActive, tempPauseResumeAt } = await browser.storage.local.get([
    "tempPauseActive",
    "tempPauseResumeAt"
  ]);

  if (tempPauseActive && tempPauseResumeAt) {
    if (Date.now() >= tempPauseResumeAt) {
      await setTemporaryPause(false);
    } else {
      const remainingMinutes = (tempPauseResumeAt - Date.now()) / 60000;
      await browser.alarms.create(PAUSE_ALARM_NAME, {
        delayInMinutes: remainingMinutes
      });
    }
  }
});

// Handle popup actions for temporary pause and domain whitelist
browser.runtime.onMessage.addListener((message) => {
  if (!message || !message.action) return;

  if (message.action === "pauseForTwoMinutes") {
    return setTemporaryPause(true, 2).then(() => ({ success: true }));
  }

  if (message.action === "cancelTemporaryPause") {
    return setTemporaryPause(false).then(() => ({ success: true }));
  }

  if (message.action === "toggleWhitelist" && message.domain) {
    return toggleDomainWhitelist(message.domain).then((isWhitelisted) => ({
      isWhitelisted
    }));
  }
});

browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.whitelist) {
    storage.whitelist = changes.whitelist.newValue || {};
  }
});
