// AuraDark Service Worker - background/background.js

const DEFAULT_SETTINGS = {
  enabled: true,
  theme: "soft-dark", // "soft-dark" | "oled-black" | "warm-sepia" | "midnight-blue" | "forest-sage" | "warm-amber" | "grayscale"
  brightness: 100,
  contrast: 100,
  sepia: 10,
  grayscale: 0,
  siteList: {}, // domain name -> boolean (disabled or enabled specifically)
  isBlacklistMode: true // default: enable dark mode everywhere EXCEPT siteList sites where value is false
};

// Initialize settings on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS), (result) => {
    const initData = {};
    for (const key in DEFAULT_SETTINGS) {
      if (result[key] === undefined) {
        initData[key] = DEFAULT_SETTINGS[key];
      }
    }
    if (Object.keys(initData).length > 0) {
      chrome.storage.local.set(initData, () => {
        console.log("AuraDark: Default settings initialized.", initData);
      });
    }
  });
});

// Broadcast settings update to all tabs
function broadcastSettings(settings) {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach((tab) => {
      // Avoid sending messages to chrome:// or extension pages
      if (tab.url && (tab.url.startsWith("http://") || tab.url.startsWith("https://") || tab.url.startsWith("file://"))) {
        chrome.tabs.sendMessage(tab.id, { type: "AURA_DARK_SETTINGS_UPDATED", settings }).catch(() => {
          // Silent catch for tabs where the content script hasn't loaded
        });
      }
    });
  });
}

// Watch for storage changes and notify active content scripts
chrome.storage.onChanged.addListener((changes) => {
  chrome.storage.local.get(null, (allSettings) => {
    broadcastSettings(allSettings);
  });
});

// Listen for keyboard command shortcuts
chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle_dark_mode") {
    chrome.storage.local.get("enabled", (data) => {
      const newEnabled = !data.enabled;
      chrome.storage.local.set({ enabled: newEnabled }, () => {
        console.log(`AuraDark toggled via keyboard shortcut. Enabled: ${newEnabled}`);
      });
    });
  }
});
