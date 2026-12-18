import { baseurl } from './config.js';

const BUILTIN_IDS = ['story', 'pillars', 'partners', 'milestones', 'events'];

function escapeHtml(val) {
  return String(val ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function sanitizeHref(raw) {
  const s = String(raw || '').trim();
  if (!s) return '#';
  if (/^javascript:/i.test(s) || /^data:/i.test(s)) return '#';
  return s;
}

function resolveHref(raw) {
  const clean = sanitizeHref(raw);
  if (/^https?:\/\//i.test(clean) || /^mailto:/i.test(clean) || /^tel:/i.test(clean) || clean.startsWith('#')) {
    return clean;
  }
  const base = baseurl || '';
  if (clean.startsWith('/') && base && !clean.startsWith(`${base}/`)) {
    return `${base}${clean}`;
  }
  return clean;
}

function defaultState() {
  return {
    order: [...BUILTIN_IDS],
    hiddenBuiltins: [],
    customBlocks: [],
    extraGridItems: {
      pillars: [],
      partners: []
    }
  };
}

function cloneState(st) {
  return JSON.parse(JSON.stringify(st));
}

function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;

  const customBlocks = Array.isArray(raw.customBlocks)
    ? raw.customBlocks.filter((b) => b && typeof b === 'object' && b.id && b.type)
    : [];
  const customIds = new Set(customBlocks.map((b) => b.id));
  const validIds = new Set([...BUILTIN_IDS, ...customIds]);

  const seen = new Set();
  const order = [];
  if (Array.isArray(raw.order)) {
    raw.order.forEach((id) => {
      if (validIds.has(id) && !seen.has(id)) {
        seen.add(id);
        order.push(id);
      }
    });
  }
  BUILTIN_IDS.forEach((id) => {
    if (!seen.has(id)) {
      seen.add(id);
      order.push(id);
    }
  });
  customBlocks.forEach((b) => {
    if (!seen.has(b.id)) {
      seen.add(b.id);
      order.push(b.id);
    }
  });

  const hiddenBuiltins = Array.isArray(raw.hiddenBuiltins)
    ? raw.hiddenBuiltins.filter((id) => BUILTIN_IDS.includes(id))
    : [];

  const extraGridItems = {
    pillars: Array.isArray(raw.extraGridItems?.pillars) ? raw.extraGridItems.pillars : [],
    partners: Array.isArray(raw.extraGridItems?.partners) ? raw.extraGridItems.partners : []
  };

  return { order, hiddenBuiltins, customBlocks, extraGridItems };
}

function makeUid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createHomeBuilder({ renderEventCardsInto, renderMilestonesInto, getCmsController }) {
  const root = document.getElementById('ncs-home-sections-root');
  const dock = document.getElementById('home-builder-dock');

  let state = defaultState();
  let snapshot = null;
  let editing = false;

  // Map built-in DOM nodes by data-home-section key
  const builtinEls = new Map();
  if (root) {
    root.querySelectorAll(':scope > [data-home-section]').forEach((el) => {
      const key = el.getAttribute('data-home-section');
      if (key) builtinEls.set(key, el);
    });
  }

  function getBlockById(id) {
    return state.customBlocks.find((b) => b.id === id) || null;
  }

  function applyHoverCaption(imgEl, rawText) {
    const cms = typeof getCmsController === 'function' ? getCmsController() : null;
    if (cms && typeof cms.applyImageHoverText === 'function') {
      cms.applyImageHoverText(imgEl, rawText);
      return;
    }
    const text = String(rawText || '').trim();
    imgEl.dataset.cmsHoverText = text;
  }

  function wireImageEdit(imgEl, itemObj) {
    if (!editing) return;
    imgEl.style.outline = '2px dashed #D7C4B7';
    imgEl.style.outlineOffset = '4px';
    imgEl.style.cursor = 'pointer';

    const openPicker = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const cms = typeof getCmsController === 'function' ? getCmsController() : null;
      if (!cms || typeof cms.openImageModalFor !== 'function') return;

      // Sync changes back to itemObj when Apply is clicked (clean up if cancelled)
      cms.openImageModalFor(imgEl);
      const applyBtn = document.getElementById('cms-img-apply-btn');
      const cancelBtn = document.getElementById('cms-img-cancel-btn');
      const closeBtn = document.getElementById('cms-img-close-btn');
      const cleanup = () => {
        applyBtn?.removeEventListener('click', syncBack);
        cancelBtn?.removeEventListener('click', cleanup);
        closeBtn?.removeEventListener('click', cleanup);
      };
      const syncBack = () => {
        itemObj.imgSrc = imgEl.getAttribute('src') || '';
        itemObj.imgAlt = imgEl.getAttribute('alt') || '';
        itemObj.hoverText = imgEl.dataset.cmsHoverText || '';
        cleanup();
      };
      applyBtn?.addEventListener('click', syncBack);
      cancelBtn?.addEventListener('click', cleanup);
      closeBtn?.addEventListener('click', cleanup);
    };

    imgEl.addEventListener('click', openPicker);
  }

  function buildCardElement(item, onRemove) {
    const card = document.createElement('article');
    card.className = 'ocs_grid-cell ncs-builder-grid-card';

    if (editing) {
      const cardBar = document.createElement('div');
      cardBar.className = 'ncs-builder-card-bar';
      cardBar.innerHTML = `
        <button type="button" class="ncs-builder-chip ncs-builder-card-img-btn">${item.imgSrc ? 'Change / Remove Photo' : '+ Add Photo'}</button>
        <button type="button" class="ncs-builder-chip ncs-builder-card-btn-toggle">${item.showButton ? 'Hide Button' : '+ Button'}</button>
        <button type="button" class="ncs-builder-chip ncs-builder-chip--danger ncs-builder-card-del" aria-label="Remove grid item">&times;</button>
      `;

      cardBar.querySelector('.ncs-builder-card-img-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        if (item.imgSrc) {
          item.imgSrc = '';
          item.imgAlt = '';
          item.hoverText = '';
        } else {
          item.imgSrc = `${baseurl || ''}/images/NCSNCF.jpg`;
          item.imgAlt = item.title || 'Community photo';
        }
        renderAll();
      });

      cardBar.querySelector('.ncs-builder-card-btn-toggle').addEventListener('click', (e) => {
        e.stopPropagation();
        item.showButton = !item.showButton;
        if (item.showButton && !item.buttonText) {
          item.buttonText = 'Learn More →';
          item.buttonHref = '/about/';
        }
        renderAll();
      });

      cardBar.querySelector('.ncs-builder-card-del').addEventListener('click', (e) => {
        e.stopPropagation();
        onRemove();
      });

      card.appendChild(cardBar);
    }

    const titleEl = document.createElement('h3');
    titleEl.textContent = item.title || 'New Grid Item';
    if (editing) {
      titleEl.setAttribute('contenteditable', 'true');
      titleEl.classList.add('ncs-builder-editable');
      titleEl.addEventListener('input', () => {
        item.title = titleEl.textContent.trim();
      });
    }
    card.appendChild(titleEl);

    if (item.imgSrc) {
      const img = document.createElement('img');
      img.className = 'ncs-home-pillar-img';
      img.src = item.imgSrc;
      img.alt = item.imgAlt || item.title || 'Community photo';
      card.appendChild(img);
      if (item.hoverText) {
        applyHoverCaption(img, item.hoverText);
      }
      wireImageEdit(img, item);
    }

    const descEl = document.createElement('p');
    descEl.className = 'ocs_description';
    descEl.textContent = item.body || 'Click to write a short description for this card.';
    if (editing) {
      descEl.setAttribute('contenteditable', 'true');
      descEl.classList.add('ncs-builder-editable');
      descEl.addEventListener('input', () => {
        item.body = descEl.textContent.trim();
      });
    }
    card.appendChild(descEl);

    if (item.showButton) {
      const actions = document.createElement('div');
      actions.className = 'ncs-home-card-actions';

      const btn = document.createElement('a');
      btn.className = 'ocs_btn pillar-btn';
      btn.href = resolveHref(item.buttonHref || '/contact/');
      btn.textContent = item.buttonText || 'Learn More →';
      if (/^https?:\/\//i.test(item.buttonHref || '')) {
        btn.target = '_blank';
        btn.rel = 'noopener noreferrer';
      }
      if (editing) {
        btn.setAttribute('contenteditable', 'true');
        btn.addEventListener('click', (e) => e.preventDefault());
        btn.addEventListener('input', () => {
          item.buttonText = btn.textContent.trim();
        });
      }
      actions.appendChild(btn);
      card.appendChild(actions);

      if (editing) {
        const urlWrap = document.createElement('div');
        urlWrap.className = 'ncs-builder-inline-url';
        urlWrap.innerHTML = `<label>Button link:</label><input type="text" value="${escapeHtml(item.buttonHref || '/contact/')}" placeholder="/calendar/ or https://...">`;
        const urlInp = urlWrap.querySelector('input');
        urlInp.addEventListener('input', () => {
          item.buttonHref = urlInp.value.trim();
          btn.href = resolveHref(item.buttonHref);
        });
        card.appendChild(urlWrap);
      }
    }

    return card;
  }

  function renderExtraGridItems() {
    ['pillars', 'partners'].forEach((gridKey) => {
      const gridEl = root?.querySelector(`[data-home-grid="${gridKey}"]`);
      if (!gridEl) return;

      // Remove previously rendered extra cards before re-rendering
      gridEl.querySelectorAll('.ncs-builder-extra-card').forEach((el) => el.remove());

      const list = state.extraGridItems[gridKey] || [];
      list.forEach((item, idx) => {
        const card = buildCardElement(item, () => {
          state.extraGridItems[gridKey].splice(idx, 1);
          renderAll();
        });
        card.classList.add('ncs-builder-extra-card');
        gridEl.appendChild(card);
      });
    });
  }

  function makeSectionBar(sectionId, label, isCustom, extraControls = []) {
    const bar = document.createElement('div');
    bar.className = 'ncs-builder-section-bar';

    const visibleOrder = getVisibleOrder();
    const pos = visibleOrder.indexOf(sectionId);

    const left = document.createElement('div');
    left.className = 'ncs-builder-section-bar__left';
    left.innerHTML = `<span class="ncs-builder-section-bar__label">${escapeHtml(label)}</span>`;

    const right = document.createElement('div');
    right.className = 'ncs-builder-section-bar__right';

    extraControls.forEach((ctrl) => right.appendChild(ctrl));

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'ncs-builder-chip';
    upBtn.title = 'Move section up';
    upBtn.setAttribute('aria-label', `Move ${label} up`);
    upBtn.textContent = '▲';
    upBtn.disabled = pos <= 0;
    upBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      moveSection(sectionId, -1);
    });

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'ncs-builder-chip';
    downBtn.title = 'Move section down';
    downBtn.setAttribute('aria-label', `Move ${label} down`);
    downBtn.textContent = '▼';
    downBtn.disabled = pos === -1 || pos >= visibleOrder.length - 1;
    downBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      moveSection(sectionId, 1);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'ncs-builder-chip ncs-builder-chip--danger';
    delBtn.title = isCustom ? 'Delete this section' : 'Remove this section from page';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteSection(sectionId, isCustom);
    });

    right.appendChild(upBtn);
    right.appendChild(downBtn);
    right.appendChild(delBtn);

    bar.appendChild(left);
    bar.appendChild(right);
    return bar;
  }

  function getVisibleOrder() {
    return state.order.filter((id) => !state.hiddenBuiltins.includes(id));
  }

  function moveSection(sectionId, delta) {
    const visible = getVisibleOrder();
    const cur = visible.indexOf(sectionId);
    const target = cur + delta;
    if (cur < 0 || target < 0 || target >= visible.length) return;

    const otherId = visible[target];
    const idxA = state.order.indexOf(sectionId);
    const idxB = state.order.indexOf(otherId);
    if (idxA === -1 || idxB === -1) return;

    const temp = state.order[idxA];
    state.order[idxA] = state.order[idxB];
    state.order[idxB] = temp;
    renderAll();
  }

  function deleteSection(sectionId, isCustom) {
    if (isCustom) {
      state.customBlocks = state.customBlocks.filter((b) => b.id !== sectionId);
      state.order = state.order.filter((id) => id !== sectionId);
    } else if (!state.hiddenBuiltins.includes(sectionId)) {
      state.hiddenBuiltins.push(sectionId);
    }
    renderAll();
  }

  function buildCustomBlockElement(block) {
    const wrapper = document.createElement('section');
    wrapper.className = `ncs-home-section-block ncs-builder-block ncs-builder-block--${block.type}`;
    wrapper.dataset.customBlockId = block.id;

    const extraControls = [];

    if (block.type === 'text') {
      const btnToggle = document.createElement('button');
      btnToggle.type = 'button';
      btnToggle.className = 'ncs-builder-chip';
      btnToggle.textContent = block.showButton ? 'Remove Button' : '+ Add Button';
      btnToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        block.showButton = !block.showButton;
        if (block.showButton && !block.buttonText) {
          block.buttonText = 'Learn More →';
          block.buttonHref = '/contact/';
        }
        renderAll();
      });
      extraControls.push(btnToggle);

      if (editing) {
        wrapper.appendChild(makeSectionBar(block.id, 'Text Box / Section', true, extraControls));
      }

      const card = document.createElement('div');
      card.className = 'ocs_card ncs-builder-text-card';

      const headingEl = document.createElement('h2');
      headingEl.className = 'ncs-builder-text-card__title';
      headingEl.textContent = block.heading || 'New Section Heading';
      if (editing) {
        headingEl.setAttribute('contenteditable', 'true');
        headingEl.classList.add('ncs-builder-editable');
        headingEl.addEventListener('input', () => {
          block.heading = headingEl.textContent.trim();
        });
      }
      card.appendChild(headingEl);

      const bodyEl = document.createElement('p');
      bodyEl.className = 'ocs_description ncs-builder-text-card__body';
      bodyEl.textContent = block.body || 'Click here to write your message, announcement, or community update.';
      if (editing) {
        bodyEl.setAttribute('contenteditable', 'true');
        bodyEl.classList.add('ncs-builder-editable');
        bodyEl.addEventListener('input', () => {
          block.body = bodyEl.textContent.trim();
        });
      }
      card.appendChild(bodyEl);

      if (block.showButton) {
        const actions = document.createElement('div');
        actions.className = 'ncs-builder-text-card__actions';
        const btn = document.createElement('a');
        btn.className = 'ocs_btn';
        btn.href = resolveHref(block.buttonHref || '/contact/');
        btn.textContent = block.buttonText || 'Learn More →';
        if (/^https?:\/\//i.test(block.buttonHref || '')) {
          btn.target = '_blank';
          btn.rel = 'noopener noreferrer';
        }
        if (editing) {
          btn.setAttribute('contenteditable', 'true');
          btn.addEventListener('click', (e) => e.preventDefault());
          btn.addEventListener('input', () => {
            block.buttonText = btn.textContent.trim();
          });
        }
        actions.appendChild(btn);
        card.appendChild(actions);

        if (editing) {
          const urlWrap = document.createElement('div');
          urlWrap.className = 'ncs-builder-inline-url';
          urlWrap.innerHTML = `<label>Button link:</label><input type="text" value="${escapeHtml(block.buttonHref || '/contact/')}" placeholder="/about/ or https://...">`;
          const urlInp = urlWrap.querySelector('input');
          urlInp.addEventListener('input', () => {
            block.buttonHref = urlInp.value.trim();
            btn.href = resolveHref(block.buttonHref);
          });
          card.appendChild(urlWrap);
        }
      }

      wrapper.appendChild(card);
    } else if (block.type === 'grid') {
      if (!Array.isArray(block.items)) block.items = [];

      const addItemBtn = document.createElement('button');
      addItemBtn.type = 'button';
      addItemBtn.className = 'ncs-builder-chip ncs-builder-chip--accent';
      addItemBtn.textContent = '+ Add Grid Item';
      addItemBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        block.items.push({
          id: makeUid('item'),
          title: 'New Card Title',
          body: 'Write a brief description for this community highlight.',
          imgSrc: '',
          imgAlt: '',
          hoverText: '',
          showButton: false,
          buttonText: 'Learn More →',
          buttonHref: '/contact/'
        });
        renderAll();
      });

      const colSelect = document.createElement('select');
      colSelect.className = 'ncs-builder-select';
      colSelect.setAttribute('aria-label', 'Grid columns');
      colSelect.innerHTML = `
        <option value="2"${Number(block.columns) === 2 ? ' selected' : ''}>2 Columns</option>
        <option value="3"${Number(block.columns || 3) === 3 ? ' selected' : ''}>3 Columns</option>
      `;
      colSelect.addEventListener('change', (e) => {
        e.stopPropagation();
        block.columns = Number(colSelect.value) || 3;
        renderAll();
      });

      extraControls.push(addItemBtn, colSelect);

      if (editing) {
        wrapper.appendChild(makeSectionBar(block.id, 'Grid Section', true, extraControls));
      }

      if (block.heading || editing) {
        const headingEl = document.createElement('h2');
        headingEl.className = 'ncs-home-h2';
        headingEl.textContent = block.heading || 'Community Highlights';
        if (editing) {
          headingEl.setAttribute('contenteditable', 'true');
          headingEl.classList.add('ncs-builder-editable');
          headingEl.addEventListener('input', () => {
            block.heading = headingEl.textContent.trim();
          });
        }
        wrapper.appendChild(headingEl);
      }

      const grid = document.createElement('div');
      grid.className = `ocs_grid ncs-builder-grid ncs-builder-grid--cols-${Number(block.columns) === 2 ? 2 : 3}`;

      block.items.forEach((item, idx) => {
        const card = buildCardElement(item, () => {
          block.items.splice(idx, 1);
          renderAll();
        });
        grid.appendChild(card);
      });

      wrapper.appendChild(grid);
    } else if (block.type === 'divider') {
      const styleSelect = document.createElement('select');
      styleSelect.className = 'ncs-builder-select';
      styleSelect.setAttribute('aria-label', 'Divider style');
      const curStyle = block.style || 'line';
      styleSelect.innerHTML = `
        <option value="line"${curStyle === 'line' ? ' selected' : ''}>Clean Line</option>
        <option value="labeled"${curStyle === 'labeled' ? ' selected' : ''}>Labeled Line</option>
        <option value="space"${curStyle === 'space' ? ' selected' : ''}>Open Spacer</option>
      `;
      styleSelect.addEventListener('change', (e) => {
        e.stopPropagation();
        block.style = styleSelect.value;
        renderAll();
      });
      extraControls.push(styleSelect);

      if (editing) {
        wrapper.appendChild(makeSectionBar(block.id, 'Divider', true, extraControls));
      }

      const divWrap = document.createElement('div');
      divWrap.className = `ncs-builder-divider ncs-builder-divider--${curStyle}`;
      if (curStyle === 'labeled') {
        const labelSpan = document.createElement('span');
        labelSpan.className = 'ncs-builder-divider__label';
        labelSpan.textContent = block.label || 'Community Updates';
        if (editing) {
          labelSpan.setAttribute('contenteditable', 'true');
          labelSpan.classList.add('ncs-builder-editable');
          labelSpan.addEventListener('input', () => {
            block.label = labelSpan.textContent.trim();
          });
        }
        divWrap.appendChild(labelSpan);
      } else if (curStyle === 'line') {
        divWrap.innerHTML = '<hr class="ncs-builder-divider__hr">';
      } else {
        divWrap.innerHTML = '<div class="ncs-builder-divider__spacer" aria-hidden="true"></div>';
      }
      wrapper.appendChild(divWrap);
    } else if (block.type === 'events') {
      const limitSelect = document.createElement('select');
      limitSelect.className = 'ncs-builder-select';
      limitSelect.setAttribute('aria-label', 'Number of events to show');
      const curLimit = Number(block.limit || 4);
      limitSelect.innerHTML = `
        <option value="2"${curLimit === 2 ? ' selected' : ''}>Show 2 Events</option>
        <option value="4"${curLimit === 4 ? ' selected' : ''}>Show 4 Events</option>
        <option value="6"${curLimit === 6 ? ' selected' : ''}>Show 6 Events</option>
      `;
      limitSelect.addEventListener('change', (e) => {
        e.stopPropagation();
        block.limit = Number(limitSelect.value) || 4;
        renderAll();
      });
      extraControls.push(limitSelect);

      if (editing) {
        wrapper.appendChild(makeSectionBar(block.id, 'Dynamic Event Cards Widget', true, extraControls));
      }

      const head = document.createElement('div');
      head.className = 'ncs-home-row-head';
      const h2 = document.createElement('h2');
      h2.textContent = block.heading || 'Upcoming Events & Gatherings';
      if (editing) {
        h2.setAttribute('contenteditable', 'true');
        h2.classList.add('ncs-builder-editable');
        h2.addEventListener('input', () => {
          block.heading = h2.textContent.trim();
        });
      }
      const link = document.createElement('a');
      link.href = resolveHref(block.linkHref || '/calendar/');
      link.textContent = block.linkText || 'View Full Calendar →';
      if (editing) {
        link.setAttribute('contenteditable', 'true');
        link.addEventListener('click', (e) => e.preventDefault());
        link.addEventListener('input', () => {
          block.linkText = link.textContent.trim();
        });
      }
      head.appendChild(h2);
      head.appendChild(link);
      wrapper.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'ocs_grid ocs_grid--events';
      grid.innerHTML = '<div class="ocs_grid-cell ocs_grid-cell--header">Loading Events...</div>';
      wrapper.appendChild(grid);

      renderEventCardsInto(grid, curLimit);
    } else if (block.type === 'milestones') {
      const limitSelect = document.createElement('select');
      limitSelect.className = 'ncs-builder-select';
      limitSelect.setAttribute('aria-label', 'Number of milestones to show');
      const curLimit = block.limit === 'all' ? 'all' : Number(block.limit || 1);
      limitSelect.innerHTML = `
        <option value="1"${curLimit === 1 ? ' selected' : ''}>Show 1 Milestone</option>
        <option value="2"${curLimit === 2 ? ' selected' : ''}>Show 2 Milestones</option>
        <option value="3"${curLimit === 3 ? ' selected' : ''}>Show 3 Milestones</option>
        <option value="all"${curLimit === 'all' ? ' selected' : ''}>Show All Milestones</option>
      `;
      limitSelect.addEventListener('change', (e) => {
        e.stopPropagation();
        block.limit = limitSelect.value === 'all' ? 'all' : Number(limitSelect.value);
        renderAll();
      });
      extraControls.push(limitSelect);

      if (editing) {
        wrapper.appendChild(makeSectionBar(block.id, 'Dynamic Milestone Widget', true, extraControls));
      }

      const head = document.createElement('div');
      head.className = 'ncs-home-row-head';
      const h2 = document.createElement('h2');
      h2.textContent = block.heading || 'Community Milestones';
      if (editing) {
        h2.setAttribute('contenteditable', 'true');
        h2.classList.add('ncs-builder-editable');
        h2.addEventListener('input', () => {
          block.heading = h2.textContent.trim();
        });
      }
      const link = document.createElement('a');
      link.href = resolveHref(block.linkHref || '/about/#milestones-container');
      link.textContent = block.linkText || 'View & Manage All →';
      if (editing) {
        link.setAttribute('contenteditable', 'true');
        link.addEventListener('click', (e) => e.preventDefault());
        link.addEventListener('input', () => {
          block.linkText = link.textContent.trim();
        });
      }
      head.appendChild(h2);
      head.appendChild(link);
      wrapper.appendChild(head);

      const container = document.createElement('div');
      container.className = 'ncs-home-milestones';
      container.innerHTML = '<div class="ocs_card ocs_card--status">Loading community milestones...</div>';
      wrapper.appendChild(container);

      renderMilestonesInto(container, curLimit);
    }

    return wrapper;
  }

  function addCustomBlock(type) {
    const id = makeUid(`sec_${type}`);
    let block;

    if (type === 'text') {
      block = {
        id,
        type: 'text',
        heading: 'Community Update',
        body: 'Write a personal note, announcement, or highlight for Poway families and supporters.',
        showButton: true,
        buttonText: 'Contact Tony →',
        buttonHref: '/contact/'
      };
    } else if (type === 'grid') {
      block = {
        id,
        type: 'grid',
        heading: 'Community Highlights',
        columns: 3,
        items: [
          {
            id: makeUid('item'),
            title: 'Highlight One',
            body: 'Describe a program, community partner, or upcoming initiative.',
            imgSrc: '',
            imgAlt: '',
            hoverText: '',
            showButton: false,
            buttonText: 'Learn More →',
            buttonHref: '/about/'
          },
          {
            id: makeUid('item'),
            title: 'Highlight Two',
            body: 'Share another story, resource, or way families can connect.',
            imgSrc: '',
            imgAlt: '',
            hoverText: '',
            showButton: false,
            buttonText: 'Learn More →',
            buttonHref: '/resources/'
          }
        ]
      };
    } else if (type === 'divider') {
      block = {
        id,
        type: 'divider',
        style: 'line',
        label: 'Community Updates'
      };
    } else if (type === 'events') {
      block = {
        id,
        type: 'events',
        heading: 'Upcoming Events & Gatherings',
        linkText: 'View Full Calendar →',
        linkHref: '/calendar/',
        limit: 4
      };
    } else if (type === 'milestones') {
      block = {
        id,
        type: 'milestones',
        heading: 'Community Milestones',
        linkText: 'View & Manage All →',
        linkHref: '/about/#milestones-container',
        limit: 1
      };
    } else {
      return;
    }

    state.customBlocks.push(block);
    state.order.push(id);
    renderAll();

    const addedEl = root?.querySelector(`[data-custom-block-id="${id}"]`);
    addedEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function renderDock() {
    if (!dock) return;
    dock.hidden = !editing;
    if (!editing) {
      dock.innerHTML = '';
      return;
    }

    const hiddenCount = state.hiddenBuiltins.length;
    dock.innerHTML = `
      <div class="ocs_card ncs-builder-dock__card">
        <div class="ncs-builder-dock__head">
          <div>
            <h3 class="ncs-builder-dock__title">Add Section or Widget</h3>
            <p class="ncs-builder-dock__hint">Add text boxes, card grids, dividers, live event cards, or milestone widgets. Use ▲ / ▼ on any section to reorder, or Delete to remove.</p>
          </div>
          ${hiddenCount > 0 ? `<button type="button" id="ncs-restore-builtins-btn" class="ncs-builder-chip ncs-builder-chip--accent">Restore Deleted Sections (${hiddenCount})</button>` : ''}
        </div>
        <div class="ncs-builder-dock__buttons">
          <button type="button" class="ocs_btn ocs_btn--compact ncs-builder-add-btn" data-add-type="text">+ Text Box / Section</button>
          <button type="button" class="ocs_btn ocs_btn--compact ncs-builder-add-btn" data-add-type="grid">+ Grid Section</button>
          <button type="button" class="ocs_btn ocs_btn--compact ncs-builder-add-btn" data-add-type="divider">+ Divider</button>
          <button type="button" class="ocs_btn ocs_btn--compact ncs-builder-add-btn" data-add-type="events">+ Dynamic Event Cards</button>
          <button type="button" class="ocs_btn ocs_btn--compact ncs-builder-add-btn" data-add-type="milestones">+ Milestone Widget</button>
        </div>
      </div>
    `;

    dock.querySelectorAll('.ncs-builder-add-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        addCustomBlock(btn.dataset.addType);
      });
    });

    dock.querySelector('#ncs-restore-builtins-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.hiddenBuiltins = [];
      renderAll();
    });
  }

  function renderAll() {
    if (!root) return;

    // Remove previously rendered custom sections and section control bars
    root.querySelectorAll(':scope > .ncs-builder-block').forEach((el) => el.remove());
    root.querySelectorAll('.ncs-builder-section-bar').forEach((el) => el.remove());

    // Apply visibility and order to all built-in + custom sections
    state.order.forEach((id) => {
      if (BUILTIN_IDS.includes(id)) {
        const el = builtinEls.get(id);
        if (!el) return;
        const isHidden = state.hiddenBuiltins.includes(id);
        el.hidden = isHidden;
        el.classList.toggle('ncs-builder-editing-section', editing && !isHidden);

        if (!isHidden) {
          if (editing) {
            const extras = [];
            if (id === 'pillars' || id === 'partners') {
              const addGridBtn = document.createElement('button');
              addGridBtn.type = 'button';
              addGridBtn.className = 'ncs-builder-chip ncs-builder-chip--accent';
              addGridBtn.textContent = '+ Add Grid Item';
              addGridBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                state.extraGridItems[id].push({
                  id: makeUid('item'),
                  title: 'New Card Title',
                  body: 'Click to describe this program, partner, or highlight.',
                  imgSrc: '',
                  imgAlt: '',
                  hoverText: '',
                  showButton: true,
                  buttonText: 'Learn More →',
                  buttonHref: '/contact/'
                });
                renderAll();
              });
              extras.push(addGridBtn);
            }
            const label = el.getAttribute('data-section-label') || id;
            el.insertBefore(makeSectionBar(id, label, false, extras), el.firstChild);
          }
          root.appendChild(el);
        }
      } else {
        const block = getBlockById(id);
        if (!block) return;
        const blockEl = buildCustomBlockElement(block);
        blockEl.classList.toggle('ncs-builder-editing-section', editing);
        root.appendChild(blockEl);
      }
    });

    renderExtraGridItems();
    renderDock();
  }

  return {
    onLoad(data) {
      state = normalizeState(data?._homeBuilder);
      renderAll();
    },
    onEditModeChange(enable) {
      if (enable) {
        snapshot = cloneState(state);
      } else {
        snapshot = null;
      }
      editing = Boolean(enable);
      document.body.classList.toggle('ncs-home-builder-active', editing);
      renderAll();
    },
    onSave(payload) {
      payload._homeBuilder = cloneState(state);
    },
    onCancel() {
      if (snapshot) {
        state = cloneState(snapshot);
        snapshot = null;
      }
      editing = false;
      document.body.classList.remove('ncs-home-builder-active');
      renderAll();
    }
  };
}
