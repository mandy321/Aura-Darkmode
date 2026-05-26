// AuraDark Service Worker - background/background.js

const DEFAULT_SETTINGS = {
  enabled: true,
  theme: "soft-dark", // "soft-dark" | "oled-black" | "warm-sepia" | "midnight-blue" | "forest-sage" | "warm-amber" | "grayscale" | "black-and-white" | "e-paper"
  brightness: 100,
  contrast: 100,
  sepia: 10,
  grayscale: 0,
  siteList: {} // domain name -> boolean (true if enabled, undefined/false otherwise)
};

// Initialize settings on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS), (result) => {
    if (chrome.runtime.lastError) {
      console.warn("AuraDark background init error:", chrome.runtime.lastError.message);
      return;
    }
    const initData = {};
    for (const key in DEFAULT_SETTINGS) {
      if (result[key] === undefined) {
        initData[key] = DEFAULT_SETTINGS[key];
      }
    }
    if (Object.keys(initData).length > 0) {
      chrome.storage.local.set(initData, () => {
        if (chrome.runtime.lastError) {
          console.warn("AuraDark background init set error:", chrome.runtime.lastError.message);
        } else {
          console.log("AuraDark: Default settings initialized.", initData);
        }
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
    if (chrome.runtime.lastError) {
      console.warn("AuraDark background storage change get error:", chrome.runtime.lastError.message);
      return;
    }
    broadcastSettings(allSettings);
  });
});

// Listen for keyboard command shortcuts
chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle_dark_mode") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs && tabs[0] && tabs[0].url) {
        try {
          const url = new URL(tabs[0].url);
          let key = "";
          if (url.protocol === "file:") {
            key = url.href;
          } else {
            key = url.hostname;
          }
          if (key) {
            chrome.storage.local.get("siteList", (data) => {
              if (chrome.runtime.lastError) {
                console.warn("AuraDark background command get error:", chrome.runtime.lastError.message);
                return;
              }
              const siteList = data && data.siteList ? { ...data.siteList } : {};
              const isCurrentlyEnabled = siteList[key] === true;
              if (isCurrentlyEnabled) {
                delete siteList[key];
              } else {
                siteList[key] = true;
              }
              chrome.storage.local.set({ siteList }, () => {
                if (chrome.runtime.lastError) {
                  console.warn("AuraDark background command set error:", chrome.runtime.lastError.message);
                } else {
                  console.log(`AuraDark toggled via keyboard shortcut for key: ${key}. Active: ${!isCurrentlyEnabled}`);
                }
              });
            });
          }
        } catch (e) {
          // Ignore invalid urls
        }
      }
    });
  }
});
