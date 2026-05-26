// AuraDark Content Script - content/content.js

// Inject page-level script to override window.matchMedia for prefers-color-scheme
const injectScript = () => {
  const scriptId = 'aura-dark-injected-script';
  if (document.getElementById(scriptId)) return;
  
  const script = document.createElement('script');
  script.id = scriptId;
  script.textContent = `
    (function() {
      const originalMatchMedia = window.matchMedia;
      window.matchMedia = function(query) {
        const isAuraActive = document.documentElement.classList.contains('aura-dark-active');
        const isForceNative = document.documentElement.classList.contains('aura-force-native-dark');
        if (isAuraActive && isForceNative && query && (query.includes('prefers-color-scheme: dark') || query.includes('prefers-color-scheme:dark'))) {
          return {
            matches: true,
            media: query,
            onchange: null,
            addListener: function() {},
            removeListener: function() {},
            addEventListener: function() {},
            removeEventListener: function() {},
            dispatchEvent: function() { return true; }
          };
        } else if (isAuraActive && isForceNative && query && (query.includes('prefers-color-scheme: light') || query.includes('prefers-color-scheme:light'))) {
          return {
            matches: false,
            media: query,
            onchange: null,
            addListener: function() {},
            removeListener: function() {},
            addEventListener: function() {},
            removeEventListener: function() {},
            dispatchEvent: function() { return true; }
          };
        }
        return originalMatchMedia.apply(this, arguments);
      };
    })();
  `;
  (document.head || document.documentElement).appendChild(script);
};
injectScript();

let currentSettings = null;
let lastAppliedSettingsString = "";
let scanTimeout = null;
let observer = null;
let lastHtmlDarkState = null;
let lastBodyDarkState = null;

// Force native dark mode by setting attributes and class names
function forceNativeDarkMode(settings) {
  if (!settings || !isEnabledForSite(settings)) {
    removeNativeDarkForcing();
    return;
  }

  const { theme } = settings;
  if (theme === 'e-paper') {
    removeNativeDarkForcing();
    return;
  }

  const doc = document.documentElement;
  doc.classList.add('aura-force-native-dark');
  if (theme === 'oled-black') {
    doc.classList.add('aura-oled-mode');
  } else {
    doc.classList.remove('aura-oled-mode');
  }

  // Set color-scheme style & meta tag
  doc.style.setProperty('color-scheme', 'dark', 'important');
  let meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'color-scheme';
    meta.content = 'dark';
    meta.setAttribute('data-aura-added', 'true');
    document.head ? document.head.appendChild(meta) : doc.appendChild(meta);
  } else if (meta.content !== 'dark') {
    meta.setAttribute('data-original-content', meta.content);
    meta.content = 'dark';
  }

  // Add common dark class names & attributes to HTML and Body
  const darkClasses = ['dark', 'dark-mode', 'theme-dark', 'dark-theme'];
  darkClasses.forEach(cls => {
    if (!doc.classList.contains(cls)) {
      doc.classList.add(cls);
      doc.setAttribute('data-aura-added-class-' + cls, 'true');
    }
  });

  if (!doc.hasAttribute('data-theme')) {
    doc.setAttribute('data-theme', 'dark');
    doc.setAttribute('data-aura-added-attr-data-theme', 'true');
  }
  if (!doc.hasAttribute('theme')) {
    doc.setAttribute('theme', 'dark');
    doc.setAttribute('data-aura-added-attr-theme', 'true');
  }

  const body = document.body;
  if (body) {
    darkClasses.forEach(cls => {
      if (!body.classList.contains(cls)) {
        body.classList.add(cls);
        body.setAttribute('data-aura-added-class-' + cls, 'true');
      }
    });
    if (!body.hasAttribute('data-theme')) {
      body.setAttribute('data-theme', 'dark');
      body.setAttribute('data-aura-added-attr-data-theme', 'true');
    }
    if (!body.hasAttribute('theme')) {
      body.setAttribute('theme', 'dark');
      body.setAttribute('data-aura-added-attr-theme', 'true');
    }
  }
}

