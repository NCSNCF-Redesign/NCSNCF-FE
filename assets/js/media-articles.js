// assets/js/media-articles.js
import { pythonURI, fetchOptions } from './api/config.js';

const ALLOWED_EDITOR_UIDS = new Set(['tonyrubino', 'trubino']);

export function getFallbackMedia(baseurl = '') {
  return [
    {
      id: 'fallback-1',
      title: 'Playing with Heart — Poway Padres Documentary Film',
      date: '2021-07-23',
      category: 'Video',
      source: 'NCSNCF & Riot House Films',
      url: 'https://vimeo.com/580516239',
      summary: 'Produced by the North County Special Needs Community Foundation and Riot House Films (filmed by Brian Jenkins during the 2019 season), Playing with Heart follows Coach Tony Rubino and the Poway Padres Special Olympics softball team on their championship journey. Premiered July 23, 2021 before 300 community members at Maranatha Chapel in 4S Ranch.',
      thumbnail: `${baseurl}/images/gallery/poway-padres-gold-medal.jpg`,
      author: 'NCSNCF & Riot House Films',
      featured: true
    },
    {
      id: 'fallback-2',
      title: 'The Faces of San Diego: Tony Rubino, Nonprofit Executive',
      date: '2023-05-15',
      category: 'Article',
      source: 'The Faces of San Diego',
      url: 'https://thefacesofsandiego.com/tony-rubino-nonprofit-executive/',
      summary: 'Community profile highlighting Foundation Founder & President Tony Rubino—from his leadership at the San Diego Hilton & Resort on Mission Bay to coaching the Poway Padres for over 25 years, producing Playing with Heart, and championing independent housing in Poway.',
      thumbnail: `${baseurl}/images/tony-rubio-friend.png`,
      author: 'The Faces of San Diego',
      featured: false
    },
    {
      id: 'fallback-3',
      title: 'Poway Padres & Local First Responders: Annual Poway Heroes Tradition',
      date: '2024-10-20',
      category: 'Photo Gallery',
      source: 'North County Special Needs Community Foundation',
      url: `${baseurl}/images/gallery/5df5d6_1200fb9059344939abe7a788312e6120~mv2.jpg`,
      summary: 'Originally started around Halloween by Tony and Sue Rubino as the Jack O Smash, the annual Poway Heroes softball game brings the Poway Padres together with Poway Sheriffs, Firefighters, and local leaders to build community awareness and lasting friendships.',
      thumbnail: `${baseurl}/images/gallery/5df5d6_1200fb9059344939abe7a788312e6120~mv2.jpg`,
      author: 'Tony Rubino',
      featured: false
    },
    {
      id: 'fallback-4',
      title: 'Poway City Council Unanimously Approves 60-Unit Monte Vista Affordable Housing Project',
      date: '2023-06-01',
      category: 'Article',
      source: 'City of Poway',
      url: 'https://poway.org/',
      summary: "Building on the success of Villa de Vida, the Poway City Council unanimously approved Wakeland Housing's 60-unit affordable housing complex on Monte Vista Road across from Palomar Medical Center Poway—dedicating 15 units to adults with developmental disabilities and 44 units to military veterans and their families.",
      thumbnail: `${baseurl}/images/gallery/community-fundrasing-event.jpg`,
      author: 'City of Poway',
      featured: false
    },
    {
      id: 'fallback-5',
      title: 'Villa de Vida Poway: 54-Unit Independent Living Community Opens on Oak Knoll Road',
      date: '2020-10-01',
      category: 'Article',
      source: 'Villa de Vida Poway',
      url: 'https://www.villadevida.org/',
      summary: 'Developed in partnership with Mercy Housing California and local community advocates including Tony Rubino and NCSNCF, Villa de Vida Poway provides 54 affordable independent apartment homes tailored for adults with intellectual and developmental disabilities.',
      thumbnail: `${baseurl}/images/NCSNCF.jpg`,
      author: 'Villa de Vida',
      featured: false
    },
    {
      id: 'fallback-6',
      title: 'Community Bowling Nights, Pizza Parties & Year-End Gatherings',
      date: '2024-06-15',
      category: 'Photo Gallery',
      source: 'North County Special Needs Community Foundation',
      url: `${baseurl}/images/gallery/bowling-party-1.jpg`,
      summary: 'Moments from Poway Padres team gatherings, bowling nights, pizza parties, holiday parades, and year-end community celebrations bringing athletes, parents, caregivers, and volunteers together across Poway.',
      thumbnail: `${baseurl}/images/gallery/bowling-party-1.jpg`,
      author: 'NCSNCF Community',
      featured: false
    },
    {
      id: 'fallback-7',
      title: "Hosting Ecuador's Special Olympics Soccer Team at Lake Poway",
      date: '2015-07-23',
      category: 'Photo Gallery',
      source: 'North County Special Needs Community Foundation',
      url: `${baseurl}/images/gallery/group-photo.jpg`,
      summary: "Ahead of the 2015 Special Olympics World Games in Los Angeles, Poway community members and city leaders hosted Ecuador's Special Olympics soccer team for two days—highlighted by a community BBQ with entertainment at Lake Poway and a farewell send-off at Poway City Hall.",
      thumbnail: `${baseurl}/images/gallery/group-photo.jpg`,
      author: 'NCSNCF Archive',
      featured: false
    }
  ];
}

