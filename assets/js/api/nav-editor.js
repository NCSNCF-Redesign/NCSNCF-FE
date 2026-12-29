import { pythonURI, fetchOptions, baseurl } from './config.js';

const NAV_CACHE_KEY = 'ncsncf_nav_items_v4';

const DEFAULT_NAV_ITEMS = [
  { id: 'home', title: 'Home', href: '/', isCta: false, children: [] },
  {
    id: 'about',
    title: 'About',
    href: '/about/',
    isCta: false,
    children: [
      { id: 'about-overview', title: 'About Us', href: '/about/' },
      { id: 'important-people', title: 'Important People', href: '/important-people/' }
    ]
  },
  { id: 'resources', title: 'Resources', href: '/resources/', isCta: false, children: [] },
  { id: 'media', title: 'Media', href: '/media/', isCta: false, children: [] },
  { id: 'calendar', title: 'Calendar', href: '/calendar/', isCta: false, children: [] },
  { id: 'survey', title: 'Survey', href: '/survey', isCta: false, children: [] },
  { id: 'contact', title: 'Contact', href: '/contact/', isCta: false, children: [] },
  { id: 'donate', title: 'Donate', href: '/donate/', isCta: true, children: [] }
];

const CARET_SVG = '<svg class="ncs-nav-dropdown__caret" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="2.5 4.5 6 8 9.5 4.5"/></svg>';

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

function cloneNavItems(list) {
  return list.map((item) => ({
    ...item,
    children: Array.isArray(item.children) ? item.children.map((c) => ({ ...c })) : []
  }));
}

function normalizeItems(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return cloneNavItems(DEFAULT_NAV_ITEMS);
  }
  const hasImportantPeople = rawList.some((it) => {
    if (!it || typeof it !== 'object') return false;
    if (String(it.href || '').toLowerCase().includes('/important-people')) return true;
    return Array.isArray(it.children) && it.children.some(
      (c) => c && String(c.href || '').toLowerCase().includes('/important-people')
    );
  });
  const cleaned = rawList
    .filter((it) => it && typeof it === 'object')
    .map((it, idx) => {
      const hasExplicitChildren = Object.prototype.hasOwnProperty.call(it, 'children') && Array.isArray(it.children);
      let rawChildren = hasExplicitChildren ? it.children : [];

      // Upgrade legacy flat "About" nav saved before dropdown support existed
      const normHref = String(it.href || '').replace(/\/+$/, '').toLowerCase();
      const isLegacyAbout = !hasExplicitChildren && !hasImportantPeople && !it.isCta && (
        String(it.id || '').toLowerCase() === 'about' || normHref === '/about'
      );
      if (isLegacyAbout) {
        rawChildren = [
          { id: 'about-overview', title: 'About Us', href: '/about/' },
          { id: 'important-people', title: 'Important People', href: '/important-people/' }
        ];
      }

      const children = rawChildren
        .filter((c) => c && typeof c === 'object')
        .map((c, cIdx) => ({
          id: String(c.id || `nav_${idx + 1}_sub_${cIdx + 1}`),
          title: String(c.title || '').trim(),
          href: sanitizeHref(c.href)
        }))
        .filter((c) => c.title.length > 0);
      return {
        id: String(it.id || `nav_${idx + 1}`),
        title: String(it.title || '').trim(),
        href: sanitizeHref(it.href),
        isCta: Boolean(it.isCta),
        children: Boolean(it.isCta) ? [] : children
      };
    })
    .filter((it) => it.title.length > 0);
  return cleaned.length > 0 ? cleaned : cloneNavItems(DEFAULT_NAV_ITEMS);
}

function getAuthToken() {
  return (
    localStorage.getItem('jwt') ||
    sessionStorage.getItem('jwt') ||
    localStorage.getItem('jwt_python_flask') ||
    localStorage.getItem('token')
  );
}

