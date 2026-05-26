// AuraDark Popup Controller - popup/popup.js

const DEFAULT_SETTINGS = {
  enabled: true,
  theme: "soft-dark",
  brightness: 100,
  contrast: 100,
  sepia: 10,
  grayscale: 0,
  siteList: {},
  isBlacklistMode: true
};

const THEME_PRESETS = {
  "soft-dark": { brightness: 100, contrast: 100, sepia: 10, grayscale: 0 },
  "oled-black": { brightness: 100, contrast: 100, sepia: 0, grayscale: 0 },
  "warm-sepia": { brightness: 90, contrast: 90, sepia: 50, grayscale: 0 },
  "midnight-blue": { brightness: 100, contrast: 100, sepia: 10, grayscale: 5 },
  "forest-sage": { brightness: 95, contrast: 95, sepia: 20, grayscale: 10 },
  "warm-amber": { brightness: 90, contrast: 90, sepia: 80, grayscale: 0 },
  "grayscale": { brightness: 100, contrast: 100, sepia: 0, grayscale: 100 }
};

let currentDomain = "";

// Element Selectors
const masterSwitch = document.getElementById("master-switch");
const siteSwitch = document.getElementById("site-switch");
const siteDomainLabel = document.getElementById("site-domain");
const themeCards = document.querySelectorAll(".theme-card");
const sliderBrightness = document.getElementById("slider-brightness");
const sliderContrast = document.getElementById("slider-contrast");
const sliderSepia = document.getElementById("slider-sepia");
const sliderGrayscale = document.getElementById("slider-grayscale");
const valBrightness = document.getElementById("val-brightness");
const valContrast = document.getElementById("val-contrast");
const valSepia = document.getElementById("val-sepia");
const valGrayscale = document.getElementById("val-grayscale");
const btnReset = document.getElementById("btn-reset");
const comfortStatus = document.getElementById("comfort-status");

// Initialize popup on load
document.addEventListener("DOMContentLoaded", () => {
  getCurrentTabDomain(() => {
    loadSettings();
    initEventListeners();
  });
});

// Extract current active tab's hostname
function getCurrentTabDomain(callback) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs && tabs[0] && tabs[0].url) {
      try {
        const url = new URL(tabs[0].url);
        currentDomain = url.hostname;
        siteDomainLabel.textContent = currentDomain;
        
        // Disable site-specific toggling for internal chrome:// pages
        if (url.protocol.startsWith("chrome") || url.protocol.startsWith("about") || url.protocol.startsWith("edge")) {
          siteSwitch.disabled = true;
          siteDomainLabel.textContent = "System Page";
        }
      } catch (e) {
        siteSwitch.disabled = true;
        siteDomainLabel.textContent = "Extension Page";
      }
    } else {
      siteSwitch.disabled = true;
      siteDomainLabel.textContent = "Unavailable";
    }
    callback();
  });
}

// Load configurations from storage
function loadSettings() {
  chrome.storage.local.get(null, (settings) => {
    const s = { ...DEFAULT_SETTINGS, ...settings };
    
    // Apply Master Toggle
    masterSwitch.checked = s.enabled;
    updateBodyState(s.enabled);
    
    // Set Active Theme Card
    themeCards.forEach(card => {
      if (card.getAttribute("data-theme") === s.theme) {
        card.classList.add("active");
        // Scroll target card into view horizontally
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      } else {
        card.classList.remove("active");
      }
    });

    // Set Slider values and labels
    sliderBrightness.value = s.brightness;
    valBrightness.textContent = `${s.brightness}%`;

    sliderContrast.value = s.contrast;
    valContrast.textContent = `${s.contrast}%`;

    sliderSepia.value = s.sepia;
    valSepia.textContent = `${s.sepia}%`;

    sliderGrayscale.value = s.grayscale;
    valGrayscale.textContent = `${s.grayscale}%`;

    // Apply Site Toggle Status
    if (currentDomain && !siteSwitch.disabled) {
      const isSiteActive = s.siteList[currentDomain];
      if (s.isBlacklistMode) {
        // Switch is ON (checked) if not blacklisted (not set to false)
        siteSwitch.checked = (isSiteActive !== false);
      } else {
        // Switch is ON (checked) if whitelisted (explicitly true)
        siteSwitch.checked = (isSiteActive === true);
      }
    }
    
    updateStatusLabel(s.enabled);
  });
}

