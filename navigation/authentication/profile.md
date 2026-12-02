---
layout: profile
title: Your Profile
permalink: /profile
active_tab: profile
---

<!-- page formatting is fetched from the layout -->
<!-- this is the new profile page -->
<section id="preferences" class="user-preferences" aria-labelledby="ocs-prefs-title" style="margin-top: 2.5rem;">
  <h2 id="ocs-prefs-title">Site Preferences &amp; Cozy Themes</h2>
  <p>Personalize your appearance, font, and reading preferences across the entire site.</p>

  <div class="pref-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; margin: 1.25rem 0;">
    <div class="pref-card">
      <label for="ocs-cozy-preset"><strong>Cozy Theme Preset</strong></label>
      <select id="ocs-cozy-preset" style="width: 100%; margin-top: 0.4rem;">
        <option value="default">Cozy Foundation (Default)</option>
        <option value="warmCream">Warm Cream</option>
        <option value="cozyEvening">Cozy Evening</option>
        <option value="sageHearth">Sage Hearth</option>
      </select>
    </div>

    <div class="pref-card">
      <label for="ocs-font-family"><strong>Font Family</strong></label>
      <select id="ocs-font-family" style="width: 100%; margin-top: 0.4rem;">
        <option value="system">System Default</option>
        <option value="serif">Classic Serif</option>
        <option value="opendyslexic">OpenDyslexic / Readable</option>
      </select>
    </div>

    <div class="pref-card">
      <label for="ocs-font-size"><strong>Font Size (<span id="ocs-font-size-val">16</span>px)</strong></label>
      <input type="range" id="ocs-font-size" min="14" max="22" value="16" style="width: 100%; margin-top: 0.6rem;">
    </div>
  </div>

  <div class="pref-actions" style="display: flex; gap: 0.75rem; flex-wrap: wrap; align-items: center;">
    <button type="button" id="ocs-save-prefs" class="ocs__btn accent fill pill">Save Preferences</button>
    <button type="button" id="ocs-reset-prefs" class="ocs__btn outline pill">Restore Defaults</button>
    <span id="ocs-pref-status" aria-live="polite"></span>
  </div>
</section>

<script>
document.addEventListener('DOMContentLoaded', function () {
  const COZY_PRESETS = {
    default: null,
    warmCream: { backgroundColor: '#f7eedf', textColor: '#3d2827', accentColor: '#604140' },
    cozyEvening: { backgroundColor: '#2e2020', textColor: '#f7eedf', accentColor: '#fde047' },
    sageHearth: { backgroundColor: '#263529', textColor: '#f2f7f2', accentColor: '#d4e8c4' }
  };

  const presetEl = document.getElementById('ocs-cozy-preset');
  const fontEl = document.getElementById('ocs-font-family');
  const sizeEl = document.getElementById('ocs-font-size');
  const sizeVal = document.getElementById('ocs-font-size-val');
  const statusEl = document.getElementById('ocs-pref-status');

  function applyAndSave(prefs) {
    if (window.SitePreferences && typeof window.SitePreferences.apply === 'function') {
      window.SitePreferences.apply(prefs);
    }
    if (window.SitePreferences && typeof window.SitePreferences.save === 'function') {
      window.SitePreferences.save(prefs);
    }
  }

  if (sizeEl && sizeVal) {
    sizeEl.addEventListener('input', function () {
      sizeVal.textContent = sizeEl.value;
    });
  }

  document.getElementById('ocs-save-prefs')?.addEventListener('click', function () {
    const presetKey = presetEl ? presetEl.value : 'default';
    const theme = COZY_PRESETS[presetKey] || {};
    applyAndSave({
      ...theme,
      fontFamily: fontEl ? fontEl.value : 'system',
      fontSize: sizeEl ? Number(sizeEl.value) : 16
    });
    if (statusEl) statusEl.textContent = 'Preferences saved!';
  });

  document.getElementById('ocs-reset-prefs')?.addEventListener('click', function () {
    if (presetEl) presetEl.value = 'default';
    if (fontEl) fontEl.value = 'system';
    if (sizeEl) sizeEl.value = '16';
    if (sizeVal) sizeVal.textContent = '16';
    if (window.SitePreferences && typeof window.SitePreferences.reset === 'function') {
      window.SitePreferences.reset();
    }
    if (statusEl) statusEl.textContent = 'Defaults restored.';
  });
});
</script>
