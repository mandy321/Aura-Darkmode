// AuraDark Popup Controller - popup/popup.js

const DEFAULT_SETTINGS = {
  enabled: true,
  theme: "soft-dark",
  brightness: 100,
  contrast: 100,
  sepia: 10,
  grayscale: 0,
  siteList: {},
  isBlacklistMode: false
};

const THEME_PRESETS = {
  "soft-dark": { brightness: 100, contrast: 100, sepia: 10, grayscale: 0 },
  "oled-black": { brightness: 100, contrast: 100, sepia: 0, grayscale: 0 },
  "warm-sepia": { brightness: 90, contrast: 90, sepia: 50, grayscale: 0 },
  "midnight-blue": { brightness: 100, contrast: 100, sepia: 10, grayscale: 5 },
  "forest-sage": { brightness: 95, contrast: 95, sepia: 20, grayscale: 10 },
  "warm-amber": { brightness: 90, contrast: 90, sepia: 80, grayscale: 0 },
  "grayscale": { brightness: 100, contrast: 100, sepia: 0, grayscale: 100 },
  "black-and-white": { brightness: 100, contrast: 120, sepia: 0, grayscale: 100 },
  "e-paper": { brightness: 98, contrast: 92, sepia: 15, grayscale: 90 }
};

function roundToNearest10(value, min, max) {
  let rounded = Math.round(value / 10) * 10;
  return Math.max(min, Math.min(max, rounded));
}

let currentDomain = "";

// Helper wrappers to handle chrome.runtime.lastError and prevent Unchecked runtime.lastError warnings
function safeStorageSet(data, callback) {
  chrome.storage.local.set(data, () => {
    if (chrome.runtime.lastError) {
      console.warn("AuraDark Storage Set Error:", chrome.runtime.lastError.message);
    }
    if (callback) callback();
  });
}

function safeStorageGet(keys, callback) {
  chrome.storage.local.get(keys, (result) => {
    if (chrome.runtime.lastError) {
      console.warn("AuraDark Storage Get Error:", chrome.runtime.lastError.message);
      callback(null);
    } else {
      callback(result);
    }
  });
}

// Element Selectors
const masterSwitch = document.getElementById("master-switch");
const themeCards = document.querySelectorAll(".theme-card");
const moreThemesSelect = document.getElementById("more-themes-select");
const sliderBrightness = document.getElementById("slider-brightness");
const sliderContrast = document.getElementById("slider-contrast");
const sliderSepia = document.getElementById("slider-sepia");
const sliderGrayscale = document.getElementById("slider-grayscale");
const valBrightness = document.getElementById("val-brightness");
const valContrast = document.getElementById("val-contrast");
const valSepia = document.getElementById("val-sepia");
const valGrayscale = document.getElementById("val-grayscale");
const btnToggleAdjustments = document.getElementById("btn-toggle-adjustments");
const adjustmentsPanel = document.getElementById("adjustments-panel");
const btnReset = document.getElementById("btn-reset");
const comfortStatus = document.getElementById("comfort-status");

// Initialize popup on load
document.addEventListener("DOMContentLoaded", () => {
  getCurrentTabDomain(() => {
    loadSettings();
    initEventListeners();
  });
});

// Extract current active tab's domain or file path
function getCurrentTabDomain(callback) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs && tabs[0] && tabs[0].url) {
      try {
        const url = new URL(tabs[0].url);
        if (url.protocol.startsWith("chrome") || url.protocol.startsWith("about") || url.protocol.startsWith("edge") || url.protocol === "chrome-extension:") {
          currentDomain = "";
        } else if (url.protocol === "file:") {
          currentDomain = url.href; // Use full file URL for local files
        } else {
          currentDomain = url.hostname;
        }
      } catch (e) {
        currentDomain = "";
      }
    } else {
      currentDomain = "";
    }
    callback();
  });
}