// Remove forced native dark mode attributes and classes
function removeNativeDarkForcing() {
  const doc = document.documentElement;
  doc.classList.remove('aura-force-native-dark', 'aura-oled-mode');
  doc.style.removeProperty('color-scheme');

  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    const original = meta.getAttribute('data-original-content');
    if (original) {
      meta.content = original;
      meta.removeAttribute('data-original-content');
    } else if (meta.getAttribute('data-aura-added') === 'true') {
      meta.remove();
    }
  }

  const darkClasses = ['dark', 'dark-mode', 'theme-dark', 'dark-theme'];
  darkClasses.forEach(cls => {
    if (doc.getAttribute('data-aura-added-class-' + cls) === 'true') {
      doc.classList.remove(cls);
      doc.removeAttribute('data-aura-added-class-' + cls);
    }
  });
  if (doc.getAttribute('data-aura-added-attr-data-theme') === 'true') {
    doc.removeAttribute('data-theme');
    doc.removeAttribute('data-aura-added-attr-data-theme');
  }
  if (doc.getAttribute('data-aura-added-attr-theme') === 'true') {
    doc.removeAttribute('theme');
    doc.removeAttribute('data-aura-added-attr-theme');
  }

  const body = document.body;
  if (body) {
    darkClasses.forEach(cls => {
      if (body.getAttribute('data-aura-added-class-' + cls) === 'true') {
        body.classList.remove(cls);
        body.removeAttribute('data-aura-added-class-' + cls);
      }
    });
    if (body.getAttribute('data-aura-added-attr-data-theme') === 'true') {
      body.removeAttribute('data-theme');
      body.removeAttribute('data-aura-added-attr-data-theme');
    }
    if (body.getAttribute('data-aura-added-attr-theme') === 'true') {
      body.removeAttribute('theme');
      body.removeAttribute('data-aura-added-attr-theme');
    }
  }
}

// Determine if dark mode is active on the current domain or local file
function isEnabledForSite(settings) {
  try {
    const url = new URL(window.location.href);
    let key = "";
    if (url.protocol === "file:") {
      key = url.href;
    } else {
      key = url.hostname;
    }
    // Enabled ONLY if explicitly set to true in siteList (whitelisting)
    return settings.siteList && settings.siteList[key] === true;
  } catch (e) {
    return false; // Default off on error
  }
}

