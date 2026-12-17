import { pythonURI, fetchOptions, baseurl } from '../api/config.js';
import { initInlineCMS } from './inline_cms.js';

let isAdminUser = false;

const BUILTIN_MILESTONE_IMAGES = [
  { label: 'Poway Padres Gold Medal', url: `${baseurl || ''}/images/gallery/poway-padres-gold-medal.jpg` },
  { label: 'Poway Firefighters Visit', url: `${baseurl || ''}/images/gallery/5df5d6_1200fb9059344939abe7a788312e6120~mv2.jpg` },
  { label: 'Bowling Party', url: `${baseurl || ''}/images/gallery/bowling-party-1.jpg` },
  { label: 'Community Social', url: `${baseurl || ''}/images/gallery/5df5d6_6605eac1fa1845d7b33e3f15d00cdec3~mv2.jpg` },
  { label: 'Community Fundraising', url: `${baseurl || ''}/images/gallery/community-fundrasing-event.jpg` },
  { label: 'Group Photo', url: `${baseurl || ''}/images/gallery/group-photo.jpg` },
  { label: 'Pizza Party', url: `${baseurl || ''}/images/gallery/pizza-party.jpg` },
  { label: 'Celebrating 20 Years', url: `${baseurl || ''}/images/gallery/celebrating-20-years.jpg` },
  { label: 'NCSNCF Courtyard', url: `${baseurl || ''}/images/NCSNCF.jpg` },
  { label: 'Poway Padres Team', url: `${baseurl || ''}/images/NCSNCF%20header.jpg` },
  { label: 'Tony Rubino & Friend', url: `${baseurl || ''}/images/tony-rubio-friend.png` }
];

function updateMilestoneThumbPreview(url) {
  const wrap = document.getElementById('milestone-thumb-preview');
  const img = document.getElementById('milestone-thumb-preview-img');
  const status = document.getElementById('milestone-thumb-preview-status');
  if (!wrap || !img || !status) return;
  const clean = String(url || '').trim();
  if (!clean) {
    wrap.hidden = true;
    img.removeAttribute('src');
    status.textContent = '';
    return;
  }
  wrap.hidden = false;
  status.textContent = 'Loading preview...';
  img.onload = () => { status.textContent = 'Image selected.'; };
  img.onerror = () => { status.textContent = 'Could not load preview from this path/URL.'; };
  img.src = clean;
}

function selectMilestoneImage(url) {
  const input = document.getElementById('milestone-image');
  if (input) input.value = url;
  updateMilestoneThumbPreview(url);
  document.querySelectorAll('.ncs-about__picker-item').forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.imgUrl === url);
  });
}

