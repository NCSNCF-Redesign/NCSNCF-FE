import { pythonURI, javaURI, fetchOptions } from './config.js';

export function initInlineCMS(pageKey) {
  let isEditing = false;
  let originalSnapshot = {};
  let activeLinkEl = null;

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

  // 2. Load Saved Content (Text & Links)
  async function loadPageContent() {
    try {
      const response = await fetch(`${pythonURI}/api/page-content/${pageKey}`, fetchOptions);
      if (!response.ok) return;
      const data = await response.json();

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

  // 4. Toggle Inline Edit Mode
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

    if (!enable) closeLinkPopover();
    if (toggleBtn) toggleBtn.style.display = enable ? 'none' : 'inline-block';
    if (saveBtn) saveBtn.style.display = enable ? 'inline-block' : 'none';
    if (cancelBtn) cancelBtn.style.display = enable ? 'inline-block' : 'none';
    if (statusEl) {
      statusEl.style.color = '#f4e6ce';
      statusEl.textContent = enable ? 'Click text or buttons to edit' : '';
    }
  }

  // 5. Save All Edits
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

  // 6. Cancel Edits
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
    setInlineEditMode(false);
  }

  // Event Listeners
  document.getElementById('inline-edit-toggle')?.addEventListener('click', () => setInlineEditMode(true));
  document.getElementById('inline-save-btn')?.addEventListener('click', saveAllInlineEdits);
  document.getElementById('inline-cancel-btn')?.addEventListener('click', cancelInlineEdits);

  // Intercept clicks on editable links during Edit Mode
  document.addEventListener('click', (e) => {
    if (!isEditing) return;
    const linkEl = e.target.closest('[data-cms-link="true"]');
    if (linkEl) {
      e.preventDefault();
      activeLinkEl = linkEl;
      const pop = getOrCreateLinkPopover();
      const rect = linkEl.getBoundingClientRect();
      pop.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 150)}px`;
      pop.style.left = `${Math.min(rect.left, window.innerWidth - 310)}px`;
      pop.style.display = 'block';

      document.getElementById('cms-link-url-input').value = linkEl.getAttribute('href') || '';
      const isHidden = linkEl.dataset.cmsHidden === 'true';
      document.getElementById('cms-link-hide-btn').textContent = isHidden ? 'Restore Link' : 'Remove Link';
    } else if (!e.target.closest('#cms-link-popover')) {
      closeLinkPopover();
    }
  });

  // Strip external rich-text formatting on paste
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