export function initMediaHub(baseurl = '') {
  const FALLBACK_MEDIA = getFallbackMedia(baseurl);

  let mediaItems = [];
  let pendingItems = [];
  let customUrls = [];
  let hiddenItems = [];
  let currentCategory = 'all';
  let currentSort = 'date_desc';
  let currentSearch = '';
  let mediaVectorIds = null;
  let mediaVectorQuery = '';
  let mediaVectorTimer = null;
  let isAuthorizedEditor = false;
  let lastFocusedElement = null;
  let toastTimer = null;

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function sanitizeUrl(url, fallback = '#') {
    if (!url || typeof url !== 'string') return fallback;
    const trimmed = url.trim();
    if (!trimmed) return fallback;
    if (trimmed.startsWith('/')) return trimmed;
    try {
      const parsed = new URL(trimmed, window.location.origin);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch (_) {
      return fallback;
    }
    return fallback;
  }

  function isExternalUrl(url) {
    if (!url || url === '#' || url.startsWith('/')) return false;
    try {
      return new URL(url, window.location.origin).origin !== window.location.origin;
    } catch (_) {
      return false;
    }
  }

  function getVideoEmbedUrl(url) {
    if (!url) return null;
    try {
      const parsed = new URL(url, window.location.origin);
      const host = parsed.hostname.replace(/^www\./, '');
      if (host === 'youtube.com' || host === 'm.youtube.com') {
        if (parsed.pathname.startsWith('/embed/')) return parsed.href;
        const v = parsed.searchParams.get('v');
        if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`;
        const shorts = parsed.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]+)/);
        if (shorts) return `https://www.youtube.com/embed/${encodeURIComponent(shorts[1])}`;
      }
      if (host === 'youtu.be') {
        const id = parsed.pathname.slice(1).split('/')[0];
        if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
      }
      if (host === 'vimeo.com') {
        const id = parsed.pathname.replace(/^\//, '').split('/')[0];
        if (/^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  function isFallbackItem(item) {
    return String(item?.id || '').startsWith('fallback-');
  }

  function formatDate(isoStr) {
    if (!isoStr) return 'Date TBD';
    const parts = String(isoStr).split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      }
    }
    return isoStr;
  }

  function getCtaLabel(category) {
    switch (category) {
      case 'Video':
        return 'Watch Video';
      case 'Photo Gallery':
        return 'View Photos';
      case 'Press Release':
        return 'Read Release';
      default:
        return 'Read Article';
    }
  }

  function showToast(message, type = 'info') {
    const toast = document.getElementById('media-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.dataset.type = type;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3800);
  }

  async function checkPermissions() {
    try {
      const res = await fetch(`${pythonURI}/api/id`, fetchOptions);
      if (!res.ok) return;
      const user = await res.json();
      const uid = (user.uid || '').toLowerCase().trim();
      const role = (user.role || '').toLowerCase().trim();

      if (
        Boolean(user.is_admin) ||
        ['admin', 'teacher', 'staff'].includes(role) ||
        ALLOWED_EDITOR_UIDS.has(uid)
      ) {
        isAuthorizedEditor = true;
        document.querySelector('.ncs-media')?.classList.add('ncs-media--admin');
        const adminBar = document.getElementById('media-admin-bar');
        if (adminBar) adminBar.style.display = 'flex';
        await loadScraperState();
      }
    } catch (err) {
      console.warn('Could not verify permissions for media hub:', err);
    }
  }

  async function loadScraperState() {
    try {
      const res = await fetch(`${pythonURI}/api/media-hub/scraper`, fetchOptions);
      if (!res.ok) return;
      const data = await res.json();
      const toggle = document.getElementById('scraper-enabled-toggle');
      if (toggle && data.config) {
        toggle.checked = Boolean(data.config.enabled);
      }
      customUrls = Array.isArray(data.config?.custom_urls) ? data.config.custom_urls : [];
      hiddenItems = Array.isArray(data.config?.hidden_items) ? data.config.hidden_items : [];
      pendingItems = Array.isArray(data.pending) ? data.pending : [];
      renderCustomSources();
      renderHiddenItems();
      renderSuggestions();
    } catch (err) {
      console.warn('Could not load scraper configuration:', err);
    }
  }

  function renderCustomSources() {
    const list = document.getElementById('custom-sources-list');
    if (!list) return;

    list.innerHTML = '';
    if (customUrls.length === 0) {
      list.innerHTML = '<p style="margin: 0; font-size: 0.9rem; opacity: 0.75;">No custom recurring source URLs saved yet.</p>';
      return;
    }

    customUrls.forEach((url) => {
      const row = document.createElement('div');
      row.className = 'ocs__card';
      row.style.cssText = 'padding: 0.6rem 0.85rem; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap;';

      const safeHref = sanitizeUrl(url, '');
      row.innerHTML = `
        <a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" style="word-break: break-all; font-size: 0.92rem;">
          ${escapeHtml(url)}
        </a>
        <button type="button" class="ocs__btn ncs-btn-danger btn-remove-custom-source" style="padding: 0.3rem 0.65rem; font-size: 0.85rem;">
          Remove
        </button>
      `;

      row.querySelector('.btn-remove-custom-source')?.addEventListener('click', (e) => {
        handleRemoveCustomSource(url, e.currentTarget);
      });

      list.appendChild(row);
    });
  }

  function renderHiddenItems() {
    const list = document.getElementById('hidden-items-list');
    if (!list) return;

    list.innerHTML = '';
    if (hiddenItems.length === 0) {
      list.innerHTML = '<p style="margin: 0; font-size: 0.9rem; opacity: 0.75;">No permanently hidden posts.</p>';
      return;
    }

    hiddenItems.forEach((entry) => {
      const row = document.createElement('div');
      row.className = 'ocs__card';
      row.style.cssText = 'padding: 0.6rem 0.85rem; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap;';

      const label = entry.title || entry.key;
      const safeHref = entry.url ? sanitizeUrl(entry.url, '') : '';
      row.innerHTML = `
        <div style="flex: 1; min-width: 200px; font-size: 0.92rem;">
          <strong>${escapeHtml(label)}</strong>
          ${safeHref ? ` &mdash; <a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" style="word-break: break-all;">View link</a>` : ''}
        </div>
        <button type="button" class="ocs__btn ncs-btn-secondary btn-unhide-item" style="padding: 0.3rem 0.65rem; font-size: 0.85rem;">
          Unhide
        </button>
      `;

      row.querySelector('.btn-unhide-item')?.addEventListener('click', (e) => {
        handleUnhideItem(entry.key, e.currentTarget);
      });

      list.appendChild(row);
    });
  }

  async function handleUnhideItem(key, btnEl) {
    if (btnEl) btnEl.disabled = true;
    try {
      const res = await fetch(`${pythonURI}/api/media-hub/suggestions`, {
        ...fetchOptions,
        method: 'POST',
        body: JSON.stringify({ action: 'unhide', key })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Server returned ${res.status}`);

      hiddenItems = Array.isArray(data.config?.hidden_items)
        ? data.config.hidden_items
        : hiddenItems.filter((h) => h.key !== key);
      renderHiddenItems();
      showToast('Post unhidden — it will reappear on the next scan.', 'success');
    } catch (err) {
      if (btnEl) btnEl.disabled = false;
      showToast(`Could not unhide post: ${err.message}`, 'error');
    }
  }

  async function handleQuickScrapeUrl(e) {
    e.preventDefault();
    const input = document.getElementById('scrape-single-url-input');
    const btn = document.getElementById('scrape-single-url-btn');
    if (!input) return;

    const rawUrl = input.value.trim();
    if (!rawUrl || sanitizeUrl(rawUrl, '') === '') {
      showToast('Please enter a valid http:// or https:// URL.', 'error');
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Fetching...';
    }

    try {
      const res = await fetch(`${pythonURI}/api/media-hub/scraper`, {
        ...fetchOptions,
        method: 'POST',
        body: JSON.stringify({ scrape_url: rawUrl })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Server returned ${res.status}`);

      pendingItems = Array.isArray(data.pending) ? data.pending : pendingItems;
      renderSuggestions();
      input.value = '';
      showToast(data.message || 'Link scraped and added to pending queue!', 'success');

      document.getElementById('media-suggestions-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      showToast(`Could not scrape link: ${err.message}`, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Fetch Link to Queue';
      }
    }
  }

  async function handleAddCustomSource(e) {
    e.preventDefault();
    const input = document.getElementById('custom-source-url-input');
    const btn = document.getElementById('add-custom-source-btn');
    if (!input) return;

    const rawUrl = input.value.trim();
    if (!rawUrl || sanitizeUrl(rawUrl, '') === '') {
      showToast('Please enter a valid http:// or https:// source URL.', 'error');
      return;
    }
    if (customUrls.includes(rawUrl)) {
      showToast('That source URL is already saved.', 'info');
      return;
    }

    const updated = [...customUrls, rawUrl];
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Saving...';
    }

    try {
      const res = await fetch(`${pythonURI}/api/media-hub/scraper`, {
        ...fetchOptions,
        method: 'POST',
        body: JSON.stringify({ custom_urls: updated })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Server returned ${res.status}`);

      customUrls = Array.isArray(data.config?.custom_urls) ? data.config.custom_urls : updated;
      renderCustomSources();
      input.value = '';
      showToast('Recurring news source saved.', 'success');
    } catch (err) {
      showToast(`Could not save source URL: ${err.message}`, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '+ Save Source URL';
      }
    }
  }

  async function handleRemoveCustomSource(urlToRemove, btnEl) {
    if (btnEl) btnEl.disabled = true;
    const updated = customUrls.filter((u) => u !== urlToRemove);

    try {
      const res = await fetch(`${pythonURI}/api/media-hub/scraper`, {
        ...fetchOptions,
        method: 'POST',
        body: JSON.stringify({ custom_urls: updated })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Server returned ${res.status}`);

      customUrls = Array.isArray(data.config?.custom_urls) ? data.config.custom_urls : updated;
      renderCustomSources();
      showToast('Source URL removed.', 'info');
    } catch (err) {
      if (btnEl) btnEl.disabled = false;
      showToast(`Could not remove source URL: ${err.message}`, 'error');
    }
  }

  function renderSuggestions() {
    const panel = document.getElementById('media-suggestions-panel');
    const list = document.getElementById('media-suggestions-list');
    const countEl = document.getElementById('pending-count');
    if (!panel || !list || !countEl) return;

    countEl.textContent = pendingItems.length;
    panel.style.display = pendingItems.length > 0 ? 'block' : 'none';
    list.innerHTML = '';

    pendingItems.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'ocs__card';
      card.style.cssText = 'padding: 1rem; display: flex; justify-content: space-between; gap: 1rem; align-items: center; flex-wrap: wrap;';

      const previewUrl = sanitizeUrl(item.url, '');
      card.innerHTML = `
        <div style="flex: 1; min-width: 240px;">
          <strong>${escapeHtml(item.title)}</strong>
          <span style="opacity: 0.75;">(${escapeHtml(item.category || 'Article')} &bull; ${escapeHtml(formatDate(item.date))})</span>
          <p style="margin: 0.35rem 0; font-size: 0.9rem;">${escapeHtml(item.summary || '')}</p>
          ${previewUrl ? `<a href="${escapeHtml(previewUrl)}" target="_blank" rel="noopener noreferrer">Preview Source &rarr;</a>` : ''}
        </div>
        <div style="display: flex; gap: 0.5rem; flex-shrink: 0; flex-wrap: wrap;">
          <button type="button" class="ocs__btn ncs-btn btn-approve-suggestion">Approve &amp; Publish</button>
          <button type="button" class="ocs__btn ncs-btn-secondary btn-dismiss-suggestion">Dismiss</button>
          <button type="button" class="ocs__btn ncs-btn-danger btn-hide-suggestion">Permanently Hide</button>
        </div>
      `;

      card.querySelector('.btn-approve-suggestion')?.addEventListener('click', (e) => {
        handleSuggestionAction(item.id, 'approve', e.currentTarget);
      });
      card.querySelector('.btn-dismiss-suggestion')?.addEventListener('click', (e) => {
        handleSuggestionAction(item.id, 'dismiss', e.currentTarget);
      });
      card.querySelector('.btn-hide-suggestion')?.addEventListener('click', (e) => {
        handleSuggestionAction(item.id, 'hide', e.currentTarget);
      });

      list.appendChild(card);
    });
  }

  async function handleSuggestionAction(itemId, action, btnEl) {
    if (btnEl) btnEl.disabled = true;
    try {
      const res = await fetch(`${pythonURI}/api/media-hub/suggestions`, {
        ...fetchOptions,
        method: 'POST',
        body: JSON.stringify({ id: itemId, action })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Server returned ${res.status}`);

      pendingItems = Array.isArray(data.pending)
        ? data.pending
        : pendingItems.filter((p) => p.id !== itemId);
      renderSuggestions();

      if (action === 'approve') {
        if (Array.isArray(data.articles)) {
          mediaItems = data.articles;
          renderMediaGrid();
        } else {
          await fetchMedia();
        }
        showToast('Suggested media item published!', 'success');
      } else if (action === 'hide') {
        if (Array.isArray(data.config?.hidden_items)) {
          hiddenItems = data.config.hidden_items;
          renderHiddenItems();
        }
        showToast('Post permanently hidden from future scans.', 'info');
      } else {
        showToast('Suggestion dismissed until next scan.', 'info');
      }
    } catch (err) {
      if (btnEl) btnEl.disabled = false;
      showToast(`Error updating suggestion: ${err.message}`, 'error');
    }
  }

  async function handleDismissAllSuggestions(btnEl) {
    if (btnEl) btnEl.disabled = true;
    try {
      const res = await fetch(`${pythonURI}/api/media-hub/suggestions`, {
        ...fetchOptions,
        method: 'POST',
        body: JSON.stringify({ action: 'dismiss_all' })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Server returned ${res.status}`);

      pendingItems = [];
      renderSuggestions();
      showToast('All suggestions dismissed until next scan.', 'info');
    } catch (err) {
      showToast(`Could not dismiss suggestions: ${err.message}`, 'error');
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  }

  async function fetchMedia() {
    try {
      const res = await fetch(`${pythonURI}/api/media-hub`, fetchOptions);
      if (res.ok) {
        const data = await res.json();
        mediaItems = Array.isArray(data) ? data : [];
      } else {
        mediaItems = [...FALLBACK_MEDIA];
      }
    } catch (_) {
      mediaItems = [...FALLBACK_MEDIA];
    }
    renderMediaGrid();
  }

  function filterAndSortLocal(items) {
    let list = [...items];

    if (currentCategory && currentCategory !== 'all') {
      list = list.filter(
        (item) => (item.category || '').toLowerCase() === currentCategory.toLowerCase()
      );
    }

    if (currentSearch) {
      const q = currentSearch.toLowerCase();
      if (mediaVectorIds && mediaVectorQuery === q) {
        const scoreOrder = mediaVectorIds;
        list = list.filter((item) => scoreOrder.has(String(item.id)));
        list.sort((a, b) => scoreOrder.get(String(a.id)) - scoreOrder.get(String(b.id)));
        return list;
      }
      list = list.filter((item) => {
        const haystack = [item.title, item.summary, item.source, item.author, item.category]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    list.sort((a, b) => {
      if (currentSort === 'date_asc') return (a.date || '').localeCompare(b.date || '');
      if (currentSort === 'title_asc') return (a.title || '').localeCompare(b.title || '');
      if (currentSort === 'title_desc') return (b.title || '').localeCompare(a.title || '');
      return (b.date || '').localeCompare(a.date || '');
    });

    return list;
  }

  function buildCardElement(item, isFeatured = false) {
    const card = document.createElement('article');
    card.className = isFeatured
      ? 'ocs__card ncs-media__card ncs-media__card--featured'
      : 'ocs__card ncs-media__card';

    const catText = item.category || 'Article';
    const catLower = catText.toLowerCase().replace(/\s+/g, '-');
    const badgeClass = `ncs-media__badge--${catLower}`;
    const placeholderImg = `https://placehold.co/600x340/fdf3e7/604140?text=${encodeURIComponent(catText)}`;
    const thumbUrl = sanitizeUrl(item.thumbnail, placeholderImg);
    const linkUrl = sanitizeUrl(item.url, '#');
    const external = isExternalUrl(linkUrl);
    const embedUrl = catText === 'Video' ? getVideoEmbedUrl(linkUrl) : null;
    const opensModal = Boolean(embedUrl) || catText === 'Photo Gallery';
    const formattedDate = formatDate(item.date);
    const ctaText = getCtaLabel(catText);
    const canModify = isAuthorizedEditor && !isFallbackItem(item);

    const primaryActionHtml = opensModal
      ? `<button type="button" class="ocs__btn ncs-btn btn-open-modal">${escapeHtml(ctaText)} &rarr;</button>`
      : `<a
           href="${escapeHtml(linkUrl)}"
           class="ocs__btn ncs-btn"
           ${external ? 'target="_blank" rel="noopener noreferrer"' : ''}
         >
           ${escapeHtml(ctaText)} ${external ? '<span aria-hidden="true">&#8599;</span><span class="sr-only"> (opens in new tab)</span>' : '&rarr;'}
         </a>`;

    card.innerHTML = `
      <div class="ncs-media__card-media">
        <img class="ncs-media__card-img" src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(item.title)}" loading="lazy">
        <span class="ncs-media__badge ${escapeHtml(badgeClass)}">${escapeHtml(catText)}</span>
      </div>
      <div class="ncs-media__card-body">
        ${isFeatured ? '<span class="ncs-media__spotlight-tag">Featured Spotlight</span>' : ''}
        <div class="ncs-media__card-meta">
          <span>${escapeHtml(formattedDate)}</span>
          ${item.source ? `<span>&bull; ${escapeHtml(item.source)}</span>` : ''}
          ${item.author ? `<span>&bull; ${escapeHtml(item.author)}</span>` : ''}
        </div>
        <h2 class="ncs-media__card-title">${escapeHtml(item.title)}</h2>
        <p class="ncs-media__card-desc">${escapeHtml(item.summary || 'Select below to view full coverage.')}</p>
        <div class="ncs-media__card-footer${canModify ? ' ncs-media__card-footer--admin' : ''}">
          <div class="ncs-media__card-actions-row">
            ${primaryActionHtml}
            <button type="button" class="ocs__btn ncs-btn-secondary btn-share-media" aria-label="Copy link to ${escapeHtml(item.title)}">
              Share
            </button>
          </div>
          ${
            canModify
              ? `<div class="ncs-media__card-admin-actions">
                   <button type="button" class="ocs__btn ncs-btn-secondary btn-edit-media">Edit</button>
                   <button type="button" class="ocs__btn ncs-btn-danger btn-delete-media">Delete</button>
                 </div>`
              : ''
          }
        </div>
      </div>
    `;

    const imgEl = card.querySelector('.ncs-media__card-img');
    if (imgEl) {
      imgEl.addEventListener('error', () => { imgEl.src = placeholderImg; }, { once: true });
    }

    card.querySelector('.btn-open-modal')?.addEventListener('click', () => {
      openMediaLightbox(item, embedUrl, thumbUrl, linkUrl);
    });

    card.querySelector('.btn-share-media')?.addEventListener('click', () => {
      handleShareItem(item, linkUrl);
    });

    if (canModify) {
      card.querySelector('.btn-edit-media')?.addEventListener('click', (e) => {
        openEditPanel(item, e.currentTarget);
      });

      const delBtn = card.querySelector('.btn-delete-media');
      if (delBtn) {
        let confirmTimer = null;
        delBtn.addEventListener('click', () => {
          if (delBtn.dataset.confirming === 'true') {
            clearTimeout(confirmTimer);
            delBtn.disabled = true;
            delBtn.textContent = 'Deleting...';
            handleDeleteItem(item.id, delBtn);
          } else {
            delBtn.dataset.confirming = 'true';
            delBtn.classList.add('is-confirming');
            delBtn.textContent = 'Confirm Delete?';
            confirmTimer = setTimeout(() => {
              delBtn.dataset.confirming = 'false';
              delBtn.classList.remove('is-confirming');
              delBtn.textContent = 'Delete';
            }, 4000);
          }
        });
      }
    }

    return card;
  }

  function renderMediaGrid() {
    const grid = document.getElementById('media-grid');
    const spotlight = document.getElementById('media-spotlight');
    const countEl = document.getElementById('media-results-count');
    if (!grid) return;

    const displayed = filterAndSortLocal(mediaItems);
    if (countEl) {
      countEl.textContent = `Showing ${displayed.length} of ${mediaItems.length} item${mediaItems.length === 1 ? '' : 's'}`;
    }

    grid.innerHTML = '';
    if (spotlight) {
      spotlight.innerHTML = '';
      spotlight.hidden = true;
    }

    if (displayed.length === 0) {
      grid.innerHTML = `
        <div class="ncs-media__empty">
          <h3>No Media Coverage Found</h3>
          <p>Try selecting another category or clearing your search keywords.</p>
        </div>
      `;
      return;
    }

    const featuredItem = displayed.find((item) => Boolean(item.featured));
    const remainingItems = featuredItem
      ? displayed.filter((item) => item.id !== featuredItem.id)
      : displayed;

    if (featuredItem && spotlight) {
      spotlight.appendChild(buildCardElement(featuredItem, true));
      spotlight.hidden = false;
    }

    remainingItems.forEach((item) => grid.appendChild(buildCardElement(item, false)));
  }

  function openMediaLightbox(item, embedUrl, thumbUrl, linkUrl) {
    const dialog = document.getElementById('media-lightbox');
    const titleEl = document.getElementById('media-lightbox-title');
    const bodyEl = document.getElementById('media-lightbox-body');
    if (!dialog || !titleEl || !bodyEl) return;

    titleEl.textContent = item.title || 'Media Preview';
    bodyEl.innerHTML = '';

    if (embedUrl) {
      bodyEl.innerHTML = `
        <div class="ncs-media__video-frame">
          <iframe
            src="${escapeHtml(embedUrl)}"
            title="${escapeHtml(item.title)}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen
          ></iframe>
        </div>
        ${item.summary ? `<p class="ncs-media__modal-caption">${escapeHtml(item.summary)}</p>` : ''}
      `;
    } else {
      const hasExternalTarget = linkUrl && linkUrl !== '#' && isExternalUrl(linkUrl);
      bodyEl.innerHTML = `
        <div class="ncs-media__modal-stage">
          <img class="ncs-media__photo-preview" src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(item.title)}">
        </div>
        <div class="ncs-media__modal-info">
          <div class="ncs-media__modal-meta">
            <span>${escapeHtml(formatDate(item.date))}</span>
            ${item.source ? `<span>&bull; ${escapeHtml(item.source)}</span>` : ''}
            ${item.author ? `<span>&bull; ${escapeHtml(item.author)}</span>` : ''}
          </div>
          ${item.summary ? `<p class="ncs-media__modal-caption">${escapeHtml(item.summary)}</p>` : ''}
          ${
            hasExternalTarget
              ? `<div class="ncs-media__modal-footer">
                   <a href="${escapeHtml(linkUrl)}" class="ocs__btn ncs-btn" target="_blank" rel="noopener noreferrer">Open Full Page &#8599;<span class="sr-only"> (opens in new tab)</span></a>
                 </div>`
              : ''
          }
        </div>
      `;
    }

    dialog.showModal();
  }

  function closeMediaLightbox() {
    const dialog = document.getElementById('media-lightbox');
    const bodyEl = document.getElementById('media-lightbox-body');
    if (bodyEl) bodyEl.innerHTML = '';
    if (dialog && dialog.open) dialog.close();
  }

  async function handleShareItem(item, linkUrl) {
    const shareTarget =
      linkUrl && linkUrl !== '#'
        ? new URL(linkUrl, window.location.origin).href
        : window.location.href;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareTarget);
      } else {
        const temp = document.createElement('input');
        temp.value = shareTarget;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        temp.remove();
      }
      showToast(`Link copied for "${item.title}"`, 'success');
    } catch (_) {
      showToast('Could not copy link automatically.', 'error');
    }
  }

  function updateThumbnailPreview(url) {
    const wrap = document.getElementById('media-thumb-preview');
    const img = document.getElementById('media-thumb-preview-img');
    const status = document.getElementById('media-thumb-preview-status');
    if (!wrap || !img || !status) return;

    const clean = sanitizeUrl(url, '');
    if (!clean) {
      wrap.classList.remove('is-visible');
      img.removeAttribute('src');
      status.textContent = '';
      return;
    }

    wrap.classList.add('is-visible');
    status.textContent = 'Loading preview...';
    img.onload = () => { status.textContent = 'Image preview loaded.'; };
    img.onerror = () => { status.textContent = 'Could not load image from this URL. A placeholder will be used instead.'; };
    img.src = clean;
  }

  function setAdminPanelVisibility(isOpen) {
    const panel = document.getElementById('media-admin-panel');
    const toggleBtn = document.getElementById('toggle-add-media-btn');
    if (!panel) return;
    panel.style.display = isOpen ? 'block' : 'none';
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(isOpen));
  }

  const BUILTIN_GALLERY_IMAGES = [
    { label: 'Poway Padres Gold Medal', url: `${baseurl}/images/gallery/poway-padres-gold-medal.jpg` },
    { label: 'Poway Firefighters Visit', url: `${baseurl}/images/gallery/5df5d6_1200fb9059344939abe7a788312e6120~mv2.jpg` },
    { label: 'Bowling Party', url: `${baseurl}/images/gallery/bowling-party-1.jpg` },
    { label: 'Community Social', url: `${baseurl}/images/gallery/5df5d6_6605eac1fa1845d7b33e3f15d00cdec3~mv2.jpg` },
    { label: 'Community Fundraising', url: `${baseurl}/images/gallery/community-fundrasing-event.jpg` },
    { label: 'Group Photo', url: `${baseurl}/images/gallery/group-photo.jpg` },
    { label: 'Pizza Party', url: `${baseurl}/images/gallery/pizza-party.jpg` },
    { label: 'NCSNCF Courtyard', url: `${baseurl}/images/NCSNCF.jpg` },
    { label: 'Poway Padres Team', url: `${baseurl}/images/NCSNCF%20header.jpg` },
    { label: 'Tony Rubino & Friend', url: `${baseurl}/images/tony-rubio-friend.png` }
  ];

  function selectThumbnailUrl(url) {
    const thumbInput = document.getElementById('media-input-thumbnail');
    const urlInput = document.getElementById('media-input-url');
    const categorySelect = document.getElementById('media-input-category');
    if (thumbInput) {
      thumbInput.value = url;
    }
    if (categorySelect && categorySelect.value === 'Photo Gallery' && urlInput && !urlInput.value.trim()) {
      urlInput.value = url;
    }
    updateThumbnailPreview(url);
    document.querySelectorAll('.ncs-media__picker-item').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.imgUrl === url);
    });
  }

  async function loadMediaImagePicker() {
    const grid = document.getElementById('media-image-picker-grid');
    if (!grid) return;
    grid.innerHTML = '<p class="ncs-media__picker-empty">Loading images...</p>';

    const collected = [];
    const seen = new Set();
    const pushItem = (label, rawUrl) => {
      const clean = sanitizeUrl(rawUrl, '');
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      collected.push({ label: label || 'Image', url: clean });
    };

    try {
      const res = await fetch(`${pythonURI}/api/media`, fetchOptions);
      if (res.ok) {
        const uploaded = await res.json();
        const list = Array.isArray(uploaded) ? uploaded : (uploaded.media || []);
        list.forEach((m) => {
          const raw = m.url || m.image_url || m.file_path || '';
          if (!raw) return;
          const resolved = raw.startsWith('http') ? raw : `${pythonURI}${raw.startsWith('/') ? '' : '/'}${raw}`;
          pushItem(m.caption || m.title || m.filename || 'Uploaded image', resolved);
        });
      }
    } catch (_) {}

    BUILTIN_GALLERY_IMAGES.forEach((item) => pushItem(item.label, item.url));

    if (collected.length === 0) {
      grid.innerHTML = '<p class="ncs-media__picker-empty">No images available yet. Upload an image above.</p>';
      return;
    }

    const currentVal = (document.getElementById('media-input-thumbnail')?.value || '').trim();
    grid.innerHTML = '';
    collected.forEach((entry) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ncs-media__picker-item${currentVal === entry.url ? ' is-selected' : ''}`;
      btn.dataset.imgUrl = entry.url;
      btn.setAttribute('role', 'listitem');
      btn.innerHTML = `
        <img src="${escapeHtml(entry.url)}" alt="${escapeHtml(entry.label)}" loading="lazy">
        <span>${escapeHtml(entry.label)}</span>
      `;
      btn.addEventListener('click', () => {
        selectThumbnailUrl(entry.url);
        showToast(`Selected "${entry.label}"`, 'success');
      });
      grid.appendChild(btn);
    });
  }

  async function handleImageFileUpload(file) {
    if (!file) return;
    const uploadBtn = document.getElementById('media-upload-file-btn');
    if (uploadBtn) {
      uploadBtn.disabled = true;
      uploadBtn.textContent = 'Uploading...';
    }

    const formData = new FormData();
    formData.append('file', file);
    const titleVal = (document.getElementById('media-input-title')?.value || '').trim();
    if (titleVal) {
      formData.append('caption', titleVal);
      formData.append('alt_text', titleVal);
    }

    const token =
      localStorage.getItem('jwt') ||
      sessionStorage.getItem('jwt') ||
      localStorage.getItem('jwt_python_flask') ||
      localStorage.getItem('token');

    try {
      const res = await fetch(`${pythonURI}/api/media`, {
        method: 'POST',
        mode: fetchOptions?.mode || 'cors',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || data.message || `Upload failed (${res.status})`);
      }

      const rawUrl = data.url || data.image_url || '';
      const resolved = rawUrl.startsWith('http') ? rawUrl : `${pythonURI}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
      selectThumbnailUrl(resolved);
      showToast('Image uploaded and selected!', 'success');

      const picker = document.getElementById('media-image-picker');
      if (picker && !picker.hidden) {
        loadMediaImagePicker();
      }
    } catch (err) {
      showToast(`Image upload failed: ${err.message}`, 'error');
    } finally {
      if (uploadBtn) {
        uploadBtn.disabled = false;
        uploadBtn.textContent = 'Upload Image';
      }
      const fileInput = document.getElementById('media-upload-file-input');
      if (fileInput) fileInput.value = '';
    }
  }

  function closeEditPanel() {
    setAdminPanelVisibility(false);
    document.getElementById('media-item-form')?.reset();
    const picker = document.getElementById('media-image-picker');
    const pickerBtn = document.getElementById('media-toggle-picker-btn');
    if (picker) picker.hidden = true;
    if (pickerBtn) pickerBtn.setAttribute('aria-expanded', 'false');
    updateThumbnailPreview('');
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
    }
    lastFocusedElement = null;
  }

  function openEditPanel(item, triggerEl = null) {
    const panel = document.getElementById('media-admin-panel');
    const heading = document.getElementById('media-panel-heading');
    const saveBtn = document.getElementById('save-media-btn');
    const titleInput = document.getElementById('media-input-title');
    if (!panel) return;

    lastFocusedElement = triggerEl || document.activeElement;
    setAdminPanelVisibility(true);
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });

    if (item) {
      heading.textContent = `Edit Press Item: ${item.title}`;
      saveBtn.textContent = 'Save Changes';
      document.getElementById('media-edit-id').value = item.id || '';
      titleInput.value = item.title || '';
      document.getElementById('media-input-date').value = item.date || '';
      document.getElementById('media-input-category').value = item.category || 'Article';
      document.getElementById('media-input-source').value = item.source || '';
      document.getElementById('media-input-url').value = item.url || '';
      document.getElementById('media-input-thumbnail').value = item.thumbnail || '';
      document.getElementById('media-input-author').value = item.author || '';
      document.getElementById('media-input-featured').checked = Boolean(item.featured);
      document.getElementById('media-input-summary').value = item.summary || '';
      updateThumbnailPreview(item.thumbnail || '');
    } else {
      heading.textContent = 'Add Press Coverage or Media Item';
      saveBtn.textContent = 'Publish Media Item';
      document.getElementById('media-item-form').reset();
      document.getElementById('media-edit-id').value = '';
      updateThumbnailPreview('');
    }

    titleInput?.focus();
  }

  async function handleSaveItem(e) {
    e.preventDefault();
    const saveBtn = document.getElementById('save-media-btn');
    const id = document.getElementById('media-edit-id').value;
    const isEdit = Boolean(id);
    const originalLabel = isEdit ? 'Save Changes' : 'Publish Media Item';

    const rawUrl = document.getElementById('media-input-url').value.trim();
    const rawThumb = document.getElementById('media-input-thumbnail').value.trim();

    if (rawUrl && sanitizeUrl(rawUrl, '') === '') {
      showToast('Please enter a valid http:// or https:// link URL.', 'error');
      return;
    }
    if (rawThumb && sanitizeUrl(rawThumb, '') === '') {
      showToast('Please enter a valid http:// or https:// thumbnail URL.', 'error');
      return;
    }

    const payload = {
      id: id || undefined,
      title: document.getElementById('media-input-title').value.trim(),
      date: document.getElementById('media-input-date').value,
      category: document.getElementById('media-input-category').value,
      source: document.getElementById('media-input-source').value.trim(),
      url: rawUrl,
      thumbnail: rawThumb,
      author: document.getElementById('media-input-author').value.trim(),
      featured: document.getElementById('media-input-featured').checked,
      summary: document.getElementById('media-input-summary').value.trim()
    };

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
    }

    try {
      const res = await fetch(`${pythonURI}/api/media-hub`, {
        ...fetchOptions,
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Server returned ${res.status}`);
      }

      const resData = await res.json();
      if (Array.isArray(resData.articles)) {
        mediaItems = resData.articles;
        renderMediaGrid();
      } else {
        await fetchMedia();
      }

      closeEditPanel();
      showToast(`Media item ${isEdit ? 'updated' : 'published'} successfully!`, 'success');
    } catch (err) {
      showToast(`Error saving media item: ${err.message}`, 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = originalLabel;
      }
    }
  }

  async function handleDeleteItem(itemId, btnEl) {
    try {
      const res = await fetch(`${pythonURI}/api/media-hub?id=${encodeURIComponent(itemId)}`, {
        ...fetchOptions,
        method: 'DELETE'
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Server returned ${res.status}`);
      }

      const resData = await res.json().catch(() => ({}));
      if (Array.isArray(resData.articles)) {
        mediaItems = resData.articles;
      } else {
        mediaItems = mediaItems.filter((m) => m.id !== itemId);
      }

      renderMediaGrid();
      showToast('Media item removed.', 'success');
    } catch (err) {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.dataset.confirming = 'false';
        btnEl.classList.remove('is-confirming');
        btnEl.textContent = 'Delete';
      }
      showToast(`Error deleting item: ${err.message}`, 'error');
    }
  }

  (async () => {
    await checkPermissions();
    await fetchMedia();

    document.getElementById('scraper-enabled-toggle')?.addEventListener('change', async (e) => {
      const enabled = e.target.checked;
      try {
        const res = await fetch(`${pythonURI}/api/media-hub/scraper`, {
          ...fetchOptions,
          method: 'POST',
          body: JSON.stringify({ enabled })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || `Server returned ${res.status}`);
        showToast(`Auto-scraper turned ${enabled ? 'ON' : 'OFF'}.`, 'success');
      } catch (err) {
        e.target.checked = !enabled;
        showToast(`Could not update scraper setting: ${err.message}`, 'error');
      }
    });

    document.getElementById('run-scraper-now-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Scanning...';
      try {
        const res = await fetch(`${pythonURI}/api/media-hub/scraper`, {
          ...fetchOptions,
          method: 'POST',
          body: JSON.stringify({ run_now: true })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || `Server returned ${res.status}`);

        pendingItems = Array.isArray(data.pending) ? data.pending : pendingItems;
        renderSuggestions();
        showToast(data.message || `Scan complete. ${data.suggested || 0} new suggestion(s).`, 'success');
      } catch (err) {
        showToast(`Scan failed: ${err.message}`, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Scan NCSNCF Media';
      }
    });

    document.getElementById('dismiss-all-suggestions-btn')?.addEventListener('click', (e) => {
      handleDismissAllSuggestions(e.currentTarget);
    });

    const toggleCustomBtn = document.getElementById('toggle-custom-sources-btn');
    toggleCustomBtn?.addEventListener('click', () => {
      const panel = document.getElementById('media-custom-sources-panel');
      if (!panel) return;
      const isOpen = panel.style.display === 'block';
      panel.style.display = isOpen ? 'none' : 'block';
      toggleCustomBtn.setAttribute('aria-expanded', String(!isOpen));
      if (!isOpen) {
        document.getElementById('scrape-single-url-input')?.focus();
      }
    });

    document.getElementById('scrape-single-url-form')?.addEventListener('submit', handleQuickScrapeUrl);
    document.getElementById('add-custom-source-form')?.addEventListener('submit', handleAddCustomSource);

    const filterBtns = document.querySelectorAll('.ncs-media__filter-btn');
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterBtns.forEach((b) => {
          b.classList.remove('is-active');
          b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('is-active');
        btn.setAttribute('aria-pressed', 'true');
        currentCategory = btn.getAttribute('data-cat') || 'all';
        renderMediaGrid();
      });
    });

    document.getElementById('media-sort-select')?.addEventListener('change', (e) => {
      currentSort = e.target.value;
      renderMediaGrid();
    });

    document.getElementById('media-search-input')?.addEventListener('input', (e) => {
      const raw = e.target.value.trim();
      currentSearch = raw;
      mediaVectorIds = null;
      mediaVectorQuery = '';
      renderMediaGrid();

      clearTimeout(mediaVectorTimer);
      if (raw.length < 2) return;
      const lower = raw.toLowerCase();
      mediaVectorTimer = setTimeout(async () => {
        try {
          const res = await fetch(
            `${pythonURI}/api/search/vector?scope=media&q=${encodeURIComponent(raw)}`,
            { method: 'GET', headers: { Accept: 'application/json' } }
          );
          if (!res.ok) return;
          const data = await res.json();
          if (currentSearch.toLowerCase() !== lower) return;
          const hits = Array.isArray(data.results) ? data.results : [];
          if (hits.length === 0) return;

          const idRank = new Map();
          hits.forEach((h, idx) => {
            const id = h.payload?.id;
            if (id !== undefined && id !== null && !idRank.has(String(id))) {
              idRank.set(String(id), idx);
            }
          });
          if (idRank.size > 0) {
            mediaVectorIds = idRank;
            mediaVectorQuery = lower;
            renderMediaGrid();
          }
        } catch (_) {}
      }, 220);
    });

    const toggleAddBtn = document.getElementById('toggle-add-media-btn');
    if (toggleAddBtn) {
      toggleAddBtn.addEventListener('click', () => {
        const panel = document.getElementById('media-admin-panel');
        if (panel && panel.style.display === 'block') {
          closeEditPanel();
        } else {
          openEditPanel(null, toggleAddBtn);
        }
      });
    }

    document.getElementById('cancel-media-btn')?.addEventListener('click', closeEditPanel);
    document.getElementById('media-input-thumbnail')?.addEventListener('input', (e) => {
      updateThumbnailPreview(e.target.value);
    });
    document.getElementById('media-upload-file-btn')?.addEventListener('click', () => {
      document.getElementById('media-upload-file-input')?.click();
    });
    document.getElementById('media-upload-file-input')?.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImageFileUpload(file);
    });
    document.getElementById('media-toggle-picker-btn')?.addEventListener('click', () => {
      const picker = document.getElementById('media-image-picker');
      const btn = document.getElementById('media-toggle-picker-btn');
      if (!picker || !btn) return;
      const willOpen = picker.hidden;
      picker.hidden = !willOpen;
      btn.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) loadMediaImagePicker();
    });
    document.getElementById('media-refresh-picker-btn')?.addEventListener('click', loadMediaImagePicker);
    document.getElementById('media-item-form')?.addEventListener('submit', handleSaveItem);

    const lightbox = document.getElementById('media-lightbox');
    document.getElementById('media-lightbox-close')?.addEventListener('click', closeMediaLightbox);
    if (lightbox) {
      lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) closeMediaLightbox();
      });
      lightbox.addEventListener('cancel', () => {
        const bodyEl = document.getElementById('media-lightbox-body');
        if (bodyEl) bodyEl.innerHTML = '';
      });
    }
  })();
}