async function loadMilestoneImagePicker() {
  const grid = document.getElementById('milestone-image-picker-grid');
  if (!grid) return;
  grid.innerHTML = '<p class="ncs-about__picker-empty">Loading images...</p>';

  const collected = [];
  const seen = new Set();
  const pushImg = (label, rawUrl) => {
    const clean = String(rawUrl || '').trim();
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
        pushImg(m.caption || m.title || m.filename || 'Uploaded image', resolved);
      });
    }
  } catch (_) {}

  BUILTIN_MILESTONE_IMAGES.forEach((entry) => pushImg(entry.label, entry.url));

  const currentVal = (document.getElementById('milestone-image')?.value || '').trim();
  grid.innerHTML = '';
  collected.forEach((entry) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ncs-about__picker-item${currentVal === entry.url ? ' is-selected' : ''}`;
    btn.dataset.imgUrl = entry.url;
    btn.setAttribute('role', 'listitem');
    btn.innerHTML = `
      <img src="${escapeHtml(entry.url)}" alt="${escapeHtml(entry.label)}" loading="lazy">
      <span>${escapeHtml(entry.label)}</span>
    `;
    btn.addEventListener('click', () => selectMilestoneImage(entry.url));
    grid.appendChild(btn);
  });
}

async function handleMilestoneImageUpload(file) {
  if (!file || !isAdminUser) return;
  const btn = document.getElementById('milestone-upload-btn');
  const statusEl = document.getElementById('milestone-status');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Uploading...';
  }
  const formData = new FormData();
  formData.append('file', file);
  const titleVal = (document.getElementById('milestone-title')?.value || '').trim();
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
    if (!res.ok) throw new Error(data.error || data.message || `Upload failed (${res.status})`);

    const rawUrl = data.url || data.image_url || '';
    const resolved = rawUrl.startsWith('http') ? rawUrl : `${pythonURI}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
    selectMilestoneImage(resolved);
    if (statusEl) {
      statusEl.style.color = '#86efac';
      statusEl.textContent = 'Image uploaded and selected!';
    }
    const picker = document.getElementById('milestone-image-picker');
    if (picker && !picker.hidden) loadMilestoneImagePicker();
  } catch (err) {
    if (statusEl) {
      statusEl.style.color = '#fca5a5';
      statusEl.textContent = `Upload failed: ${err.message}`;
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Upload Image';
    }
    const fileInput = document.getElementById('milestone-upload-file');
    if (fileInput) fileInput.value = '';
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function getAuthHeaders() {
  const token =
    localStorage.getItem('jwt') ||
    sessionStorage.getItem('jwt') ||
    localStorage.getItem('jwt_python_flask') ||
    localStorage.getItem('token');
  return {
    ...(fetchOptions?.headers || {}),
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

async function checkMilestoneAdminAccess() {
  const triggerWrap = document.getElementById('milestone-admin-trigger-wrap');
  const panel = document.getElementById('milestone-admin-panel');
  isAdminUser = false;

  if (triggerWrap) triggerWrap.hidden = true;
  if (panel) {
    panel.hidden = true;
    panel.style.display = 'none';
  }

  try {
    const res = await fetch(`${pythonURI}/api/id`, { ...fetchOptions, cache: 'no-store' });
    if (!res.ok) return false;
    const user = await res.json();
    const role = String(user?.role || '').toLowerCase();
    isAdminUser = Boolean(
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
    if (isAdminUser && triggerWrap) {
      triggerWrap.hidden = false;
    }
  } catch (_) {
    isAdminUser = false;
  }
  return isAdminUser;
}

async function loadMilestones() {
  const container = document.getElementById('milestones-container');
  const adminList = document.getElementById('admin-milestones-list');
  if (!container) return;

  try {
    const res = await fetch(`${pythonURI}/api/milestones`, fetchOptions);
    if (!res.ok) throw new Error('Failed to load milestones');
    const milestones = await res.json();

    container.innerHTML = '';
    if (adminList) adminList.innerHTML = '';

    if (!Array.isArray(milestones) || milestones.length === 0) {
      container.innerHTML = `<div class="ncs-about__status">${isAdminUser ? 'No milestones found. Use the admin manager below to add some!' : 'Community milestones will be added soon.'}</div>`;
      return;
    }

    milestones.forEach((m, index) => {
      const isReverse = index % 2 === 1;
      const flexDir = isReverse ? 'row-reverse' : 'row';

      const mediaHTML = m.image_url
        ? `<div style="flex: 1 !important;">
             <img src="${escapeHtml(m.image_url)}" alt="${escapeHtml(m.title)}" class="ncs-milestone-row__img">
           </div>`
        : `<div class="ncs-milestone-row__col ncs-milestone-row__placeholder">
             <span>${escapeHtml(m.title)}</span>
           </div>`;

      const block = document.createElement('div');
      block.style.cssText = `display: flex !important; flex-direction: ${flexDir} !important; align-items: center !important; gap: 4rem !important;`;
      block.innerHTML = `
        ${mediaHTML}
        <div style="flex: 1 !important;">
          <h3 class="ncs-milestone-row__title">${escapeHtml(m.year)} — ${escapeHtml(m.title)}</h3>
          <p class="ncs-milestone-row__desc">${escapeHtml(m.description)}</p>
        </div>
      `;
      container.appendChild(block);

      if (adminList && isAdminUser) {
        const item = document.createElement('div');
        item.className = 'ncs-about__admin-milestone-item';

        const infoDiv = document.createElement('div');
        const yearStrong = document.createElement('strong');
        yearStrong.textContent = `${m.year || ''}: `;
        const titleSpan = document.createElement('span');
        titleSpan.textContent = m.title || '';
        infoDiv.append(yearStrong, titleSpan);

        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'ncs-about__admin-milestone-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'ncs-btn-mini';
        editBtn.textContent = 'Edit';
        editBtn.addEventListener('click', () => editMilestoneItem(m));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'ncs-btn-mini ncs-btn-mini--danger';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', () => window.deleteMilestone(m.id));

        actionsDiv.append(editBtn, delBtn);
        item.append(infoDiv, actionsDiv);
        adminList.appendChild(item);
      }
    });
  } catch (err) {
    console.error('Error loading milestones:', err);
    container.innerHTML = `<div class="ncs-about__status ncs-about__status--error">Error loading milestones from server.</div>`;
  }
}

function editMilestoneItem(m) {
  if (!isAdminUser || !m) return;
  document.getElementById('milestone-id').value = m.id ?? '';
  document.getElementById('milestone-year').value = m.year ?? '';
  document.getElementById('milestone-title').value = m.title ?? '';
  document.getElementById('milestone-desc').value = m.description ?? '';
  const imgVal = m.image_url && m.image_url !== 'null' ? m.image_url : '';
  document.getElementById('milestone-image').value = imgVal;
  updateMilestoneThumbPreview(imgVal);
  document.getElementById('form-title').textContent = `Edit Milestone #${m.id}`;
  document.getElementById('milestone-status').textContent = '';
  document.getElementById('milestone-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  document.getElementById('milestone-title')?.focus();
}

window.toggleMilestoneManager = function () {
  if (!isAdminUser) return;
  const panel = document.getElementById('milestone-admin-panel');
  if (!panel) return;
  const isCurrentlyHidden = panel.hidden || panel.style.display === 'none' || !panel.style.display;
  panel.hidden = !isCurrentlyHidden;
  panel.style.display = isCurrentlyHidden ? 'block' : 'none';
  if (isCurrentlyHidden) {
    panel.scrollIntoView({ behavior: 'smooth' });
  }
};

window.resetMilestoneForm = function () {
  if (!isAdminUser) return;
  document.getElementById('milestone-form')?.reset();
  const idEl = document.getElementById('milestone-id');
  if (idEl) idEl.value = '';
  const formTitle = document.getElementById('form-title');
  if (formTitle) formTitle.textContent = 'Add New Milestone';
  const statusEl = document.getElementById('milestone-status');
  if (statusEl) statusEl.textContent = '';
  const picker = document.getElementById('milestone-image-picker');
  const toggleBtn = document.getElementById('milestone-picker-toggle');
  if (picker) picker.hidden = true;
  if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
  updateMilestoneThumbPreview('');
};

window.editMilestone = function (id, year, title, desc, img) {
  editMilestoneItem({
    id,
    year: typeof year === 'string' ? decodeURIComponent(year) : year,
    title: typeof title === 'string' ? decodeURIComponent(title) : title,
    description: typeof desc === 'string' ? decodeURIComponent(desc) : desc,
    image_url: img && img !== 'null' ? decodeURIComponent(img) : ''
  });
};

window.handleMilestoneSubmit = async function (event) {
  event.preventDefault();
  if (!isAdminUser) return;

  const id = document.getElementById('milestone-id').value;
  const statusEl = document.getElementById('milestone-status');
  statusEl.style.color = '#f4e6ce';
  statusEl.textContent = 'Saving...';

  const payload = {
    year: document.getElementById('milestone-year').value.trim(),
    title: document.getElementById('milestone-title').value.trim(),
    description: document.getElementById('milestone-desc').value.trim(),
    image_url: document.getElementById('milestone-image').value.trim()
  };

  const url = id ? `${pythonURI}/api/milestones/${encodeURIComponent(id)}` : `${pythonURI}/api/milestones`;
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      ...fetchOptions,
      method,
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || `Failed to save milestone (${res.status})`);
    }

    statusEl.style.color = '#86efac';
    statusEl.textContent = 'Saved successfully!';
    window.resetMilestoneForm();
    await loadMilestones();
    setTimeout(() => { statusEl.textContent = ''; }, 3000);
  } catch (err) {
    console.error(err);
    statusEl.style.color = '#fca5a5';
    statusEl.textContent = err.message || 'Error saving milestone.';
  }
};

window.deleteMilestone = async function (id) {
  if (!isAdminUser) return;
  if (!confirm('Are you sure you want to delete this milestone?')) return;
  try {
    const res = await fetch(`${pythonURI}/api/milestones/${encodeURIComponent(id)}`, {
      ...fetchOptions,
      method: 'DELETE',
      headers: getAuthHeaders(),
      credentials: 'include'
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || `Failed to delete (${res.status})`);
    }
    await loadMilestones();
  } catch (err) {
    console.error(err);
    alert(err.message || 'Error deleting milestone.');
  }
};

document.addEventListener('DOMContentLoaded', async () => {
  initInlineCMS('about');
  await checkMilestoneAdminAccess();
  await loadMilestones();

  document.getElementById('milestone-image')?.addEventListener('input', (e) => {
    updateMilestoneThumbPreview(e.target.value);
  });
  document.getElementById('milestone-upload-btn')?.addEventListener('click', () => {
    document.getElementById('milestone-upload-file')?.click();
  });
  document.getElementById('milestone-upload-file')?.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) handleMilestoneImageUpload(file);
  });
  document.getElementById('milestone-picker-toggle')?.addEventListener('click', () => {
    const picker = document.getElementById('milestone-image-picker');
    const btn = document.getElementById('milestone-picker-toggle');
    if (!picker || !btn) return;
    const willOpen = picker.hidden;
    picker.hidden = !willOpen;
    btn.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) loadMilestoneImagePicker();
  });
  document.getElementById('milestone-picker-refresh')?.addEventListener('click', loadMilestoneImagePicker);
});
