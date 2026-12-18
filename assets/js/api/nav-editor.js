import { pythonURI, fetchOptions, baseurl } from './config.js';

const NAV_CACHE_KEY = 'ncsncf_nav_items_v2';

const DEFAULT_NAV_ITEMS = [
  { id: 'home', title: 'Home', href: '/', isCta: false },
  { id: 'about', title: 'About', href: '/about/', isCta: false },
  { id: 'resources', title: 'Resources', href: '/resources/', isCta: false },
  { id: 'media', title: 'Media', href: '/media/', isCta: false },
  { id: 'calendar', title: 'Calendar', href: '/calendar/', isCta: false },
  { id: 'survey', title: 'Survey', href: '/survey', isCta: false },
  { id: 'contact', title: 'Contact', href: '/contact/', isCta: false },
  { id: 'donate', title: 'Donate', href: '/donate/', isCta: true }
];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function sanitizeHref(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '/';
  if (/^javascript:/i.test(trimmed) || /^data:/i.test(trimmed)) return '/';
  return trimmed;
}

function normalizeItems(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return DEFAULT_NAV_ITEMS.map((item) => ({ ...item }));
  }
  const cleaned = rawList
    .filter((it) => it && typeof it === 'object')
    .map((it, idx) => ({
      id: String(it.id || `nav_${idx + 1}`),
      title: String(it.title || '').trim(),
      href: sanitizeHref(it.href),
      isCta: Boolean(it.isCta)
    }))
    .filter((it) => it.title.length > 0);
  return cleaned.length > 0 ? cleaned : DEFAULT_NAV_ITEMS.map((item) => ({ ...item }));
}

function getAuthToken() {
  return (
    localStorage.getItem('jwt') ||
    sessionStorage.getItem('jwt') ||
    localStorage.getItem('jwt_python_flask') ||
    localStorage.getItem('token')
  );
}

