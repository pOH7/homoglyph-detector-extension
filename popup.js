/*
 * Copyright 2025 pOH7
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

class PopupController {
  constructor() {
    this.enabled = true;
    this.tabId = null;
    
    this.init();
  }

  async init() {
    // Load settings
    await this.loadSettings();
    
    // Setup event listeners
    this.setupEventListeners();
    
    // Update UI
    this.updateUI();
    
    // Load stats
    this.loadStats();
  }

  async loadSettings() {
    try {
      const result = await chrome.storage.sync.get(['enabled']);
      this.enabled = result.enabled !== false; // Default to true
    } catch (error) {
      console.log('Could not load settings, using defaults');
      this.enabled = true;
    }
  }

  async saveSettings() {
    try {
      await chrome.storage.sync.set({ enabled: this.enabled });
    } catch (error) {
      console.error('Could not save settings:', error);
    }
  }

  setupEventListeners() {
    // Enable/disable toggle
    const enableToggle = document.getElementById('enableToggle');
    enableToggle.addEventListener('change', async (e) => {
      this.enabled = e.target.checked;
      await this.saveSettings();
      this.updateUI();
    });

    // Scan button
    document.getElementById('scanButton').addEventListener('click', async () => {
      await this.scanCurrentTab();
    });

    document.getElementById('showAllSelectors').addEventListener('change', () => {
      this.scanCurrentTab();
    });

    document.getElementById('findSelector').addEventListener('click', () => {
      chrome.tabs.sendMessage(this.tabId, { action: 'findSelector' }, () => {
        if (chrome.runtime.lastError) this.loadStats();
      });
    });

    // Automatic scans and clearing also change the selector counts.
    chrome.runtime.onMessage.addListener((message, sender) => {
      if (message.action === 'updateBadge' && sender.tab?.id === this.tabId) {
        this.loadStats();
      }
    });

    // Clear button
    document.getElementById('clearButton').addEventListener('click', async () => {
      await this.clearHighlights();
    });

    // Test button
    document.getElementById('testButton').addEventListener('click', () => {
      this.openTestPage();
    });

    // About link
    document.getElementById('aboutLink').addEventListener('click', (e) => {
      e.preventDefault();
      this.showAbout();
    });
  }

  updateUI() {
    // Update toggle
    document.getElementById('enableToggle').checked = this.enabled;

    // Update status
    const statusElement = document.getElementById('status');
    const statusText = document.getElementById('status-text');
    
    if (this.enabled) {
      statusElement.className = 'status enabled';
      statusText.textContent = 'Detection Enabled';
    } else {
      statusElement.className = 'status disabled';
      statusText.textContent = 'Detection Disabled';
    }

    // Enable/disable buttons based on status
    const scanButton = document.getElementById('scanButton');
    const clearButton = document.getElementById('clearButton');
    
    scanButton.disabled = !this.enabled;
    clearButton.disabled = !this.enabled;

    if (!this.enabled) {
      scanButton.style.opacity = '0.6';
      clearButton.style.opacity = '0.6';
    } else {
      scanButton.style.opacity = '1';
      clearButton.style.opacity = '1';
    }
  }

  async loadStats() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      this.tabId = tab.id;

      chrome.tabs.sendMessage(tab.id, { action: 'getStats' }, (response) => {
        if (chrome.runtime.lastError || !response) {
          // Content script might not be loaded yet
          document.getElementById('highlightCount').textContent = '0';
          document.getElementById('scannerStatus').textContent = 'Not loaded';
          document.getElementById('selectorCount').textContent = '-';
          document.getElementById('selectorDetails').hidden = true;
          return;
        }

        document.getElementById('highlightCount').textContent = response.highlightedElements || '0';
        document.getElementById('scannerStatus').textContent = response.isScanning ? 'Active' : 'Inactive';
        const { selectorCount, flaggedSelectorCount, showAllSelectors } = response;
        document.getElementById('selectorCount').textContent = selectorCount
          ? `${flaggedSelectorCount} of ${selectorCount} flagged` : '0';
        document.getElementById('selectorDetails').hidden = !selectorCount;
        document.getElementById('selectorWarning').hidden = !flaggedSelectorCount;
        document.getElementById('showAllSelectors').checked = showAllSelectors;
        document.getElementById('showAllLabel').hidden = selectorCount === flaggedSelectorCount;
        document.getElementById('findSelector').hidden = !flaggedSelectorCount && !showAllSelectors;
      });
    } catch (error) {
      console.log('Could not load stats:', error);
      document.getElementById('highlightCount').textContent = 'Error';
      document.getElementById('scannerStatus').textContent = 'Error';
    }
  }

  async scanCurrentTab() {
    const scanButton = document.getElementById('scanButton');
    const originalText = scanButton.textContent;
    
    scanButton.textContent = '🔍 Scanning...';
    scanButton.disabled = true;

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      const showAllSelectors = document.getElementById('showAllSelectors').checked;
      chrome.tabs.sendMessage(tab.id, { action: 'scan', showAllSelectors }, (response) => {
        scanButton.textContent = originalText;
        scanButton.disabled = false;

        if (chrome.runtime.lastError) {
          this.showError('Could not scan page. Try refreshing the page first.');
          return;
        }

        if (!response?.success) {
          this.showError('Scan failed. Please try again.');
        }
      });
    } catch (error) {
      scanButton.textContent = originalText;
      scanButton.disabled = false;
      this.showError('Could not access current tab.');
    }
  }

  async clearHighlights() {
    const clearButton = document.getElementById('clearButton');
    const originalText = clearButton.textContent;
    
    clearButton.textContent = '🧹 Clearing...';
    clearButton.disabled = true;

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      chrome.tabs.sendMessage(tab.id, { action: 'clear' }, (response) => {
        clearButton.textContent = originalText;
        clearButton.disabled = false;

        if (chrome.runtime.lastError) {
          this.showError('Could not clear highlights. Try refreshing the page.');
          return;
        }

        if (!response?.success) {
          this.showError('Clear failed. Please try again.');
        }
      });
    } catch (error) {
      clearButton.textContent = originalText;
      clearButton.disabled = false;
      this.showError('Could not access current tab.');
    }
  }

  openTestPage() {
    chrome.tabs.create({ url: 'https://poh7.github.io/homoglyph-detector-extension/test.html' });
  }

  showAbout() {
    chrome.tabs.create({ url: 'https://poh7.github.io/homoglyph-detector-extension/about.html' });
  }

  showError(message) {
    // Simple error display - could be enhanced with a proper modal
    const originalStatus = document.getElementById('status-text').textContent;
    const statusText = document.getElementById('status-text');
    statusText.textContent = `Error: ${message}`;
    statusText.style.color = '#c62828';
    
    setTimeout(() => {
      statusText.textContent = originalStatus;
      statusText.style.color = '';
    }, 3000);
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});