// Enable/Disable visuals when Master Switch is flipped
function updateBodyState(enabled) {
  if (enabled) {
    document.body.classList.remove("aura-off");
  } else {
    document.body.classList.add("aura-off");
  }
}

// Update the bottom-right status text
function updateStatusLabel(enabled) {
  if (enabled) {
    comfortStatus.textContent = "Eye comfort active";
  } else {
    comfortStatus.textContent = "Extension paused";
  }
}

// Bind UI actions
function initEventListeners() {
  // Master Switch Action
  masterSwitch.addEventListener("change", () => {
    const enabled = masterSwitch.checked;
    updateBodyState(enabled);
    updateStatusLabel(enabled);
    chrome.storage.local.set({ enabled });
  });

  // Slider change listeners (Updates in real-time)
  sliderBrightness.addEventListener("input", () => {
    const val = sliderBrightness.value;
    valBrightness.textContent = `${val}%`;
    chrome.storage.local.set({ brightness: parseInt(val) });
  });

  sliderContrast.addEventListener("input", () => {
    const val = sliderContrast.value;
    valContrast.textContent = `${val}%`;
    chrome.storage.local.set({ contrast: parseInt(val) });
  });

  sliderSepia.addEventListener("input", () => {
    const val = sliderSepia.value;
    valSepia.textContent = `${val}%`;
    chrome.storage.local.set({ sepia: parseInt(val) });
  });

  sliderGrayscale.addEventListener("input", () => {
    const val = sliderGrayscale.value;
    valGrayscale.textContent = `${val}%`;
    chrome.storage.local.set({ grayscale: parseInt(val) });
  });

  // Theme card select action
  themeCards.forEach(card => {
    card.addEventListener("click", () => {
      if (document.body.classList.contains("aura-off")) return;
      
      const theme = card.getAttribute("data-theme");
      themeCards.forEach(c => c.classList.remove("active"));
      card.classList.add("active");
      
      // Load baseline presets for selected theme
      const preset = THEME_PRESETS[theme];
      if (preset) {
        sliderBrightness.value = preset.brightness;
        valBrightness.textContent = `${preset.brightness}%`;
        
        sliderContrast.value = preset.contrast;
        valContrast.textContent = `${preset.contrast}%`;
        
        sliderSepia.value = preset.sepia;
        valSepia.textContent = `${preset.sepia}%`;
        
        sliderGrayscale.value = preset.grayscale;
        valGrayscale.textContent = `${preset.grayscale}%`;
        
        // Save theme and preset adjustments back to storage
        chrome.storage.local.set({
          theme,
          brightness: preset.brightness,
          contrast: preset.contrast,
          sepia: preset.sepia,
          grayscale: preset.grayscale
        });
      } else {
        chrome.storage.local.set({ theme });
      }
    });
  });

  // Site domain switch action
  siteSwitch.addEventListener("change", () => {
    if (!currentDomain || siteSwitch.disabled) return;
    
    chrome.storage.local.get(["siteList", "isBlacklistMode"], (data) => {
      const siteList = { ...data.siteList };
      const isBlacklistMode = data.isBlacklistMode !== false;
      const checked = siteSwitch.checked;
      
      if (isBlacklistMode) {
        if (checked) {
          // If checked (Active on this site), we remove it from blacklist
          delete siteList[currentDomain];
        } else {
          // If unchecked, we blacklist it (set false)
          siteList[currentDomain] = false;
        }
      } else {
        if (checked) {
          // Whitelist it
          siteList[currentDomain] = true;
        } else {
          // Remove from whitelist
          delete siteList[currentDomain];
        }
      }
      
      chrome.storage.local.set({ siteList });
    });
  });

  // Reset defaults action
  btnReset.addEventListener("click", () => {
    if (confirm("Reset all settings to default?")) {
      chrome.storage.local.set(DEFAULT_SETTINGS, () => {
        loadSettings();
      });
    }
  });
}
