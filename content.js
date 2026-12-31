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

class HomoglyphScanner {
  constructor() {
    this.detector = new HomoglyphDetector();
    this.isEnabled = true;
    this.highlightedElements = new Set();
    this.showAllSelectors = false;
    this.selectorCount = 0;
    this.flaggedSelectorCount = 0;
    this.selectorMarkers = [];
    this.nextSelector = 0;
    this.observer = null;
    this.scanDelay = 500;
    this.scanTimeout = null;
    
    this.init();
  }

  async init() {
    // Load settings from storage
    await this.loadSettings();
    
    // Start scanning if enabled
    if (this.isEnabled) {
      this.startScanning();
    }

    // Listen for settings changes
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.enabled) {
        this.isEnabled = changes.enabled.newValue;
        if (this.isEnabled) {
          this.startScanning();
        } else {
          this.stopScanning();
        }
      }
    });

    // Listen for messages from popup
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      switch (request.action) {
        case 'scan':
          if (typeof request.showAllSelectors === 'boolean') {
            this.showAllSelectors = request.showAllSelectors;
          }
          this.scanPage();
          sendResponse({ success: true });
          break;
        case 'clear':
          this.clearHighlights();
          sendResponse({ success: true });
          break;
        case 'findSelector':
          this.findSelector();
          sendResponse({ success: true });
          break;
        case 'getStats':
          sendResponse(this.getStats());
          break;
      }
    });
  }

  async loadSettings() {
    try {
      const result = await chrome.storage.sync.get(['enabled']);
      this.isEnabled = result.enabled !== false; // Default to true
    } catch (error) {
      console.log('HomoglyphScanner: Could not load settings, using defaults');
      this.isEnabled = true;
    }
  }

  startScanning() {
    // Initial scan
    this.scheduleScan();

    // Set up mutation observer for dynamic content
    if (!this.observer) {
      // Our own edits are excluded during scan and clear. Page edits,
      // including removal of a previously marked line, invalidate counts.
      this.observer = new MutationObserver(() => this.scheduleScan());
      this.observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }
  }

  stopScanning() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    
    this.clearHighlights();
  }

  scheduleScan() {
    // Batch changes without postponing detection on continuously updating pages.
    if (this.scanTimeout !== null) return;
    this.scanTimeout = setTimeout(() => this.scanPage(), this.scanDelay);
  }

  scanPage() {
    if (!this.isEnabled) return;

    console.log('HomoglyphScanner: Starting page scan...');
    const startTime = performance.now();
    
    // Temporarily disconnect observer to prevent infinite loop
    const wasObserving = this.observer !== null;
    if (this.observer) {
      this.observer.disconnect();
    }
    
    // Publish only the final count when replacing a previous scan.
    this.clearHighlights(false);
    
    // Get all text nodes
    const textNodes = this.getTextNodes(document.body);
    let totalSuspicious = 0;
    let totalScanned = 0;
    
    for (const textNode of textNodes) {
      const results = this.scanTextNode(textNode);
      totalSuspicious += results.suspiciousCount;
      totalScanned += results.totalChars;
    }
    
    const endTime = performance.now();
    console.log(`HomoglyphScanner: Scan completed in ${(endTime - startTime).toFixed(2)}ms`);
    console.log(`HomoglyphScanner: Found ${totalSuspicious} suspicious characters in ${totalScanned} UTF-16 code units`);
    
    // Reconnect observer if it was observing before
    if (wasObserving && this.observer) {
      this.observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }
    
    // Update badge
    this.updateBadge(totalSuspicious);
  }

  getTextNodes(element) {
    const textNodes = [];
    const walker = document.createTreeWalker(
      element,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          // Never insert markup into scripts, styles or editable fields.
          const parent = node.parentElement;
          if (parent && (parent.isContentEditable || parent.closest('script, style, textarea'))) {
            return NodeFilter.FILTER_REJECT;
          }

          // Skip empty or whitespace-only nodes
          if (!node.textContent.trim()) {
            return NodeFilter.FILTER_REJECT;
          }
          
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );
    
    let currentNode;
    while (currentNode = walker.nextNode()) {
      textNodes.push(currentNode);
    }
    
    return textNodes;
  }

  scanTextNode(textNode) {
    const text = textNode.textContent;
    const results = this.detector.detectHomoglyphs(text);
    let suspiciousCount = 0;
    const highlights = [];
    for (const result of results) {
      const isSelector = result.type === 'variation-selector';
      if (isSelector) {
        this.selectorCount += result.length;
        if (result.isSuspicious) this.flaggedSelectorCount += result.length;
      }
      if (result.isSuspicious) suspiciousCount += result.length ?? 1;
      if (result.isSuspicious || (isSelector && this.showAllSelectors)) {
        highlights.push(result);
      }
    }

    if (highlights.length) {
      const container = document.createElement('span');
      container.className = 'homoglyph-container';
      for (const fragment of this.createHighlightFragments(text, highlights)) {
        container.appendChild(fragment);
      }
      textNode.replaceWith(container);
      this.highlightedElements.add(container);
    }
    return { suspiciousCount, totalChars: text.length };
  }

  createHighlightFragments(text, results) {
    const fragments = [];
    let lastIndex = 0;
    const textArray = Array.from(text);

    for (const result of results) {
      const position = result.position;
      
      // Add text before suspicious character
      if (position > lastIndex) {
        const normalText = textArray.slice(lastIndex, position).join('');
        fragments.push(document.createTextNode(normalText));
      }
      
      // Add highlighted suspicious character
      const span = document.createElement('span');
      span.className = 'homoglyph-highlight';
      span.textContent = result.char;
      span.title = this.createTooltip(result);
      span.dataset.codepoint = result.codePoint.toString();
      span.dataset.script = result.script;
      if (result.type === 'variation-selector') {
        span.dataset.selector = result.isSuspicious ? 'flagged' : 'common';
        span.dataset.label = result.length === 1
          ? this.detector.getCharacterInfo(result.char).unicode
          : `VS × ${result.length}`;
        span.setAttribute('aria-label', span.title);
        this.selectorMarkers.push(span);
      }

      fragments.push(span);
      lastIndex = position + (result.length ?? 1);
    }
    
    // Add remaining text
    if (lastIndex < textArray.length) {
      const remainingText = textArray.slice(lastIndex).join('');
      fragments.push(document.createTextNode(remainingText));
    }
    
    return fragments;
  }

  createTooltip(result) {
    if (result.type === 'variation-selector') {
      const preview = [];
      for (const char of result.char) {
        if (preview.length === 6) break;
        preview.push(this.detector.getCharacterInfo(char).unicode);
      }
      const title = result.length === 1 ? 'Variation selector' : `${result.length} variation selectors`;
      const suffix = result.length > preview.length ? ' …' : '';
      return `${title}\n${preview.join(' ')}${suffix}\n${result.reason}`;
    }

    let tooltip = `Suspicious character: '${result.char}'\n`;
    tooltip += `Unicode: U+${result.codePoint.toString(16).toUpperCase().padStart(4, '0')}\n`;
    tooltip += `Script: ${result.script}\n`;
    tooltip += `Reason: ${result.reason}`;
    
    if (result.lookalikes && result.lookalikes.length > 0) {
      tooltip += `\nLooks like: ${result.lookalikes.join(', ')}`;
    }
    
    return tooltip;
  }

  findSelector() {
    if (!this.selectorMarkers.length) return;
    const marker = this.selectorMarkers[this.nextSelector % this.selectorMarkers.length];
    this.nextSelector = (this.nextSelector + 1) % this.selectorMarkers.length;
    marker.scrollIntoView({ block: 'center', inline: 'center' });
    marker.animate([{ outline: '3px solid #2563eb' }, { outline: '3px solid transparent' }], 1800);
  }

  clearHighlights(resetBadge = true) {
    clearTimeout(this.scanTimeout);
    this.scanTimeout = null;
    for (const element of this.highlightedElements) {
      if (element.parentNode) {
        // Replace with plain text
        const textContent = element.textContent;
        const textNode = document.createTextNode(textContent);
        element.parentNode.replaceChild(textNode, element);
      }
    }
    this.highlightedElements.clear();
    this.selectorCount = 0;
    this.flaggedSelectorCount = 0;
    this.selectorMarkers = [];
    // A manual clear must not trigger an immediate rescan of the restored text.
    this.observer?.takeRecords();
    if (resetBadge) {
      this.nextSelector = 0;
      this.updateBadge(0);
    }
  }

  updateBadge(count) {
    try {
      chrome.runtime.sendMessage({
        action: 'updateBadge',
        count: count
      });
    } catch (error) {
      // Ignore errors if popup is not open
    }
  }

  getStats() {
    return {
      highlightedElements: this.highlightedElements.size,
      selectorCount: this.selectorCount,
      flaggedSelectorCount: this.flaggedSelectorCount,
      showAllSelectors: this.showAllSelectors,
      isEnabled: this.isEnabled,
      isScanning: this.observer !== null
    };
  }
}

// Initialize scanner when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new HomoglyphScanner();
  });
} else {
  new HomoglyphScanner();
}