// Detect if a site is already rendering in dark theme/mode
function detectIfSiteIsDark() {
  const docEl = document.documentElement;
  const bodyEl = document.body;
  if (!bodyEl) return false;

  // 1. Check data attributes or classes commonly used for dark mode, ignoring ones added by AuraDark
  const darkIndicators = ['dark', 'dark-mode', 'dark-theme', 'night', 'theme-dark'];
  for (const indicator of darkIndicators) {
    if (docEl.classList.contains(indicator) && docEl.getAttribute('data-aura-added-class-' + indicator) !== 'true') {
      return true;
    }
    if (docEl.getAttribute('data-theme') === indicator && docEl.getAttribute('data-aura-added-attr-data-theme') !== 'true') {
      return true;
    }
    if (docEl.getAttribute('theme') === indicator && docEl.getAttribute('data-aura-added-attr-theme') !== 'true') {
      return true;
    }

    if (bodyEl.classList.contains(indicator) && bodyEl.getAttribute('data-aura-added-class-' + indicator) !== 'true') {
      return true;
    }
    if (bodyEl.getAttribute('data-theme') === indicator && bodyEl.getAttribute('data-aura-added-attr-data-theme') !== 'true') {
      return true;
    }
    if (bodyEl.getAttribute('theme') === indicator && bodyEl.getAttribute('data-aura-added-attr-theme') !== 'true') {
      return true;
    }
  }

  // If AuraDark is active, temporarily disable it to measure native styles
  const isAuraActive = docEl.classList.contains('aura-dark-active');
  if (isAuraActive) {
    disconnectObserver();
    docEl.classList.remove('aura-dark-active');
  }

  // 2. Check computed background color of body or html
  let bodyBg = '';
  let docBg = '';
  try {
    bodyBg = window.getComputedStyle(bodyEl).backgroundColor;
    docBg = window.getComputedStyle(docEl).backgroundColor;
  } catch (e) {
    // Fail silently if styles cannot be computed (e.g. detached elements or iframe restrictions)
  }

  // Restore AuraDark class and observer
  if (isAuraActive) {
    docEl.classList.add('aura-dark-active');
    initObserver();
  }

  function getBrightness(colorStr) {
    if (!colorStr || colorStr === 'transparent' || colorStr === 'rgba(0, 0, 0, 0)') {
      return null;
    }
    const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
      const r = parseInt(match[1]);
      const g = parseInt(match[2]);
      const b = parseInt(match[3]);
      
      // Check for zero alpha transparency
      const alphaMatch = colorStr.match(/rgba?\(\d+,\s*\d+,\s*\d+,\s*([\d.]+)/);
      if (alphaMatch && parseFloat(alphaMatch[1]) === 0) {
        return null;
      }
      return 0.299 * r + 0.587 * g + 0.114 * b;
    }
    return null;
  }

  const bodyBrightness = getBrightness(bodyBg);
  const docBrightness = getBrightness(docBg);

  if (bodyBrightness !== null && bodyBrightness < 85) {
    return true;
  }
  if (docBrightness !== null && docBrightness < 85) {
    return true;
  }

  // 3. Check for color-scheme meta tag
  const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (colorSchemeMeta && colorSchemeMeta.getAttribute('data-aura-added') !== 'true' && colorSchemeMeta.getAttribute('data-original-content') !== 'dark') {
    const content = colorSchemeMeta.getAttribute('content');
    if (content && content.includes('dark') && !content.includes('light')) {
      return true;
    }
  }

  return false;
}

// Convert theme settings to CSS Custom Properties
function getThemeVars(settings, isAlreadyDark) {
  const { theme, brightness, contrast, sepia, grayscale } = settings;
  
  let tInvert = 0.9;
  let tHue = 180;
  let tBrightness = brightness / 100;
  let tContrast = contrast / 100;
  let tSepia = sepia / 100;
  let tGrayscale = grayscale / 100;
  let tBgColor = '#121212';
  let tOverlayColor = 'transparent';

  // Determine if we need to invert the page
  let shouldInvert = !isAlreadyDark;

  // E-Paper Mode: wants a light paper background.
  // If the site is already dark, we INVERT it (to make it light).
  // If the site is light, we do NOT invert it.
  if (theme === 'e-paper') {
    shouldInvert = isAlreadyDark;
  }

  if (!shouldInvert) {
    tInvert = 0;
    tHue = 0;
    tBgColor = 'transparent'; // maintain site's original background
  }

  switch (theme) {
    case 'oled-black':
      if (shouldInvert) {
        tInvert = 1.0;
        tHue = 180;
        tBgColor = '#000000';
      }
      break;
    case 'soft-dark':
      if (shouldInvert) {
        tInvert = 0.9;
        tHue = 180;
        tBgColor = '#121212';
      }
      break;
    case 'warm-sepia':
      if (shouldInvert) {
        tInvert = 0.85;
        tHue = 180;
        tBgColor = '#1c160c';
      }
      tSepia = Math.max(tSepia, 0.45);
      tOverlayColor = 'rgba(230, 160, 50, 0.05)';
      break;
    case 'midnight-blue':
      if (shouldInvert) {
        tInvert = 0.9;
        tHue = 195;
        tBgColor = '#0b0f19';
      }
      tOverlayColor = 'rgba(0, 100, 255, 0.03)';
      tGrayscale = Math.max(tGrayscale, 0.05);
      break;
    case 'forest-sage':
      if (shouldInvert) {
        tInvert = 0.88;
        tHue = 145;
        tBgColor = '#18201b';
      }
      tOverlayColor = 'rgba(76, 175, 80, 0.04)';
      tGrayscale = Math.max(tGrayscale, 0.1);
      break;
    case 'warm-amber': // Night Shift mode
      if (shouldInvert) {
        tInvert = 0.9;
        tHue = 180;
        tBgColor = '#1c1408';
      }
      tSepia = Math.max(tSepia, 0.75);
      tOverlayColor = 'rgba(255, 140, 0, 0.12)';
      break;
    case 'grayscale':
      if (shouldInvert) {
        tInvert = 0.9;
        tHue = 180;
        tBgColor = '#1a1a1a';
      }
      tGrayscale = 1.0;
      break;
    case 'black-and-white':
      if (shouldInvert) {
        tInvert = 0.95;
        tHue = 180;
        tBgColor = '#000000';
      }
      tGrayscale = 1.0;
      break;
    case 'e-paper':
      if (shouldInvert) {
        tInvert = 1.0;
        tHue = 0; // Pure invert, no hue rotation required
        tBgColor = '#0a0d14'; // inverts to warm paper #f5f2eb
      } else {
        tInvert = 0;
        tHue = 0;
        tBgColor = '#f5f2eb';
      }
      tGrayscale = 0.9; // E-Paper is mostly monochrome e-ink
      tSepia = 0.15; // Soft warm tint
      tOverlayColor = 'rgba(245, 242, 235, 0.04)';
      break;
  }

  return {
    '--aura-invert': tInvert,
    '--aura-hue-rotate': `${tHue}deg`,
    '--aura-hue-rotate-reverse': `${360 - tHue}deg`,
    '--aura-brightness': tBrightness,
    '--aura-contrast': tContrast,
    '--aura-sepia': tSepia,
    '--aura-grayscale': tGrayscale,
    '--aura-bg-color': tBgColor,
    '--aura-overlay-color': tOverlayColor
  };
}