function setDropdownState(wrap, open, forceClosed = false) {
  if (!wrap) return;
  const toggle = wrap.querySelector('.ncs-nav-dropdown__toggle');
  wrap.classList.toggle('is-open', open);
  wrap.classList.toggle('is-closed', !open && forceClosed);
  if (!open) delete wrap.dataset.openedBy;
  if (toggle) toggle.setAttribute('aria-expanded', String(open));
}

function closeAllNavDropdowns(exceptWrap = null, forceClosed = false) {
  document.querySelectorAll('.ncs-nav-dropdown').forEach((wrap) => {
    if (wrap === exceptWrap) return;
    if (wrap.classList.contains('is-open') || forceClosed) {
      setDropdownState(wrap, false, forceClosed);
    }
  });
}

function wireNavDropdowns(container) {
  if (!container) return;
  container.querySelectorAll('.ncs-nav-dropdown').forEach((wrap) => {
    if (wrap.dataset.dropdownWired === 'true') return;
    wrap.dataset.dropdownWired = 'true';

    const toggle = wrap.querySelector('.ncs-nav-dropdown__toggle');
    const menuItems = () => Array.from(wrap.querySelectorAll('.ncs-nav-dropdown__item'));
    if (!toggle) return;

    const isDesktop = () => window.matchMedia && window.matchMedia('(min-width: 601px)').matches;
    let closeTimer = null;

    const cancelClose = () => {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
    };

    const setOpen = (open, forceClosed = false, openedBy = '') => {
      cancelClose();
      if (open) {
        closeAllNavDropdowns(wrap, false);
        wrap.dataset.openedBy = openedBy || wrap.dataset.openedBy || 'hover';
      }
      setDropdownState(wrap, open, forceClosed);
    };

    toggle.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const isOpen = wrap.classList.contains('is-open');
      if (isOpen && wrap.dataset.openedBy !== 'click') {
        // Opened by hover/focus: clicking pins it open instead of slamming it shut
        setOpen(true, false, 'click');
      } else if (isOpen) {
        setOpen(false, true);
      } else {
        setOpen(true, false, 'click');
      }
    });

    wrap.addEventListener('mouseenter', () => {
      if (!isDesktop()) return;
      cancelClose();
      if (!wrap.classList.contains('is-open')) {
        wrap.classList.remove('is-closed');
        setOpen(true, false, 'hover');
      }
    });

    wrap.addEventListener('mouseleave', () => {
      if (!isDesktop()) return;
      cancelClose();
      if (wrap.dataset.openedBy === 'click') return;
      closeTimer = setTimeout(() => {
        if (wrap.dataset.openedBy !== 'click') {
          setOpen(false, false);
        }
      }, 150);
    });

    wrap.addEventListener('focusin', () => {
      if (isDesktop() && !wrap.classList.contains('is-closed') && !wrap.classList.contains('is-open')) {
        setOpen(true, false, 'focus');
      }
    });

    toggle.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setOpen(true, false, 'click');
        menuItems()[0]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setOpen(true, false, 'click');
        const items = menuItems();
        items[items.length - 1]?.focus();
      } else if (e.key === 'Escape') {
        setOpen(false, true);
      }
    });

    wrap.addEventListener('keydown', (e) => {
      const items = menuItems();
      const idx = items.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false, true);
        toggle.focus();
      } else if (idx !== -1 && e.key === 'ArrowDown') {
        e.preventDefault();
        items[(idx + 1) % items.length]?.focus();
      } else if (idx !== -1 && e.key === 'ArrowUp') {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length]?.focus();
      } else if (idx !== -1 && e.key === 'Home') {
        e.preventDefault();
        items[0]?.focus();
      } else if (idx !== -1 && e.key === 'End') {
        e.preventDefault();
        items[items.length - 1]?.focus();
      }
    });

    wrap.addEventListener('focusout', (e) => {
      if (!wrap.contains(e.relatedTarget)) {
        setOpen(false, false);
      }
    });
  });

  if (!window._ncsNavDropdownGlobalWired) {
    window._ncsNavDropdownGlobalWired = true;
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.ncs-nav-dropdown')) {
        closeAllNavDropdowns(null, false);
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllNavDropdowns(null, true);
      }
    });
  }
}

