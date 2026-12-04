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

document.addEventListener('DOMContentLoaded', function() {
    const statusDiv = document.getElementById('status');
    const totalCounterSpan = document.getElementById('totalCounter');
    const cleanedCounterSpan = document.getElementById('cleanedCounter');
    const whitelistBtn = document.getElementById('whitelistBtn');
    const tempPauseBtn = document.getElementById('tempPauseBtn');
    const toggleBtn = document.getElementById('toggleBtn');
    const optionsBtn = document.getElementById('optionsBtn');
    const clearLogBtn = document.getElementById('clearLogBtn');
    const viewLogBtn = document.getElementById('viewLogBtn');
    const loggingToggle = document.getElementById('loggingToggle');
    const darkModeToggle = document.getElementById('darkModeToggle');
    const logViewer = document.getElementById('logViewer');
    const logContent = document.getElementById('logContent');

    let currentDomain = null;
    let countdownInterval = null;

    // Init theme
    initTheme(darkModeToggle);

    // Dark mode toggle
    darkModeToggle.addEventListener('change', function() {
        toggleTheme(darkModeToggle.checked);
    });

    // Detect active tab domain for whitelist button
    browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
        const activeTab = tabs[0];
        if (activeTab && activeTab.url && /^https?:\/\//i.test(activeTab.url)) {
            currentDomain = new URL(activeTab.url).hostname;
            whitelistBtn.disabled = false;
            return browser.storage.local.get(['whitelist']);
        }
        return null;
    }).then((data) => {
        if (data && currentDomain) {
            const whitelist = data.whitelist || {};
            updateWhitelistButton(Boolean(whitelist[currentDomain]));
        }
    }).catch((error) => {
        console.error('Error checking active tab for whitelist:', error);
    });

    // Load current state
    browser.storage.local.get([
        'globalStatus',
        'totalCounter',
        'cleanedCounter',
        'loggingStatus',
        'tempPauseActive',
        'tempPauseResumeAt'
    ]).then((data) => {
        updateUI(data);
    }).catch((error) => {
        console.error('Error loading storage:', error);
    });

    // Whitelist current website button
    whitelistBtn.addEventListener('click', function() {
        if (!currentDomain) return;

        browser.runtime.sendMessage({
            action: 'toggleWhitelist',
            domain: currentDomain
        }).then((response) => {
            if (response) {
                updateWhitelistButton(response.isWhitelisted);
            }
        }).catch((error) => {
            console.error('Error toggling whitelist:', error);
        });
    });

    // Temporary 2-minute pause button
    tempPauseBtn.addEventListener('click', function() {
        browser.storage.local.get(['tempPauseActive']).then((data) => {
            const action = data.tempPauseActive ? 'cancelTemporaryPause' : 'pauseForTwoMinutes';
            return browser.runtime.sendMessage({ action });
        }).then(() => {
            return browser.storage.local.get([
                'globalStatus',
                'totalCounter',
                'cleanedCounter',
                'loggingStatus',
                'tempPauseActive',
                'tempPauseResumeAt'
            ]);
        }).then((data) => {
            updateUI(data);
        }).catch((error) => {
            console.error('Error toggling temporary pause:', error);
        });
    });

    // Permanent toggle extension
    toggleBtn.addEventListener('click', function() {
        browser.storage.local.get(['globalStatus', 'tempPauseActive']).then((data) => {
            // If currently on a 2-minute pause, clicking Enable cancels the pause cleanly
            if (data.tempPauseActive) {
                return browser.runtime.sendMessage({ action: 'cancelTemporaryPause' });
            }
            const newStatus = !data.globalStatus;
            return browser.storage.local.set({ globalStatus: newStatus });
        }).then(() => {
            return browser.storage.local.get([
                'globalStatus',
                'totalCounter',
                'cleanedCounter',
                'loggingStatus',
                'tempPauseActive',
                'tempPauseResumeAt'
            ]);
        }).then((data) => {
            updateUI(data);
        }).catch((error) => {
            console.error('Error toggling extension:', error);
        });
    });

    // Open settings
    optionsBtn.addEventListener('click', function() {
        browser.runtime.openOptionsPage();
    });

    // Toggle logging
    loggingToggle.addEventListener('change', function() {
        browser.storage.local.set({ loggingStatus: loggingToggle.checked }).then(() => {
            console.log('Logging status updated:', loggingToggle.checked);
        }).catch((error) => {
            console.error('Error updating logging status:', error);
        });
    });

    // View log
    viewLogBtn.addEventListener('click', function() {
        if (logViewer.style.display === 'none') {
            logViewer.style.display = 'block';
            viewLogBtn.textContent = 'Hide Log';
            loadLog();
        } else {
            logViewer.style.display = 'none';
            viewLogBtn.textContent = 'View Log';
        }
    });

    // Clear log with visual feedback
    clearLogBtn.addEventListener('click', function() {
        const emptyPayload = JSON.stringify({ log: [] });

        browser.runtime.sendMessage({
            function: 'setData',
            params: ['log', emptyPayload]
        }).catch(() => {});

        browser.storage.local.set({ log: emptyPayload }).then(() => {
            const originalText = clearLogBtn.textContent;
            clearLogBtn.textContent = '✓ Log Cleared';
            clearLogBtn.style.backgroundColor = 'var(--success)';

            if (logViewer.style.display === 'block') {
                loadLog();
            }

            setTimeout(() => {
                clearLogBtn.textContent = originalText;
                clearLogBtn.style.backgroundColor = 'var(--danger)';
            }, 2000);
        }).catch((error) => {
            console.error('Error clearing log:', error);
        });
    });

    // Helper to parse log payload whether stored as JSON string or object
    function parseLogEntries(rawLog) {
        if (!rawLog) return [];
        try {
            const parsed = typeof rawLog === 'string' ? JSON.parse(rawLog) : rawLog;
            return parsed && Array.isArray(parsed.log) ? parsed.log : [];
        } catch (e) {
            return [];
        }
    }

    // Load log entries
    function loadLog() {
        browser.storage.local.get(['log']).then((data) => {
            const logs = parseLogEntries(data.log);

            if (logs.length === 0) {
                logContent.innerHTML = '<div class="no-logs">No log entries yet</div>';
                return;
            }

            const reversedLogs = logs.slice().reverse();

            logContent.innerHTML = reversedLogs.map(entry => {
                const time = new Date(entry.timestamp).toLocaleString();
                return `
                    <div class="log-entry">
                        <div class="log-url"><strong>Before:</strong> ${escapeHtml(entry.before)}</div>
                        <div class="log-url"><strong>After:</strong> ${escapeHtml(entry.after)}</div>
                        <div class="log-rule">Rule: ${escapeHtml(entry.rule)}</div>
                        <div class="log-time">${time}</div>
                    </div>
                `;
            }).join('');
        }).catch((error) => {
            console.error('Error loading log:', error);
            logContent.innerHTML = '<div class="no-logs">Error loading log</div>';
        });
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function updateWhitelistButton(isWhitelisted) {
        if (!currentDomain) return;
        whitelistBtn.textContent = isWhitelisted
            ? `Remove ${currentDomain} from Whitelist`
            : `Whitelist ${currentDomain}`;
    }

    function clearCountdown() {
        if (countdownInterval) {
            clearInterval(countdownInterval);
            countdownInterval = null;
        }
    }

    function startCountdown(resumeAt) {
        clearCountdown();

        const renderCountdown = () => {
            const remainingMs = resumeAt - Date.now();
            if (remainingMs <= 0) {
                clearCountdown();
                browser.storage.local.get([
                    'globalStatus',
                    'totalCounter',
                    'cleanedCounter',
                    'loggingStatus',
                    'tempPauseActive',
                    'tempPauseResumeAt'
                ]).then(updateUI);
                return;
            }

            const mins = Math.floor(remainingMs / 60000);
            const secs = Math.floor((remainingMs % 60000) / 1000).toString().padStart(2, '0');
            statusDiv.textContent = `⏸️ Paused (${mins}:${secs} remaining)`;
            tempPauseBtn.textContent = `Resume Now (${mins}:${secs})`;
        };

        renderCountdown();
        countdownInterval = setInterval(renderCountdown, 1000);
    }

    function updateUI(data) {
        clearCountdown();

        if (data.tempPauseActive && data.tempPauseResumeAt && data.tempPauseResumeAt > Date.now()) {
            statusDiv.className = 'status inactive';
            toggleBtn.textContent = 'Enable Extension';
            tempPauseBtn.disabled = false;
            startCountdown(data.tempPauseResumeAt);
        } else if (data.globalStatus) {
            statusDiv.textContent = '✅ Extension enabled';
            statusDiv.className = 'status active';
            toggleBtn.textContent = 'Disable Extension';
            tempPauseBtn.textContent = 'Pause for 2 Minutes';
            tempPauseBtn.disabled = false;
        } else {
            statusDiv.textContent = '❌ Extension disabled';
            statusDiv.className = 'status inactive';
            toggleBtn.textContent = 'Enable Extension';
            tempPauseBtn.textContent = 'Pause for 2 Minutes';
            tempPauseBtn.disabled = true;
        }

        totalCounterSpan.textContent = data.totalCounter || 0;
        cleanedCounterSpan.textContent = data.cleanedCounter || 0;
        loggingToggle.checked = data.loggingStatus || false;
    }
});
