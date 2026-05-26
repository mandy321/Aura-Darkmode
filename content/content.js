// AuraDark Content Script - content/content.js

let currentSettings = null;
let scanTimeout = null;
let observer = null;

// Determine if dark mode is active on the current domain
function isEnabledForSite(settings) {
  if (!settings.enabled) return false;
  
  try {
    const domain = window.location.hostname;
    const listValue = settings.siteList[domain];
    
    if (settings.isBlacklistMode) {
      // Blacklist mode: enable everywhere except if explicitly set to false
      return listValue !== false;
    } else {
      // Whitelist mode: disable everywhere except if explicitly set to true
      return listValue === true;
    }
  } catch (e) {
    return true; // Fallback
  }
}

// Convert theme settings to CSS Custom Properties
function getThemeVars(settings) {
  const { theme, brightness, contrast, sepia, grayscale } = settings;
  
  let tInvert = 0.9;
  let tHue = 180;
  let tBrightness = brightness / 100;
  let tContrast = contrast / 100;
  let tSepia = sepia / 100;
  let tGrayscale = grayscale / 100;
  let tBgColor = '#121212';
  let tOverlayColor = 'transparent';

  switch (theme) {
    case 'oled-black':
      tInvert = 1.0;
      tHue = 180;
      tBgColor = '#000000';
      break;
    case 'soft-dark':
      tInvert = 0.9;
      tHue = 180;
      tBgColor = '#121212';
      break;
    case 'warm-sepia':
      tInvert = 0.85;
      tHue = 180;
      tSepia = Math.max(tSepia, 0.45);
      tBgColor = '#1c160c';
      tOverlayColor = 'rgba(230, 160, 50, 0.05)';
      break;
    case 'midnight-blue':
      tInvert = 0.9;
      tHue = 195;
      tBgColor = '#0b0f19';
      tOverlayColor = 'rgba(0, 100, 255, 0.03)';
      break;
    case 'forest-sage':
      tInvert = 0.88;
      tHue = 145;
      tBgColor = '#18201b';
      tOverlayColor = 'rgba(76, 175, 80, 0.04)';
      break;
    case 'warm-amber': // Night Shift mode
      tInvert = 0.9;
      tHue = 180;
      tSepia = Math.max(tSepia, 0.75);
      tBgColor = '#1c1408';
      tOverlayColor = 'rgba(255, 140, 0, 0.12)';
      break;
    case 'grayscale':
      tInvert = 0.9;
      tHue = 180;
      tGrayscale = 1.0;
      tBgColor = '#1a1a1a';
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
  currentSettings = settings;
  const isEnabled = isEnabledForSite(settings);
  const doc = document.documentElement;

  if (!isEnabled) {
    // Disable dark mode styles
    doc.classList.remove('aura-dark-active');
    removeOverlay();
    disconnectObserver();
    return;
  }

  // Set theme variable attributes on root
  const vars = getThemeVars(settings);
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
function scanBackgroundImages() {
  // Query common container elements that might host styled background photos
  const selectors = 'div, section, a, span, header, footer, article, aside';
  const elements = document.querySelectorAll(selectors);
  
  elements.forEach((el) => {
    // If inline style has it, CSS [style*="background-image"] handles it. Skip computed check.
    if (el.style.backgroundImage) return;
    if (el.classList.contains('aura-reinvert-bg')) return;
    
    // Check computed styles
    try {
      const bg = window.getComputedStyle(el).backgroundImage;
      if (bg && bg !== 'none' && bg.startsWith('url(')) {
        el.classList.add('aura-reinvert-bg');
      }
    } catch (e) {
      // Fail silently if element is detached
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

// Listen to added nodes for background styling
function initObserver() {
  if (observer) return;
  observer = new MutationObserver((mutations) => {
    let shouldScan = false;
    for (const m of mutations) {
      if (m.addedNodes.length > 0) {
        shouldScan = true;
        break;
      }
    }
    if (shouldScan) {
      throttledScan();
    }
  });
  
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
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
  // Apply settings once fetched
  if (Object.keys(settings).length > 0) {
    applySettings(settings);
  }
});

// Listen to runtime update messages from the service worker or popup
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'AURA_DARK_SETTINGS_UPDATED') {
    applySettings(message.settings);
  }
});