function renderNavbar(items) {
  const container = document.getElementById('ncsNavItems');
  if (!container) return;

  const base = baseurl || '';
  const curPath = window.location.pathname.replace(/\/+$/, '') || '/';

  const resolveLink = (raw) => {
    const rawHref = sanitizeHref(raw);
    const isExt = /^https?:\/\//i.test(rawHref);
    const href = isExt ? rawHref : (rawHref.startsWith('/') ? `${base}${rawHref}` : rawHref);
    const normHref = isExt ? '' : (href.replace(/\/+$/, '') || '/');
    const isCurrent = !isExt && (
      normHref === curPath ||
      (normHref !== '/' && curPath.startsWith(normHref))
    );
    return { isExt, href, isCurrent };
  };

  container.innerHTML = items
    .map((item, idx) => {
      const title = String(item.title || '').trim();
      if (!title) return '';

      const children = (!item.isCta && Array.isArray(item.children))
        ? item.children.filter((c) => c && String(c.title || '').trim())
        : [];

      if (children.length > 0) {
        const menuId = `ncsNavMenu-${escapeHtml(item.id || idx)}`;
        let anyChildCurrent = false;
        const childHtml = children
          .map((child) => {
            const cTitle = String(child.title || '').trim();
            const cLink = resolveLink(child.href);
            if (cLink.isCurrent) anyChildCurrent = true;
            const cExt = cLink.isExt ? ' target="_blank" rel="noopener noreferrer"' : '';
            return `<li><a class="ncs-nav-dropdown__item" href="${escapeHtml(cLink.href)}"${cLink.isCurrent ? ' aria-current="page"' : ''}${cExt}>${escapeHtml(cTitle)}</a></li>`;
          })
          .join('');
        const parentCurrent = anyChildCurrent || resolveLink(item.href).isCurrent;
        return `<div class="ncs-nav-dropdown">` +
          `<button type="button" class="page-link ncs-nav-dropdown__toggle${parentCurrent ? ' is-current' : ''}" aria-expanded="false" aria-controls="${menuId}">${escapeHtml(title)}${CARET_SVG}</button>` +
          `<ul id="${menuId}" class="ncs-nav-dropdown__menu">${childHtml}</ul>` +
          `</div>`;
      }

      const link = resolveLink(item.href);
      const cls = item.isCta ? 'ocs__btn ncs-nav-donate' : 'page-link';
      const extAttrs = link.isExt ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a class="${cls}" href="${escapeHtml(link.href)}"${link.isCurrent ? ' aria-current="page"' : ''}${extAttrs}>${escapeHtml(title)}</a>`;
    })
    .join('');

  wireNavDropdowns(container);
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

  let savedItems = cloneNavItems(DEFAULT_NAV_ITEMS);
  let draftItems = [];
  let isOpen = false;
  let dragFromIdx = null;

  // Wire static/hydrated dropdown menus right away
  wireNavDropdowns(navContainer);

  // Clear stale cached nav keys from before dropdown upgrade
  try {
    window.localStorage.removeItem('ncsncf_nav_items_v2');
    window.localStorage.removeItem('ncsncf_nav_items_v3');
    const raw = window.localStorage.getItem(NAV_CACHE_KEY);
    if (raw) {
      savedItems = normalizeItems(JSON.parse(raw));
    }
  } catch (_) { }

  function setStatus(msg = '', tone = 'info') {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.dataset.tone = tone;
  }

  function renderEditorRows() {
    if (!listEl) return;
    listEl.innerHTML = '';

    draftItems.forEach((item, index) => {
      const children = Array.isArray(item.children) ? item.children : [];
      const row = document.createElement('div');
      row.className = 'ncs-nav-editor__row';
      row.setAttribute('role', 'listitem');
      row.draggable = true;
      row.dataset.index = String(index);

      const subRowsHtml = children.length > 0
        ? `<div class="ncs-nav-editor__sublist" role="list" aria-label="Dropdown links for ${escapeHtml(item.title || 'tab')}">` +
        children.map((sub, subIdx) => `
            <div class="ncs-nav-editor__subrow" role="listitem" data-sub-index="${subIdx}">
              <span class="ncs-nav-editor__sub-elbow" aria-hidden="true">&#8627;</span>
              <input type="text" class="ncs-nav-editor__input ncs-nav-editor__sub-title" value="${escapeHtml(sub.title)}" placeholder="Sub-link title" aria-label="Dropdown link title ${subIdx + 1}">
              <input type="text" class="ncs-nav-editor__input ncs-nav-editor__sub-href" value="${escapeHtml(sub.href)}" placeholder="/path/ or https://..." aria-label="Dropdown link URL ${subIdx + 1}">
              <div class="ncs-nav-editor__sub-actions">
                <button type="button" class="ncs-nav-editor__order-btn ncs-nav-editor__sub-move" data-sub-move="-1" aria-label="Move ${escapeHtml(sub.title || 'sub-link')} up" ${subIdx === 0 ? 'disabled' : ''}>&#9650;</button>
                <button type="button" class="ncs-nav-editor__order-btn ncs-nav-editor__sub-move" data-sub-move="1" aria-label="Move ${escapeHtml(sub.title || 'sub-link')} down" ${subIdx === children.length - 1 ? 'disabled' : ''}>&#9660;</button>
                <button type="button" class="ncs-nav-editor__del-btn ncs-nav-editor__sub-del" aria-label="Remove ${escapeHtml(sub.title || 'sub-link')}" title="Remove dropdown link">&times;</button>
              </div>
            </div>
          `).join('') +
        `</div>`
        : '';

      row.innerHTML = `
        <div class="ncs-nav-editor__row-main">
          <span class="ncs-nav-editor__handle" title="Drag to reorder" aria-hidden="true">&#8942;&#8942;</span>
          <div class="ncs-nav-editor__order">
            <button type="button" class="ncs-nav-editor__order-btn" data-move="-1" aria-label="Move ${escapeHtml(item.title || 'item')} up" ${index === 0 ? 'disabled' : ''}>&#9650;</button>
            <button type="button" class="ncs-nav-editor__order-btn" data-move="1" aria-label="Move ${escapeHtml(item.title || 'item')} down" ${index === draftItems.length - 1 ? 'disabled' : ''}>&#9660;</button>
          </div>
          <div class="ncs-nav-editor__fields">
            <input type="text" class="ncs-nav-editor__input ncs-nav-editor__input--title" value="${escapeHtml(item.title)}" placeholder="Title" aria-label="Link title ${index + 1}">
            <input type="text" class="ncs-nav-editor__input ncs-nav-editor__input--href" value="${escapeHtml(item.href)}" placeholder="${children.length > 0 ? 'Optional parent URL' : '/path/ or https://...'}" aria-label="Link URL ${index + 1}">
          </div>
          <div class="ncs-nav-editor__row-actions">
            ${item.isCta ? '' : `<button type="button" class="ncs-nav-editor__sub-btn" title="Add dropdown sub-link" aria-label="Add dropdown sub-link to ${escapeHtml(item.title || 'item')}">+ Sub</button>`}
            <button type="button" class="ncs-nav-editor__cta-btn${item.isCta ? ' is-active' : ''}" aria-pressed="${item.isCta ? 'true' : 'false'}" title="Style as highlight button">Btn</button>
            <button type="button" class="ncs-nav-editor__del-btn" data-del-top="true" aria-label="Remove ${escapeHtml(item.title || 'link')}" title="Remove link" ${draftItems.length <= 1 ? 'disabled' : ''}>&times;</button>
          </div>
        </div>
        ${subRowsHtml}
      `;

      const titleInput = row.querySelector('.ncs-nav-editor__input--title');
      const hrefInput = row.querySelector('.ncs-nav-editor__input--href');
      const addSubBtn = row.querySelector('.ncs-nav-editor__sub-btn');
      const ctaBtn = row.querySelector('.ncs-nav-editor__cta-btn');
      const delBtn = row.querySelector('[data-del-top="true"]');

      titleInput?.addEventListener('input', (e) => {
        draftItems[index].title = e.target.value;
        renderNavbar(draftItems);
      });

      hrefInput?.addEventListener('input', (e) => {
        draftItems[index].href = e.target.value;
        renderNavbar(draftItems);
      });

      // Prevent inputs from initiating drag when selecting text
      row.querySelectorAll('input').forEach((inp) => {
        inp.addEventListener('mousedown', () => { row.draggable = false; });
        inp.addEventListener('blur', () => { row.draggable = true; });
      });

      row.querySelectorAll('.ncs-nav-editor__order > .ncs-nav-editor__order-btn').forEach((btn) => {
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

      addSubBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!Array.isArray(draftItems[index].children)) {
          draftItems[index].children = [];
        }
        draftItems[index].children.push({
          id: `nav_sub_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          title: 'Sub-link',
          href: '/'
        });
        renderNavbar(draftItems);
        renderEditorRows();
        const updatedRow = listEl.querySelector(`.ncs-nav-editor__row[data-index="${index}"]`);
        const subInputs = updatedRow?.querySelectorAll('.ncs-nav-editor__sub-title');
        subInputs?.[subInputs.length - 1]?.focus();
      });

      ctaBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        draftItems[index].isCta = !draftItems[index].isCta;
        if (draftItems[index].isCta) draftItems[index].children = [];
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

      // Wire dropdown sub-link controls
      row.querySelectorAll('.ncs-nav-editor__subrow').forEach((subRow) => {
        const subIdx = Number(subRow.dataset.subIndex);
        subRow.querySelector('.ncs-nav-editor__sub-title')?.addEventListener('input', (e) => {
          draftItems[index].children[subIdx].title = e.target.value;
          renderNavbar(draftItems);
        });
        subRow.querySelector('.ncs-nav-editor__sub-href')?.addEventListener('input', (e) => {
          draftItems[index].children[subIdx].href = e.target.value;
          renderNavbar(draftItems);
        });
        subRow.querySelectorAll('.ncs-nav-editor__sub-move').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const delta = Number(btn.dataset.subMove);
            const target = subIdx + delta;
            const list = draftItems[index].children;
            if (target < 0 || target >= list.length) return;
            const [moved] = list.splice(subIdx, 1);
            list.splice(target, 0, moved);
            renderNavbar(draftItems);
            renderEditorRows();
          });
        });
        subRow.querySelector('.ncs-nav-editor__sub-del')?.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          draftItems[index].children.splice(subIdx, 1);
          renderNavbar(draftItems);
          renderEditorRows();
        });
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
    draftItems = cloneNavItems(savedItems);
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

      savedItems = cloneNavItems(cleaned);
      try {
        window.localStorage.setItem(NAV_CACHE_KEY, JSON.stringify(savedItems));
      } catch (_) { }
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
      const res = await fetch(`${pythonURI}/api/page-content/navbar`, { ...fetchOptions, cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.items) && data.items.length > 0) {
        savedItems = normalizeItems(data.items);
        try {
          window.localStorage.setItem(NAV_CACHE_KEY, JSON.stringify(savedItems));
        } catch (_) { }
        if (!isOpen) {
          renderNavbar(savedItems);
        }
      }
    } catch (_) { }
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
      isCta: false,
      children: []
    });
    renderNavbar(draftItems);
    renderEditorRows();
    const inputs = listEl?.querySelectorAll('.ncs-nav-editor__input--title');
    inputs?.[inputs.length - 1]?.focus();
  });

  resetBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    draftItems = cloneNavItems(DEFAULT_NAV_ITEMS);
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
    if (!e.target || !e.target.isConnected) return;
    if (!popover.contains(e.target) && !triggerBtn.contains(e.target)) {
      closeEditor(true);
    }
  });

  fetchSavedNavbar();
  checkAdminStatus();
}

document.addEventListener('DOMContentLoaded', initNavEditor);
