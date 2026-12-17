import { pythonURI, fetchOptions } from '../api/config.js';
import { initInlineCMS } from './inline_cms.js';

let isAdminUser = false;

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
  document.getElementById('milestone-image').value = m.image_url && m.image_url !== 'null' ? m.image_url : '';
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
});
