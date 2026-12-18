import { pythonURI, javaURI, fetchOptions } from './config.js';

export function initInlineCMS(pageKey, hooks = {}) {
  let isEditing = false;
  let originalSnapshot = {};
  let activeLinkEl = null;
  let activeImgEl = null;
  let activeBgEl = null;

  function applyImageHoverText(img, rawText) {
    if (!img) return;
    const text = String(rawText || '').trim();
    img.dataset.cmsHoverText = text;

    const existingWrap = img.parentElement && img.parentElement.classList.contains('ncs-cms-img-hover-wrap')
      ? img.parentElement
      : null;

    if (!text) {
      if (existingWrap) {
        const overlay = existingWrap.querySelector('.ncs-cms-img-hover-overlay');
        if (overlay) overlay.remove();
        existingWrap.parentNode?.insertBefore(img, existingWrap);
        existingWrap.remove();
      }
      return;
    }

    let wrap = existingWrap;
    if (!wrap) {
      wrap = document.createElement('span');
      wrap.className = 'ncs-cms-img-hover-wrap';
      if (img.classList.contains('ncs-home-pillar-img')) {
        wrap.classList.add('ncs-cms-img-hover-wrap--pillar');
      }
      wrap.setAttribute('tabindex', '0');
      const computedRadius = window.getComputedStyle(img).borderRadius;
      if (computedRadius && computedRadius !== '0px') {
        wrap.style.borderRadius = computedRadius;
      }
      img.parentNode?.insertBefore(wrap, img);
      wrap.appendChild(img);
    }

    let overlay = wrap.querySelector('.ncs-cms-img-hover-overlay');
    if (!overlay) {
      overlay = document.createElement('span');
      overlay.className = 'ncs-cms-img-hover-overlay';
      const inner = document.createElement('span');
      inner.className = 'ncs-cms-img-hover-text';
      overlay.appendChild(inner);
      wrap.appendChild(overlay);
    }
    const textEl = overlay.querySelector('.ncs-cms-img-hover-text');
    if (textEl) textEl.textContent = text;
  }

  function applyBgImage(el, url) {
    if (!el) return;
    el.dataset.cmsBgUrl = url || '';
    if (!url) {
      el.style.backgroundImage = '';
      return;
    }
    const overlay = el.dataset.cmsBgOverlay;
    el.style.backgroundImage = overlay ? `${overlay}, url("${url}")` : `url("${url}")`;
  }

  // 1. Check Admin Access (strictly gated to Admin/Teacher)
  async function checkAdminAccess() {
    const adminBar = document.getElementById('inline-admin-bar');
    if (adminBar) adminBar.style.display = 'none';
    try {
      const res = await fetch(`${pythonURI}/api/id`, fetchOptions);
      if (res.ok) {
        const user = await res.json();
        const isAdmin = Boolean(
          user && (
            user.role === 'Admin' ||
            user.role === 'Teacher' ||
            user.admin === true ||
            (Array.isArray(user.roles) && user.roles.includes('Admin'))
          )
        );
        if (isAdmin && adminBar) {
          adminBar.style.display = 'flex';
        }
      }
    } catch (e) {
      if (adminBar) adminBar.style.display = 'none';
    }
  }

  // 2. Load Saved Content (Text, Links, Images, and Background Banners)
  const CMS_CACHE_KEY = `ncsncf_cms_cache_${pageKey}`;
  const TRANSPARENT_PX = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  function revealCmsContent() {
    if (window.__ncsCmsFallbackTimer) {
      window.clearTimeout(window.__ncsCmsFallbackTimer);
      window.__ncsCmsFallbackTimer = null;
    }
    document.querySelectorAll('img[data-cms-fallback-src]').forEach((img) => {
      const cur = img.getAttribute('src') || '';
      if (!cur || cur === TRANSPARENT_PX) {
        img.setAttribute('src', img.dataset.cmsFallbackSrc);
      }
    });
    document.documentElement.classList.remove('ncs-cms-pending');
  }

  function waitForCmsImages(imgs, maxMs = 280) {
    const pending = imgs.filter((img) => img && !img.complete);
    if (pending.length === 0) return Promise.resolve();
    return Promise.race([
      Promise.all(
        pending.map(
          (img) =>
            new Promise((resolve) => {
              img.addEventListener('load', resolve, { once: true });
              img.addEventListener('error', resolve, { once: true });
            })
        )
      ),
      new Promise((resolve) => setTimeout(resolve, maxMs))
    ]);
  }

  async function loadPageContent() {
    try {
      const response = await fetch(`${pythonURI}/api/page-content/${pageKey}`, fetchOptions);
      if (!response.ok) {
        revealCmsContent();
        return;
      }
      const data = await response.json();

      try {
        window.localStorage.setItem(CMS_CACHE_KEY, JSON.stringify(data));
      } catch (_) {}

      document.querySelectorAll('[data-cms-key]').forEach((el) => {
        const key = el.getAttribute('data-cms-key');
        const saved = data[key];
        if (saved === undefined || saved === null) return;

        if (el.dataset.cmsLink === 'true' && typeof saved === 'object') {
          if (saved.text !== undefined) el.innerHTML = saved.text;
          if (saved.href !== undefined) el.setAttribute('href', saved.href);
          el.dataset.cmsHidden = saved.hidden ? 'true' : 'false';
          if (saved.hidden) {
            el.style.setProperty('display', 'none', 'important');
          } else {
            el.style.removeProperty('display');
          }
        } else if (typeof saved === 'string') {
          el.innerHTML = saved;
        }
      });

      const updatedImgs = [];
      document.querySelectorAll('[data-cms-img]').forEach((img) => {
        const key = img.getAttribute('data-cms-img');
        const saved = data[key];
        if (saved) {
          const nextSrc = (typeof saved === 'object' && saved.src)
            ? saved.src
            : (typeof saved === 'string' ? saved : '');
          if (nextSrc && img.getAttribute('src') !== nextSrc) {
            img.setAttribute('src', nextSrc);
            updatedImgs.push(img);
          }
          if (typeof saved === 'object' && saved.alt !== undefined) {
            img.setAttribute('alt', saved.alt);
          }
          if (typeof saved === 'object' && saved.hoverText !== undefined) {
            applyImageHoverText(img, saved.hoverText);
          } else {
            applyImageHoverText(img, '');
          }
        } else if (img.dataset.cmsFallbackSrc && img.getAttribute('src') === TRANSPARENT_PX) {
          img.setAttribute('src', img.dataset.cmsFallbackSrc);
          updatedImgs.push(img);
          applyImageHoverText(img, '');
        } else {
          applyImageHoverText(img, '');
        }
      });

      document.querySelectorAll('[data-cms-bg]').forEach((el) => {
        const key = el.getAttribute('data-cms-bg');
        const saved = data[key];
        if (!saved) return;

        const url = typeof saved === 'object' ? saved.src : saved;
        if (url) applyBgImage(el, url);
      });

      if (typeof hooks.onLoad === 'function') {
        try {
          hooks.onLoad(data);
        } catch (hookErr) {
          console.error('CMS onLoad hook error:', hookErr);
        }
      }

      if (document.documentElement.classList.contains('ncs-cms-pending') && updatedImgs.length > 0) {
        await waitForCmsImages(updatedImgs, 280);
      }
      revealCmsContent();
    } catch (err) {
      console.log(`Using default static layout for ${pageKey}.`);
      if (typeof hooks.onLoad === 'function') {
        try {
          hooks.onLoad({});
        } catch (_) {}
      }
      revealCmsContent();
    }
  }

  // 3. Floating Link Popover
  function getOrCreateLinkPopover() {
    let pop = document.getElementById('cms-link-popover');
    if (pop) return pop;

    pop = document.createElement('div');
    pop.id = 'cms-link-popover';
    pop.className = 'ocs_card';
    pop.style.cssText = 'display:none; position:fixed; z-index:10000; width:280px; padding:12px;';
    pop.innerHTML = `
      <label class="ocs_description" for="cms-link-url-input" style="display:block; margin-bottom:4px;">Link Destination URL</label>
      <input type="text" id="cms-link-url-input" placeholder="/calendar/ or https://..." style="width:100%; box-sizing:border-box; margin-bottom:10px; padding:6px;">
      <div style="display:flex; justify-content:space-between; gap:8px;">
        <button type="button" id="cms-link-hide-btn" class="ocs_btn">Remove Link</button>
        <button type="button" id="cms-link-done-btn" class="ocs_btn" data-hook="save">Done</button>
      </div>
    `;
    document.body.appendChild(pop);

    document.getElementById('cms-link-url-input').addEventListener('input', (e) => {
      if (activeLinkEl) activeLinkEl.setAttribute('href', e.target.value);
    });

    document.getElementById('cms-link-hide-btn').addEventListener('click', () => {
      if (!activeLinkEl) return;
      const nextHidden = activeLinkEl.dataset.cmsHidden !== 'true';
      activeLinkEl.dataset.cmsHidden = nextHidden ? 'true' : 'false';
      activeLinkEl.style.opacity = nextHidden ? '0.45' : '1';
      activeLinkEl.style.textDecoration = nextHidden ? 'line-through' : '';
      document.getElementById('cms-link-hide-btn').textContent = nextHidden ? 'Restore Link' : 'Remove Link';
    });

    document.getElementById('cms-link-done-btn').addEventListener('click', closeLinkPopover);
    return pop;
  }

  function closeLinkPopover() {
    const pop = document.getElementById('cms-link-popover');
    if (pop) pop.style.display = 'none';
    activeLinkEl = null;
  }

  function openLinkPopoverFor(linkEl) {
    closeImageModal();
    activeLinkEl = linkEl;
    const pop = getOrCreateLinkPopover();
    const rect = linkEl.getBoundingClientRect();

    const topPos = rect.bottom + 140 > window.innerHeight
      ? Math.max(12, rect.top - 135)
      : rect.bottom + 10;
    const leftPos = Math.max(12, Math.min(rect.left, window.innerWidth - 300));

    pop.style.top = `${topPos}px`;
    pop.style.left = `${leftPos}px`;
    pop.style.display = 'block';

    document.getElementById('cms-link-url-input').value = linkEl.getAttribute('href') || '';
    const isHidden = linkEl.dataset.cmsHidden === 'true';
    document.getElementById('cms-link-hide-btn').textContent = isHidden ? 'Restore Link' : 'Remove Link';
  }

  // 4. Image Swap Modal + /api/media Gallery Picker
  function getOrCreateImageModal() {
    let modal = document.getElementById('cms-image-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'cms-image-modal';
    modal.style.cssText = 'display:none; position:fixed; inset:0; z-index:10001; background:rgba(0,0,0,0.65); align-items:center; justify-content:center; padding:1rem;';
    modal.innerHTML = `
      <div class="ocs_card" style="width:100%; max-width:540px; max-height:85vh; overflow-y:auto; padding:1.25rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 id="cms-img-modal-title" style="margin:0;">Replace Image</h3>
          <button type="button" id="cms-img-close-btn" class="ocs_btn">✕</button>
        </div>

        <label class="ocs_description" for="cms-img-url-input" style="display:block; margin-bottom:4px;">Image URL</label>
        <input type="text" id="cms-img-url-input" placeholder="https://... or /images/..." style="width:100%; box-sizing:border-box; margin-bottom:10px; padding:6px;">

        <div id="cms-img-alt-group">
          <label class="ocs_description" for="cms-img-alt-input" style="display:block; margin-bottom:4px;">Image Description (Alt Text)</label>
          <input type="text" id="cms-img-alt-input" placeholder="Brief description of the photo" style="width:100%; box-sizing:border-box; margin-bottom:12px; padding:6px;">
        </div>

        <div id="cms-img-hover-group">
          <label class="ocs_description" for="cms-img-hover-input" style="display:block; margin-bottom:4px;">Hover Overlay Text (Optional — appears on image hover)</label>
          <textarea id="cms-img-hover-input" rows="2" placeholder="Leave blank for no hover text" style="width:100%; box-sizing:border-box; margin-bottom:12px; padding:6px; resize:vertical;"></textarea>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <span class="ocs_description">Or Pick From Uploaded Media</span>
          <button type="button" id="cms-img-refresh-media" class="ocs_btn">Refresh</button>
        </div>
        <div id="cms-media-gallery" class="ocs_grid" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(110px, 1fr)); gap:8px; max-height:210px; overflow-y:auto; margin-bottom:12px;">
          <div class="ocs_description" style="grid-column:1/-1; text-align:center;">Loading uploaded media...</div>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:8px;">
          <button type="button" id="cms-img-cancel-btn" class="ocs_btn">Cancel</button>
          <button type="button" id="cms-img-apply-btn" class="ocs_btn" data-hook="save">Apply Image</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('cms-img-close-btn').addEventListener('click', closeImageModal);
    document.getElementById('cms-img-cancel-btn').addEventListener('click', closeImageModal);
    document.getElementById('cms-img-refresh-media').addEventListener('click', loadMediaGallery);

    document.getElementById('cms-img-apply-btn').addEventListener('click', () => {
      const newSrc = document.getElementById('cms-img-url-input').value.trim();
      const newAlt = document.getElementById('cms-img-alt-input').value.trim();
      const newHoverText = (document.getElementById('cms-img-hover-input')?.value || '').trim();

      if (activeImgEl) {
        if (newSrc) activeImgEl.setAttribute('src', newSrc);
        activeImgEl.setAttribute('alt', newAlt);
        applyImageHoverText(activeImgEl, newHoverText);
      } else if (activeBgEl) {
        applyBgImage(activeBgEl, newSrc);
      }
      closeImageModal();
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeImageModal();
    });

    return modal;
  }

  async function loadMediaGallery() {
    const gallery = document.getElementById('cms-media-gallery');
    if (!gallery) return;
    gallery.innerHTML = `<div class="ocs_description" style="grid-column:1/-1; text-align:center;">Loading uploaded media...</div>`;

    try {
      const res = await fetch(`${pythonURI}/api/media`, fetchOptions);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = await res.json();
      const list = Array.isArray(items) ? items : (items.media || []);

      if (list.length === 0) {
        gallery.innerHTML = `<div class="ocs_description" style="grid-column:1/-1; text-align:center;">No uploaded images in /api/media yet. Paste an image URL above.</div>`;
        return;
      }

      gallery.innerHTML = '';
      list.forEach((m) => {
        const rawUrl = m.url || m.image_url || m.file_path || '';
        if (!rawUrl) return;
        const fullUrl = rawUrl.startsWith('http') ? rawUrl : `${pythonURI}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
        const label = m.title || m.filename || 'Media item';

        const thumb = document.createElement('button');
        thumb.type = 'button';
        thumb.className = 'ocs_btn';
        thumb.style.cssText = 'height:auto; flex-direction:column; padding:4px;';
        thumb.innerHTML = `
          <img src="${fullUrl}" alt="${label}" style="width:100%; height:70px; object-fit:cover; margin-bottom:4px;">
          <span style="font-size:0.75rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%;">${label}</span>
        `;
        thumb.addEventListener('click', () => {
          document.getElementById('cms-img-url-input').value = fullUrl;
          if (!document.getElementById('cms-img-alt-input').value.trim()) {
            document.getElementById('cms-img-alt-input').value = label;
          }
          gallery.querySelectorAll('button').forEach((b) => { b.style.outline = ''; });
          thumb.style.outline = '2px solid #8B3A3A';
        });
        gallery.appendChild(thumb);
      });
    } catch (err) {
      gallery.innerHTML = `<div class="ocs_description" style="grid-column:1/-1; text-align:center;">Could not load /api/media gallery. Paste an image URL above.</div>`;
    }
  }

  function openImageModalFor(imgEl) {
    closeLinkPopover();
    activeBgEl = null;
    activeImgEl = imgEl;
    const modal = getOrCreateImageModal();
    document.getElementById('cms-img-modal-title').textContent = 'Edit Image & Hover Text';
    document.getElementById('cms-img-alt-group').style.display = 'block';
    const hoverGroup = document.getElementById('cms-img-hover-group');
    if (hoverGroup) hoverGroup.style.display = 'block';
    document.getElementById('cms-img-url-input').value = imgEl.getAttribute('src') || '';
    document.getElementById('cms-img-alt-input').value = imgEl.getAttribute('alt') || '';
    const hoverInput = document.getElementById('cms-img-hover-input');
    if (hoverInput) hoverInput.value = imgEl.dataset.cmsHoverText || '';
    modal.style.display = 'flex';
    loadMediaGallery();
  }

  function openBgModalFor(bgEl) {
    closeLinkPopover();
    activeImgEl = null;
    activeBgEl = bgEl;
    const modal = getOrCreateImageModal();
    document.getElementById('cms-img-modal-title').textContent = 'Change Banner Image';
    document.getElementById('cms-img-alt-group').style.display = 'none';
    const hoverGroup = document.getElementById('cms-img-hover-group');
    if (hoverGroup) hoverGroup.style.display = 'none';
    document.getElementById('cms-img-url-input').value = bgEl.dataset.cmsBgUrl || '';
    document.getElementById('cms-img-alt-input').value = '';
    const hoverInput = document.getElementById('cms-img-hover-input');
    if (hoverInput) hoverInput.value = '';
    modal.style.display = 'flex';
    loadMediaGallery();
  }

  function closeImageModal() {
    const modal = document.getElementById('cms-image-modal');
    if (modal) modal.style.display = 'none';
    activeImgEl = null;
    activeBgEl = null;
  }

  // Inline overlay badge attached directly to [data-cms-bg] elements during edit mode
  function setBgInlineBadge(bgEl, enable) {
    let badge = bgEl.querySelector('.cms-bg-inline-badge');
    if (!enable) {
      if (badge) badge.remove();
      if (bgEl.dataset.cmsPrevPosition !== undefined) {
        bgEl.style.position = bgEl.dataset.cmsPrevPosition;
        delete bgEl.dataset.cmsPrevPosition;
      }
      return;
    }

    if (getComputedStyle(bgEl).position === 'static') {
      bgEl.dataset.cmsPrevPosition = bgEl.style.position || '';
      bgEl.style.position = 'relative';
    }

    if (!badge) {
      badge = document.createElement('button');
      badge.type = 'button';
      badge.className = 'ocs_btn ocs_btn--compact cms-bg-inline-badge';
      badge.textContent = 'Change Banner';
      badge.style.cssText = 'position:absolute; top:14px; right:14px; z-index:20; box-shadow:0 4px 12px rgba(0,0,0,0.35);';
      bgEl.appendChild(badge);
    }
  }

  // 5. Toggle Inline Edit Mode
  function setInlineEditMode(enable) {
    isEditing = enable;

    const toggleBtn = document.getElementById('inline-edit-toggle');
    const saveBtn = document.getElementById('inline-save-btn');
    const cancelBtn = document.getElementById('inline-cancel-btn');
    const statusEl = document.getElementById('inline-edit-status');

    document.querySelectorAll('[data-cms-key]').forEach((el) => {
      const key = el.getAttribute('data-cms-key');
      if (enable) {
        if (el.dataset.cmsLink === 'true') {
          const isHidden = el.dataset.cmsHidden === 'true';
          originalSnapshot[key] = {
            text: el.innerHTML,
            href: el.getAttribute('href') || '',
            hidden: isHidden
          };
          if (isHidden) {
            el.style.setProperty('display', 'inline-block', 'important');
            el.style.opacity = '0.45';
            el.style.textDecoration = 'line-through';
          }
        } else {
          originalSnapshot[key] = el.innerHTML;
        }
        el.setAttribute('contenteditable', 'true');
        el.style.outline = '2px dashed #D7C4B7';
        el.style.outlineOffset = '4px';
      } else {
        el.removeAttribute('contenteditable');
        el.style.outline = '';
        el.style.outlineOffset = '';
        if (el.dataset.cmsLink === 'true') {
          const isHidden = el.dataset.cmsHidden === 'true';
          el.style.opacity = '';
          el.style.textDecoration = '';
          if (isHidden) {
            el.style.setProperty('display', 'none', 'important');
          } else {
            el.style.removeProperty('display');
          }
        }
      }
    });

    document.querySelectorAll('[data-cms-img]').forEach((img) => {
      const key = img.getAttribute('data-cms-img');
      if (enable) {
        originalSnapshot[key] = {
          src: img.getAttribute('src') || '',
          alt: img.getAttribute('alt') || '',
          hoverText: img.dataset.cmsHoverText || ''
        };
        img.style.outline = '2px dashed #D7C4B7';
        img.style.outlineOffset = '4px';
        img.style.cursor = 'pointer';
      } else {
        img.style.outline = '';
        img.style.outlineOffset = '';
        img.style.cursor = '';
      }
    });

    document.querySelectorAll('[data-cms-bg]').forEach((el) => {
      const key = el.getAttribute('data-cms-bg');
      if (enable) {
        originalSnapshot[key] = el.dataset.cmsBgUrl || '';
        el.style.outline = '2px dashed #D7C4B7';
        el.style.outlineOffset = '-4px';
        el.style.cursor = 'pointer';
      } else {
        el.style.outline = '';
        el.style.outlineOffset = '';
        el.style.cursor = '';
      }
      setBgInlineBadge(el, enable);
    });

    if (!enable) {
      closeLinkPopover();
      closeImageModal();
    }

    if (typeof hooks.onEditModeChange === 'function') {
      try {
        hooks.onEditModeChange(enable);
      } catch (hookErr) {
        console.error('CMS onEditModeChange hook error:', hookErr);
      }
    }

    if (toggleBtn) toggleBtn.style.display = enable ? 'none' : 'inline-flex';
    if (saveBtn) saveBtn.style.display = enable ? 'inline-flex' : 'none';
    if (cancelBtn) cancelBtn.style.display = enable ? 'inline-flex' : 'none';
    if (statusEl) {
      statusEl.textContent = enable ? 'Click banner, text, links, or images to edit' : '';
    }
  }

  // 6. Save All Edits
  async function saveAllInlineEdits() {
    const statusEl = document.getElementById('inline-edit-status');
    const saveBtn = document.getElementById('inline-save-btn');
    if (saveBtn) saveBtn.disabled = true;
    if (statusEl) statusEl.textContent = 'Saving...';

    const payload = {};
    document.querySelectorAll('[data-cms-key]').forEach((el) => {
      const key = el.getAttribute('data-cms-key');
      if (el.dataset.cmsLink === 'true') {
        payload[key] = {
          text: el.innerHTML.trim(),
          href: el.getAttribute('href') || '',
          hidden: el.dataset.cmsHidden === 'true'
        };
      } else {
        payload[key] = el.innerHTML.trim();
      }
    });

    document.querySelectorAll('[data-cms-img]').forEach((img) => {
      const key = img.getAttribute('data-cms-img');
      payload[key] = {
        src: img.getAttribute('src') || '',
        alt: img.getAttribute('alt') || '',
        hoverText: img.dataset.cmsHoverText || ''
      };
    });

    document.querySelectorAll('[data-cms-bg]').forEach((el) => {
      const key = el.getAttribute('data-cms-bg');
      payload[key] = el.dataset.cmsBgUrl || '';
    });

    if (typeof hooks.onSave === 'function') {
      try {
        hooks.onSave(payload);
      } catch (hookErr) {
        console.error('CMS onSave hook error:', hookErr);
      }
    }

    try {
      const res = await fetch(`${pythonURI}/api/page-content/${pageKey}`, {
        ...fetchOptions,
        method: 'POST',
        headers: {
          ...(fetchOptions?.headers || {}),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errText}`);
      }

      try {
        window.localStorage.setItem(CMS_CACHE_KEY, JSON.stringify(payload));
      } catch (_) {}

      if (typeof hooks.onCancel === 'function') {
      try {
        hooks.onCancel();
      } catch (hookErr) {
        console.error('CMS onCancel hook error:', hookErr);
      }
    }

    setInlineEditMode(false);
      if (statusEl) {
        statusEl.textContent = 'Saved successfully!';
        setTimeout(() => { statusEl.textContent = ''; }, 3000);
      }
    } catch (err) {
      console.error("Save error details:", err);
      if (statusEl) statusEl.textContent = `Save failed (${err.message})`;
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  // 7. Cancel Edits
  function cancelInlineEdits() {
    document.querySelectorAll('[data-cms-key]').forEach((el) => {
      const key = el.getAttribute('data-cms-key');
      const snap = originalSnapshot[key];
      if (snap === undefined) return;

      if (el.dataset.cmsLink === 'true' && typeof snap === 'object') {
        el.innerHTML = snap.text;
        el.setAttribute('href', snap.href);
        el.dataset.cmsHidden = snap.hidden ? 'true' : 'false';
      } else {
        el.innerHTML = snap;
      }
    });

    document.querySelectorAll('[data-cms-img]').forEach((img) => {
      const key = img.getAttribute('data-cms-img');
      const snap = originalSnapshot[key];
      if (snap && typeof snap === 'object') {
        img.setAttribute('src', snap.src);
        img.setAttribute('alt', snap.alt);
        applyImageHoverText(img, snap.hoverText || '');
      }
    });

    document.querySelectorAll('[data-cms-bg]').forEach((el) => {
      const key = el.getAttribute('data-cms-bg');
      const snap = originalSnapshot[key];
      if (snap !== undefined) {
        applyBgImage(el, snap);
      }
    });

    if (typeof hooks.onCancel === 'function') {
      try {
        hooks.onCancel();
      } catch (hookErr) {
        console.error('CMS onCancel hook error:', hookErr);
      }
    }

    setInlineEditMode(false);
  }

  document.getElementById('inline-edit-toggle')?.addEventListener('click', () => setInlineEditMode(true));
  document.getElementById('inline-save-btn')?.addEventListener('click', saveAllInlineEdits);
  document.getElementById('inline-cancel-btn')?.addEventListener('click', cancelInlineEdits);

  document.addEventListener('click', (e) => {
    if (!isEditing) return;

    const imgEl =
      e.target.closest('img[data-cms-img]') ||
      e.target.closest('.ncs-cms-img-hover-wrap')?.querySelector('img[data-cms-img]');
    if (imgEl) {
      e.preventDefault();
      e.stopPropagation();
      openImageModalFor(imgEl);
      return;
    }

    const linkEl = e.target.closest('[data-cms-link="true"]');
    if (linkEl) {
      e.preventDefault();
      e.stopPropagation();
      openLinkPopoverFor(linkEl);
      return;
    }

    const bgBadge = e.target.closest('.cms-bg-inline-badge');
    if (bgBadge) {
      e.preventDefault();
      e.stopPropagation();
      const bgEl = bgBadge.closest('[data-cms-bg]');
      if (bgEl) openBgModalFor(bgEl);
      return;
    }

    const bgEl = e.target.closest('[data-cms-bg]');
    if (bgEl && !e.target.closest('[data-cms-key], a, button')) {
      e.preventDefault();
      e.stopPropagation();
      openBgModalFor(bgEl);
      return;
    }

    if (!e.target.closest('#cms-link-popover')) {
      closeLinkPopover();
    }
  }, true);

  document.addEventListener('focusin', (e) => {
    if (!isEditing) return;
    const linkEl = e.target.closest('[data-cms-link="true"]');
    if (linkEl) {
      openLinkPopoverFor(linkEl);
    }
  });

  document.addEventListener('paste', (e) => {
    if (isEditing && e.target.closest('[data-cms-key]')) {
      e.preventDefault();
      const plainText = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, plainText);
    }
  });

  checkAdminAccess();
  loadPageContent();

  return {
    openImageModalFor,
    applyImageHoverText,
    isEditing: () => isEditing
  };
}