function renderNavbar(items) {
  const container = document.getElementById('ncsNavItems');
  if (!container) return;

  const base = baseurl || '';
  const curPath = window.location.pathname.replace(/\/+$/, '') || '/';

  container.innerHTML = items
    .map((item) => {
      const title = String(item.title || '').trim();
      if (!title) return '';
      const rawHref = sanitizeHref(item.href);
      const isExt = /^https?:\/\//i.test(rawHref);
      const href = isExt ? rawHref : (rawHref.startsWith('/') ? `${base}${rawHref}` : rawHref);
      const normHref = isExt ? '' : (href.replace(/\/+$/, '') || '/');
      const isCurrent = !isExt && (
        normHref === curPath ||
        (normHref !== '/' && curPath.startsWith(normHref))
      );
      const cls = item.isCta ? 'ocs__btn ncs-nav-donate' : 'page-link';
      const extAttrs = isExt ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a class="${cls}" href="${escapeHtml(href)}"${isCurrent ? ' aria-current="page"' : ''}${extAttrs}>${escapeHtml(title)}</a>`;
    })
    .join('');
}

function initNavEditor() {
  const navContainer = document.getElementById('ncsNavItems');
  const triggerBtn = document.getElementById('ncsNavEditTrigger');
  const popover = document.getElementById('ncsNavEditor');
  const listEl = document.getElementById('ncsNavEditorList');
  const closeBtn = document.getElementById('ncsNavEditorClose');
  const addBtn = document.getElementById('ncsNavAddBtn');
  const resetBtn = document.getElementById('ncsNavResetBtn');
  const cancelBtn = document.getElementById('ncsNavCancelBtn');
  const saveBtn = document.getElementById('ncsNavSaveBtn');
  const statusEl = document.getElementById('ncsNavEditorStatus');

  if (!navContainer) return;

  let savedItems = DEFAULT_NAV_ITEMS.map((item) => ({ ...item }));
  let draftItems = [];
  let isOpen = false;
  let dragFromIdx = null;

  // Load cached items if present
  try {
    const raw = window.localStorage.getItem(NAV_CACHE_KEY);
    if (raw) {
      savedItems = normalizeItems(JSON.parse(raw));
    }
  } catch (_) {}

  function setStatus(msg = '', tone = 'info') {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.dataset.tone = tone;
  }

  function renderEditorRows() {
    if (!listEl) return;
    listEl.innerHTML = '';

    draftItems.forEach((item, index) => {
      const row = document.createElement('div');
      row.className = 'ncs-nav-editor__row';
      row.setAttribute('role', 'listitem');
      row.draggable = true;
      row.dataset.index = String(index);

      row.innerHTML = `
        <span class="ncs-nav-editor__handle" title="Drag to reorder" aria-hidden="true">&#8942;&#8942;</span>
        <div class="ncs-nav-editor__order">
          <button type="button" class="ncs-nav-editor__order-btn" data-move="-1" aria-label="Move ${escapeHtml(item.title || 'item')} up" ${index === 0 ? 'disabled' : ''}>&#9650;</button>
          <button type="button" class="ncs-nav-editor__order-btn" data-move="1" aria-label="Move ${escapeHtml(item.title || 'item')} down" ${index === draftItems.length - 1 ? 'disabled' : ''}>&#9660;</button>
        </div>
        <div class="ncs-nav-editor__fields">
          <input type="text" class="ncs-nav-editor__input ncs-nav-editor__input--title" value="${escapeHtml(item.title)}" placeholder="Title" aria-label="Link title ${index + 1}">
          <input type="text" class="ncs-nav-editor__input ncs-nav-editor__input--href" value="${escapeHtml(item.href)}" placeholder="/path/ or https://..." aria-label="Link URL ${index + 1}">
        </div>
        <div class="ncs-nav-editor__row-actions">
          <button type="button" class="ncs-nav-editor__cta-btn${item.isCta ? ' is-active' : ''}" aria-pressed="${item.isCta ? 'true' : 'false'}" title="Style as highlight button">Btn</button>
          <button type="button" class="ncs-nav-editor__del-btn" aria-label="Remove ${escapeHtml(item.title || 'link')}" title="Remove link" ${draftItems.length <= 1 ? 'disabled' : ''}>&times;</button>
        </div>
      `;

      const titleInput = row.querySelector('.ncs-nav-editor__input--title');
      const hrefInput = row.querySelector('.ncs-nav-editor__input--href');
      const ctaBtn = row.querySelector('.ncs-nav-editor__cta-btn');
      const delBtn = row.querySelector('.ncs-nav-editor__del-btn');

      titleInput?.addEventListener('input', (e) => {
        draftItems[index].title = e.target.value;
        renderNavbar(draftItems);
      });

      hrefInput?.addEventListener('input', (e) => {
        draftItems[index].href = e.target.value;
        renderNavbar(draftItems);
      });

      // Prevent inputs from initiating drag when selecting text
      [titleInput, hrefInput].forEach((inp) => {
        inp?.addEventListener('mousedown', () => { row.draggable = false; });
        inp?.addEventListener('blur', () => { row.draggable = true; });
      });

      row.querySelectorAll('.ncs-nav-editor__order-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const delta = Number(btn.dataset.move);
          const target = index + delta;
          if (target < 0 || target >= draftItems.length) return;
          const [moved] = draftItems.splice(index, 1);
          draftItems.splice(target, 0, moved);
          renderNavbar(draftItems);
          renderEditorRows();
          const movedRow = listEl.querySelector(`.ncs-nav-editor__row[data-index="${target}"]`);
          const sameDirBtn = movedRow?.querySelector(`.ncs-nav-editor__order-btn[data-move="${delta}"]`);
          if (sameDirBtn && !sameDirBtn.disabled) {
            sameDirBtn.focus();
          } else {
            movedRow?.querySelector('.ncs-nav-editor__order-btn:not(:disabled)')?.focus();
          }
        });
      });

      ctaBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        draftItems[index].isCta = !draftItems[index].isCta;
        renderNavbar(draftItems);
        renderEditorRows();
      });

      delBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (draftItems.length <= 1) return;
        draftItems.splice(index, 1);
        renderNavbar(draftItems);
        renderEditorRows();
      });

      // Drag and drop reordering
      row.addEventListener('dragstart', (e) => {
        dragFromIdx = index;
        row.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(index));
        }
      });

      row.addEventListener('dragend', () => {
        dragFromIdx = null;
        row.classList.remove('is-dragging');
        listEl.querySelectorAll('.ncs-nav-editor__row.is-drop-target').forEach((el) => {
          el.classList.remove('is-drop-target');
        });
      });

      row.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (dragFromIdx === null || dragFromIdx === index) return;
        row.classList.add('is-drop-target');
      });

      row.addEventListener('dragleave', () => {
        row.classList.remove('is-drop-target');
      });

      row.addEventListener('drop', (e) => {
        e.preventDefault();
        row.classList.remove('is-drop-target');
        if (dragFromIdx === null || dragFromIdx === index) return;
        const [moved] = draftItems.splice(dragFromIdx, 1);
        draftItems.splice(index, 0, moved);
        dragFromIdx = null;
        renderNavbar(draftItems);
        renderEditorRows();
      });

      listEl.appendChild(row);
    });
  }

  function openEditor() {
    if (!popover || !triggerBtn) return;
    draftItems = savedItems.map((item) => ({ ...item }));
    isOpen = true;
    setStatus('');
    renderEditorRows();
    popover.hidden = false;
    triggerBtn.setAttribute('aria-expanded', 'true');
    triggerBtn.classList.add('is-active');
    const firstInput = popover.querySelector('.ncs-nav-editor__input--title');
    firstInput?.focus();
  }

  function closeEditor(revert = true) {
    if (!popover || !triggerBtn) return;
    if (revert) {
      renderNavbar(savedItems);
    }
    isOpen = false;
    popover.hidden = true;
    triggerBtn.setAttribute('aria-expanded', 'false');
    triggerBtn.classList.remove('is-active');
    setStatus('');
  }

  async function saveNavChanges() {
    const cleaned = normalizeItems(draftItems);
    if (!saveBtn) return;
    saveBtn.disabled = true;
    setStatus('Saving...', 'info');

    const token = getAuthToken();
    try {
      const res = await fetch(`${pythonURI}/api/page-content/navbar`, {
        ...fetchOptions,
        method: 'POST',
        headers: {
          ...(fetchOptions?.headers || {}),
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ items: cleaned })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `HTTP ${res.status}`);
      }

      savedItems = cleaned.map((item) => ({ ...item }));
      try {
        window.localStorage.setItem(NAV_CACHE_KEY, JSON.stringify(savedItems));
      } catch (_) {}
      renderNavbar(savedItems);
      setStatus('Navigation saved!', 'success');
      setTimeout(() => closeEditor(false), 650);
    } catch (err) {
      setStatus(`Could not save (${err.message})`, 'error');
    } finally {
      saveBtn.disabled = false;
    }
  }

  async function fetchSavedNavbar() {
    try {
      const res = await fetch(`${pythonURI}/api/page-content/navbar`, fetchOptions);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.items) && data.items.length > 0) {
        savedItems = normalizeItems(data.items);
        try {
          window.localStorage.setItem(NAV_CACHE_KEY, JSON.stringify(savedItems));
        } catch (_) {}
        if (!isOpen) {
          renderNavbar(savedItems);
        }
      }
    } catch (_) {}
  }

  async function checkAdminStatus() {
    if (!triggerBtn) return;
    try {
      const res = await fetch(`${pythonURI}/api/id`, { ...fetchOptions, cache: 'no-store' });
      if (!res.ok) return;
      const user = await res.json();
      const role = String(user?.role || '').toLowerCase();
      const isAdmin = Boolean(
        user && (
          role === 'admin' ||
          role === 'teacher' ||
          user.admin === true ||
          user.is_admin === true ||
          (Array.isArray(user.roles) && user.roles.some((r) => {
            const name = typeof r === 'string' ? r : (r?.name || '');
            return ['admin', 'teacher'].includes(name.toLowerCase());
          }))
        )
      );
      triggerBtn.hidden = !isAdmin;
    } catch (_) {
      triggerBtn.hidden = true;
    }
  }

  triggerBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isOpen) {
      closeEditor(true);
    } else {
      openEditor();
    }
  });

  popover?.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  closeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeEditor(true);
  });
  cancelBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeEditor(true);
  });
  saveBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    saveNavChanges();
  });

  addBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    draftItems.push({
      id: `nav_${Date.now()}`,
      title: 'New Link',
      href: '/',
      isCta: false
    });
    renderNavbar(draftItems);
    renderEditorRows();
    const inputs = listEl?.querySelectorAll('.ncs-nav-editor__input--title');
    inputs?.[inputs.length - 1]?.focus();
  });

  resetBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    draftItems = DEFAULT_NAV_ITEMS.map((item) => ({ ...item }));
    renderNavbar(draftItems);
    renderEditorRows();
    setStatus('Default links loaded — click Save to apply.', 'info');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      closeEditor(true);
    }
  });

  document.addEventListener('click', (e) => {
    if (!isOpen || !popover || !triggerBtn) return;
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    if (path.includes(popover) || path.includes(triggerBtn)) return;
    if (!popover.contains(e.target) && !triggerBtn.contains(e.target)) {
      closeEditor(true);
    }
  });

  fetchSavedNavbar();
  checkAdminStatus();
}

document.addEventListener('DOMContentLoaded', initNavEditor);