// Apply settings directly to the document
function applySettings(settings) {
  if (settings && settings.theme === "kindle-paper") {
    settings.theme = "e-paper";
  }
  currentSettings = settings;
  const isEnabled = isEnabledForSite(settings);
  const doc = document.documentElement;

  if (!isEnabled) {
    // Disable dark mode styles
    doc.classList.remove('aura-dark-active');
    removeOverlay();
    disconnectObserver();
    removeNativeDarkForcing();
    lastAppliedSettingsString = ""; // Reset so it applies fresh if re-enabled
    return;
  }

  // Force native dark mode overrides early
  forceNativeDarkMode(settings);

  // Defer settings if body is not yet loaded
  if (!document.body) {
    const vars = getThemeVars(settings, false);
    for (const name in vars) {
      doc.style.setProperty(name, vars[name]);
    }
    doc.classList.add('aura-dark-active');
    document.addEventListener('DOMContentLoaded', () => {
      applySettings(settings);
    }, { once: true });
    return;
  }

  const isAlreadyDark = detectIfSiteIsDark();
  const settingsString = JSON.stringify(settings) + '|' + isAlreadyDark;

  if (settingsString === lastAppliedSettingsString) {
    return;
  }
  lastAppliedSettingsString = settingsString;

  // Set theme variable attributes on root
  const vars = getThemeVars(settings, isAlreadyDark);
  for (const name in vars) {
    doc.style.setProperty(name, vars[name]);
  }

  // Activate CSS filter rules
  doc.classList.add('aura-dark-active');
  
  // Inject/Update the Eye-Comfort Overlay
  ensureOverlay();
  
  // Start observing DOM modifications to handle background images dynamically
  initObserver();
  throttledScan();
}

// Ensure the comfort overlay exists in the DOM
function ensureOverlay() {
  let overlay = document.getElementById('aura-dark-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'aura-dark-overlay';
    // Append to documentElement so it covers everything including the body
    document.documentElement.appendChild(overlay);
  }
}

// Remove the overlay if it exists
function removeOverlay() {
  const overlay = document.getElementById('aura-dark-overlay');
  if (overlay) {
    overlay.remove();
  }
}