// Load configurations from storage
function loadSettings() {
  safeStorageGet(null, (settings) => {
    if (!settings) return;
    if (settings.theme === "kindle-paper") {
      settings.theme = "e-paper";
      safeStorageSet({ theme: "e-paper" });
    }
    const s = { ...DEFAULT_SETTINGS, ...settings };
    
    // Apply Master Toggle based on site whitelist state
    const isCurrentSiteActive = currentDomain ? (s.siteList[currentDomain] === true) : false;
    masterSwitch.checked = isCurrentSiteActive;
    updateBodyState(isCurrentSiteActive);
    
    // Set Active Theme Card
    let isPrimaryTheme = false;
    themeCards.forEach(card => {
      if (card.getAttribute("data-theme") === s.theme) {
        card.classList.add("active");
        isPrimaryTheme = true;
      } else {
        card.classList.remove("active");
      }
    });

    if (isPrimaryTheme) {
      moreThemesSelect.value = "";
      moreThemesSelect.classList.remove("select-active");
    } else {
      moreThemesSelect.value = s.theme;
      moreThemesSelect.classList.add("select-active");
    }

    // Set Slider values and labels
    sliderBrightness.value = s.brightness;
    valBrightness.textContent = `${s.brightness}%`;

    sliderContrast.value = s.contrast;
    valContrast.textContent = `${s.contrast}%`;

    sliderSepia.value = s.sepia;
    valSepia.textContent = `${s.sepia}%`;

    sliderGrayscale.value = s.grayscale;
    valGrayscale.textContent = `${s.grayscale}%`;
    
    updateStatusLabel(isCurrentSiteActive);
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

function applyPreset(theme, preset) {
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
    safeStorageSet({
      theme,
      brightness: preset.brightness,
      contrast: preset.contrast,
      sepia: preset.sepia,
      grayscale: preset.grayscale
    });
  } else {
    safeStorageSet({ theme });
  }
}

// Bind UI actions
function initEventListeners() {
  // Master Switch Action
  masterSwitch.addEventListener("change", () => {
    if (!currentDomain) {
      masterSwitch.checked = false;
      return;
    }
    const enabled = masterSwitch.checked;
    updateBodyState(enabled);
    updateStatusLabel(enabled);

    safeStorageGet("siteList", (data) => {
      const siteList = data && data.siteList ? { ...data.siteList } : {};
      if (enabled) {
        siteList[currentDomain] = true;
      } else {
        delete siteList[currentDomain];
      }
      safeStorageSet({ siteList });
    });
  });

  // Collapsible accordion toggle logic
  btnToggleAdjustments.addEventListener("click", () => {
    const isCollapsed = adjustmentsPanel.classList.toggle("collapsed");
    btnToggleAdjustments.classList.toggle("active", !isCollapsed);
  });

  // Slider change listeners (Updates in real-time)
  sliderBrightness.addEventListener("input", () => {
    const val = sliderBrightness.value;
    valBrightness.textContent = `${val}%`;
    safeStorageSet({ brightness: parseInt(val) });
  });

  sliderContrast.addEventListener("input", () => {
    const val = sliderContrast.value;
    valContrast.textContent = `${val}%`;
    safeStorageSet({ contrast: parseInt(val) });
  });

  sliderSepia.addEventListener("input", () => {
    const val = sliderSepia.value;
    valSepia.textContent = `${val}%`;
    safeStorageSet({ sepia: parseInt(val) });
  });

  sliderGrayscale.addEventListener("input", () => {
    const val = sliderGrayscale.value;
    valGrayscale.textContent = `${val}%`;
    safeStorageSet({ grayscale: parseInt(val) });
  });

  // Theme card select action
  themeCards.forEach(card => {
    card.addEventListener("click", () => {
      if (document.body.classList.contains("aura-off")) return;
      
      const theme = card.getAttribute("data-theme");
      themeCards.forEach(c => c.classList.remove("active"));
      card.classList.add("active");
      
      // Clear select dropdown styling and value
      moreThemesSelect.value = "";
      moreThemesSelect.classList.remove("select-active");
      
      // Load baseline presets for selected theme
      const preset = THEME_PRESETS[theme];
      applyPreset(theme, preset);
    });
  });

  // Theme dropdown select action
  moreThemesSelect.addEventListener("change", () => {
    if (document.body.classList.contains("aura-off")) {
      // Revert select back to placeholder/empty
      moreThemesSelect.value = "";
      return;
    }
    const theme = moreThemesSelect.value;
    if (!theme) return;

    // De-activate all main cards
    themeCards.forEach(c => c.classList.remove("active"));
    moreThemesSelect.classList.add("select-active");

    const preset = THEME_PRESETS[theme];
    applyPreset(theme, preset);
  });



  // Reset defaults action
  btnReset.addEventListener("click", () => {
    if (confirm("Reset all settings to default?")) {
      safeStorageSet(DEFAULT_SETTINGS, () => {
        loadSettings();
      });
    }
  });
}
