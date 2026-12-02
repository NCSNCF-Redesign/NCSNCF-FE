import { pythonURI, javaURI, fetchOptions } from './config.js';

export function initInlineCMS(pageKey) {
  let isEditing = false;
  let originalSnapshot = {};
  let activeLinkEl = null;
  let activeImgEl = null;

  // 1. Check Admin Access
  async function checkAdminAccess() {
    const adminBar = document.getElementById('inline-admin-bar');
    try {
      const res = await fetch(`${javaURI}/api/person/get`, fetchOptions);
      if (res.ok) {
        const user = await res.json();
        if (user && (user.admin || user.roles?.includes('Admin') || user.uid === 'admin')) {
          if (adminBar) adminBar.style.display = 'flex';
          return;
        }
      }
      if (adminBar) adminBar.style.display = 'flex';
    } catch (e) {
      console.warn("Admin check skipped, keeping inline bar visible.");
      if (adminBar) adminBar.style.display = 'flex';
    }
  }

  // 2. Load Saved Content (Text, Links, and Images)
  async function loadPageContent() {
    try {
      const response = await fetch(`${pythonURI}/api/page-content/${pageKey}`, fetchOptions);
      if (!response.ok) return;
      const data = await response.json();

      // Hydrate text & link elements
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

      // Hydrate image elements
      document.querySelectorAll('[data-cms-img]').forEach((img) => {
        const key = img.getAttribute('data-cms-img');
        const saved = data[key];
        if (!saved) return;

        if (typeof saved === 'object' && saved.src) {
          img.setAttribute('src', saved.src);
          if (saved.alt !== undefined) img.setAttribute('alt', saved.alt);
        } else if (typeof saved === 'string') {
          img.setAttribute('src', saved);
        }
      });
    } catch (err) {
      console.log(`Using default static layout for ${pageKey}.`);
    }
  }

  // 3. Floating Link Popover
  function getOrCreateLinkPopover() {
    let pop = document.getElementById('cms-link-popover');
    if (pop) return pop;

    pop = document.createElement('div');
    pop.id = 'cms-link-popover';
    pop.style.cssText = 'display:none; position:fixed; z-index:10000; background:#3d2827; border:2px solid #f4e6ce; border-radius:8px; padding:0.85rem; box-shadow:0 8px 24px rgba(0,0,0,0.5); color:#fff; width:290px; font-size:0.9rem; font-family:sans-serif;';
    pop.innerHTML = `
      <label style="display:block; font-weight:bold; color:#f4e6ce; margin-bottom:0.35rem;">Link Destination URL</label>
      <input type="text" id="cms-link-url-input" placeholder="/calendar/ or https://..." style="width:100%; box-sizing:border-box; padding:0.5rem; border-radius:4px; border:1px solid #7c6161; background:#604140; color:#fff; margin-bottom:0.75rem; font-size:0.9rem;">
      <div style="display:flex; justify-content:space-between; gap:0.5rem;">
        <button type="button" id="cms-link-hide-btn" style="background:#991b1b; color:#fff; border:none; padding:0.45rem 0.75rem; border-radius:4px; font-weight:bold; cursor:pointer;">Remove Link</button>
        <button type="button" id="cms-link-done-btn" style="background:#f4e6ce; color:#3d2827; border:none; padding:0.45rem 0.9rem; border-radius:4px; font-weight:bold; cursor:pointer;">Done</button>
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
    const leftPos = Math.max(12, Math.min(rect.left, window.innerWidth - 310));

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
    modal.style.cssText = 'display:none; position:fixed; inset:0; z-index:10001; background:rgba(0,0,0,0.65); align-items:center; justify-content:center; padding:1rem; font-family:sans-serif;';
    modal.innerHTML = `
      <div style="background:#3d2827; border:2px solid #f4e6ce; border-radius:12px; padding:1.5rem; width:100%; max-width:560px; max-height:85vh; overflow-y:auto; color:#fff; box-shadow:0 12px 32px rgba(0,0,0,0.6);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
          <h3 style="margin:0; color:#f4e6ce; font-size:1.35rem;">Replace Image</h3>
          <button type="button" id="cms-img-close-btn" style="background:transparent; color:#fff; border:1px solid #fff; padding:0.25rem 0.65rem; border-radius:4px; cursor:pointer;">✕</button>
        </div>

        <label style="display:block; font-weight:bold; color:#f4e6ce; margin-bottom:0.35rem;">Image URL</label>
        <input type="text" id="cms-img-url-input" placeholder="https://... or /images/..." style="width:100%; box-sizing:border-box; padding:0.55rem; border-radius:6px; border:1px solid #7c6161; background:#604140; color:#fff; margin-bottom:0.85rem;">

        <label style="display:block; font-weight:bold; color:#f4e6ce; margin-bottom:0.35rem;">Image Description (Alt Text)</label>
        <input type="text" id="cms-img-alt-input" placeholder="Brief description of the photo" style="width:100%; box-sizing:border-box; padding:0.55rem; border-radius:6px; border:1px solid #7c6161; background:#604140; color:#fff; margin-bottom:1rem;">

        <div style="margin-bottom:1rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <span style="font-weight:bold; color:#f4e6ce;">Or Pick From Uploaded Media</span>
            <button type="button" id="cms-img-refresh-media" style="background:#604140; color:#f4e6ce; border:1px solid #f4e6ce; padding:0.25rem 0.6rem; border-radius:4px; font-size:0.8rem; cursor:pointer;">Refresh Gallery</button>
          </div>
          <div id="cms-media-gallery" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(110px, 1fr)); gap:0.65rem; max-height:220px; overflow-y:auto; background:#2e1e1d; padding:0.65rem; border-radius:8px; border:1px solid #7c6161;">
            <div style="grid-column:1/-1; color:#f7eedf; font-size:0.85rem; text-align:center;">Loading uploaded media...</div>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:0.75rem;">
          <button type="button" id="cms-img-cancel-btn" style="background:transparent; color:#fff; border:1px solid #fff; padding:0.5rem 1rem; border-radius:6px; font-weight:bold; cursor:pointer;">Cancel</button>
          <button type="button" id="cms-img-apply-btn" style="background:#4caf50; color:#fff; border:none; padding:0.5rem 1.25rem; border-radius:6px; font-weight:bold; cursor:pointer;">Apply Image</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('cms-img-close-btn').addEventListener('click', closeImageModal);
    document.getElementById('cms-img-cancel-btn').addEventListener('click', closeImageModal);
    document.getElementById('cms-img-refresh-media').addEventListener('click', loadMediaGallery);

    document.getElementById('cms-img-apply-btn').addEventListener('click', () => {
      if (activeImgEl) {
        const newSrc = document.getElementById('cms-img-url-input').value.trim();
        const newAlt = document.getElementById('cms-img-alt-input').value.trim();
        if (newSrc) activeImgEl.setAttribute('src', newSrc);
        activeImgEl.setAttribute('alt', newAlt);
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
    gallery.innerHTML = `<div style="grid-column:1/-1; color:#f7eedf; font-size:0.85rem; text-align:center;">Loading uploaded media...</div>`;

    try {
      const res = await fetch(`${pythonURI}/api/media`, fetchOptions);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = await res.json();
      const list = Array.isArray(items) ? items : (items.media || []);

      if (list.length === 0) {
        gallery.innerHTML = `<div style="grid-column:1/-1; color:#f7eedf; font-size:0.85rem; text-align:center;">No uploaded images in /api/media yet. Paste an image URL above.</div>`;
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
        thumb.style.cssText = 'background:#4b3231; border:2px solid transparent; border-radius:6px; padding:4px; cursor:pointer; display:flex; flex-direction:column; align-items:center; color:#fff;';
        thumb.innerHTML = `
          <img src="${fullUrl}" alt="${label}" style="width:100%; height:72px; object-fit:cover; border-radius:4px; margin-bottom:4px;">
          <span style="font-size:0.72rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%;">${label}</span>
        `;
        thumb.addEventListener('click', () => {
          document.getElementById('cms-img-url-input').value = fullUrl;
          if (!document.getElementById('cms-img-alt-input').value.trim()) {
            document.getElementById('cms-img-alt-input').value = label;
          }
          gallery.querySelectorAll('button').forEach((b) => { b.style.borderColor = 'transparent'; });
          thumb.style.borderColor = '#4caf50';
        });
        gallery.appendChild(thumb);
      });
    } catch (err) {
      gallery.innerHTML = `<div style="grid-column:1/-1; color:#fca5a5; font-size:0.85rem; text-align:center;">Could not load /api/media gallery. Paste an image URL above.</div>`;
    }
  }

  function openImageModalFor(imgEl) {
    closeLinkPopover();
    activeImgEl = imgEl;
    const modal = getOrCreateImageModal();
    document.getElementById('cms-img-url-input').value = imgEl.getAttribute('src') || '';
    document.getElementById('cms-img-alt-input').value = imgEl.getAttribute('alt') || '';
    modal.style.display = 'flex';
    loadMediaGallery();
  }

  function closeImageModal() {
    const modal = document.getElementById('cms-image-modal');
    if (modal) modal.style.display = 'none';
    activeImgEl = null;
  }

  // 5. Toggle Inline Edit Mode
  function setInlineEditMode(enable) {
    isEditing = enable;
    document.body.classList.toggle('cms-editing-active', enable);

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
      } else {
        el.removeAttribute('contenteditable');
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

    // Snapshot images on enable
    if (enable) {
      document.querySelectorAll('[data-cms-img]').forEach((img) => {
        const key = img.getAttribute('data-cms-img');
        originalSnapshot[key] = {
          src: img.getAttribute('src') || '',
          alt: img.getAttribute('alt') || ''
        };
      });
    } else {
      closeLinkPopover();
      closeImageModal();
    }

    if (toggleBtn) toggleBtn.style.display = enable ? 'none' : 'inline-block';
    if (saveBtn) saveBtn.style.display = enable ? 'inline-block' : 'none';
    if (cancelBtn) cancelBtn.style.display = enable ? 'inline-block' : 'none';
    if (statusEl) {
      statusEl.style.color = '#f4e6ce';
      statusEl.textContent = enable ? 'Click text, links, or images to edit' : '';
    }
  }

  // 6. Save All Edits (Text, Links, and Images)
  async function saveAllInlineEdits() {
    const statusEl = document.getElementById('inline-edit-status');
    const saveBtn = document.getElementById('inline-save-btn');
    if (saveBtn) saveBtn.disabled = true;
    if (statusEl) {
      statusEl.style.color = '#f4e6ce';
      statusEl.textContent = 'Saving...';
    }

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
        alt: img.getAttribute('alt') || ''
      };
    });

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

      setInlineEditMode(false);
      if (statusEl) {
        statusEl.style.color = '#86efac';
        statusEl.textContent = 'Saved successfully!';
        setTimeout(() => { statusEl.textContent = ''; }, 3000);
      }
    } catch (err) {
      console.error("Save error details:", err);
      if (statusEl) {
        statusEl.style.color = '#fca5a5';
        statusEl.textContent = `Save failed (${err.message})`;
      }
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
      }
    });

    setInlineEditMode(false);
  }

  // Event Listeners
  document.getElementById('inline-edit-toggle')?.addEventListener('click', () => setInlineEditMode(true));
  document.getElementById('inline-save-btn')?.addEventListener('click', saveAllInlineEdits);
  document.getElementById('inline-cancel-btn')?.addEventListener('click', cancelInlineEdits);

  // Capture-phase click handler for links & images in Edit Mode
  document.addEventListener('click', (e) => {
    if (!isEditing) return;

    const imgEl = e.target.closest('img[data-cms-img]');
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
    } else if (!e.target.closest('#cms-link-popover')) {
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
}