// Scan the document to detect elements that use CSS stylesheet background-images
// and force background overrides to pure black for OLED dark theme
function scanBackgroundImages() {
  // Query common container elements that might host styled background photos or need overrides
  const selectors = 'div, section, a, span, header, footer, article, aside, nav, body, main';
  const elements = document.querySelectorAll(selectors);
  
  const isOled = currentSettings && currentSettings.theme === 'oled-black';
  const isEnabled = currentSettings && isEnabledForSite(currentSettings);
  
  elements.forEach((el) => {
    // 1. Background image scanning (for re-inversion)
    if (!el.style.backgroundImage && !el.classList.contains('aura-reinvert-bg')) {
      try {
        const bg = window.getComputedStyle(el).backgroundImage;
        if (bg && bg !== 'none' && bg.startsWith('url(')) {
          el.classList.add('aura-reinvert-bg');
        }
      } catch (e) {}
    }
    
    // 2. OLED Black override for dark backgrounds on native dark sites
    if (isOled && isEnabled) {
      try {
        const style = window.getComputedStyle(el);
        const bgVal = style.backgroundColor;
        if (bgVal && bgVal !== 'transparent' && bgVal !== 'rgba(0, 0, 0, 0)') {
          const match = bgVal.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          if (match) {
            const r = parseInt(match[1]);
            const g = parseInt(match[2]);
            const b = parseInt(match[3]);
            
            // Check if background is dark gray/off-black (r, g, b < 40) but not already pure black
            if (r < 40 && g < 40 && b < 40 && (r > 0 || g > 0 || b > 0)) {
              el.style.setProperty('background-color', '#000000', 'important');
            }
          }
        }
      } catch (e) {}
    }
  });
}

// Throttled scan to keep DOM parsing fast
function throttledScan() {
  if (scanTimeout) return;
  scanTimeout = setTimeout(() => {
    scanTimeout = null;
    scanBackgroundImages();
  }, 600);
}

// Listen to added nodes for background styling and attribute changes for theme changes
function initObserver() {
  if (observer) return;
  observer = new MutationObserver((mutations) => {
    let shouldScan = false;
    let themeChanged = false;
    const darkIndicators = ['dark', 'dark-mode', 'dark-theme', 'night', 'theme-dark'];

    for (const m of mutations) {
      if (m.addedNodes.length > 0) {
        shouldScan = true;
      }
      if (m.type === 'attributes' && (m.target === document.documentElement || m.target === document.body)) {
        if (m.attributeName === 'data-theme' || m.attributeName === 'theme') {
          themeChanged = true;
        } else if (m.attributeName === 'class') {
          const className = m.target.className || "";
          const hasDarkKeyword = darkIndicators.some(ind => className.includes(ind));
          
          if (m.target === document.documentElement) {
            if (lastHtmlDarkState !== hasDarkKeyword) {
              lastHtmlDarkState = hasDarkKeyword;
              themeChanged = true;
            }
          } else {
            if (lastBodyDarkState !== hasDarkKeyword) {
              lastBodyDarkState = hasDarkKeyword;
              themeChanged = true;
            }
          }
        }
      }
    }
    if (themeChanged && currentSettings) {
      applySettings(currentSettings);
    } else if (shouldScan) {
      throttledScan();
    }
  });
  
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'data-theme', 'theme']
  });
}

function disconnectObserver() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
}

// Initial retrieval of settings
chrome.storage.local.get(null, (settings) => {
  if (chrome.runtime.lastError) {
    console.warn("AuraDark content script storage get error:", chrome.runtime.lastError.message);
    return;
  }
  // Apply settings once fetched
  if (settings && Object.keys(settings).length > 0) {
    applySettings(settings);
  }
});

// Listen to runtime update messages from the service worker or popup
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'AURA_DARK_SETTINGS_UPDATED') {
    applySettings(message.settings);
  }
});

// Re-evaluate and re-apply settings once the window and all stylesheets are fully loaded
window.addEventListener('load', () => {
  if (currentSettings) {
    applySettings(currentSettings);
  }
});
