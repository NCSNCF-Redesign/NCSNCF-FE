import { pythonURI, fetchOptions } from '../api/config.js';
import { initInlineCMS } from './inline_cms.js';

async function loadMilestones() {
  const container = document.getElementById('milestones-container');
  const adminList = document.getElementById('admin-milestones-list');
  if (!container) return;

  try {
    const res = await fetch(`${pythonURI}/api/milestones`, fetchOptions);
    if (!res.ok) throw new Error("Failed to load milestones");
    const milestones = await res.json();

    container.innerHTML = "";
    if (adminList) adminList.innerHTML = "";

    if (milestones.length === 0) {
      container.innerHTML = `<div class="ncs-about__status">No milestones found. Use the admin manager below to add some!</div>`;
      return;
    }

    milestones.forEach((m, index) => {
      const isReverse = index % 2 === 1;
      const flexDir = isReverse ? 'row-reverse' : 'row';

      const mediaHTML = m.image_url 
        ? `<div style="flex: 1 !important;">
             <img src="${m.image_url}" alt="${m.title}" class="ncs-milestone-row__img">
           </div>` 
        : `<div class="ncs-milestone-row__col ncs-milestone-row__placeholder">
             <span>${m.title}</span>
           </div>`;

      const block = document.createElement('div');
      block.style.cssText = `display: flex !important; flex-direction: ${flexDir} !important; align-items: center !important; gap: 4rem !important;`;
      block.innerHTML = `
        ${mediaHTML}
        <div style="flex: 1 !important;">
          <h3 class="ncs-milestone-row__title">${m.year} — ${m.title}</h3>
          <p class="ncs-milestone-row__desc">${m.description}</p>
        </div>
      `;
      container.appendChild(block);

      if (adminList) {
        const item = document.createElement('div');
        item.style.cssText = "display: flex; justify-content: space-between; align-items: center; background: var(--panel, #5b4241); padding: 1rem; border-radius: 8px;";
        item.innerHTML = `
          <div>
            <strong>${m.year}:</strong> <span>${m.title}</span>
          </div>
          <div style="display: flex; gap: 0.5rem;">
            <button type="button" onclick="editMilestone(${m.id}, '${encodeURIComponent(m.year)}', '${encodeURIComponent(m.title)}', '${encodeURIComponent(m.description)}', '${encodeURIComponent(m.image_url || '')}')" class="ncs-btn-mini">Edit</button>
            <button type="button" onclick="deleteMilestone(${m.id})" class="ncs-btn-mini ncs-btn-mini--danger">Delete</button>
          </div>
        `;
        adminList.appendChild(item);
      }
    });
  } catch (err) {
    console.error("Error loading milestones:", err);
    container.innerHTML = `<div class="ncs-about__status ncs-about__status--error">Error loading milestones from server.</div>`;
  }
}

window.toggleMilestoneManager = function() {
  const panel = document.getElementById('milestone-admin-panel');
  if (!panel) return;
  panel.style.display = (panel.style.display === 'none' || !panel.style.display) ? 'block' : 'none';
  if (panel.style.display === 'block') {
    panel.scrollIntoView({ behavior: 'smooth' });
  }
};

window.resetMilestoneForm = function() {
  document.getElementById('milestone-form').reset();
  document.getElementById('milestone-id').value = "";
  document.getElementById('form-title').textContent = "Add New Milestone";
  document.getElementById('milestone-status').textContent = "";
};

window.editMilestone = function(id, year, title, desc, img) {
  document.getElementById('milestone-id').value = id;
  document.getElementById('milestone-year').value = decodeURIComponent(year);
  document.getElementById('milestone-title').value = decodeURIComponent(title);
  document.getElementById('milestone-desc').value = decodeURIComponent(desc);
  document.getElementById('milestone-image').value = img !== 'null' && img !== '' ? decodeURIComponent(img) : '';
  document.getElementById('form-title').textContent = `Edit Milestone #${id}`;
  document.getElementById('milestone-form').scrollIntoView({ behavior: 'smooth' });
};

window.handleMilestoneSubmit = async function(event) {
  event.preventDefault();
  const id = document.getElementById('milestone-id').value;
  const statusEl = document.getElementById('milestone-status');
  statusEl.style.color = "#f4e6ce";
  statusEl.textContent = "Saving...";

  const payload = {
    year: document.getElementById('milestone-year').value,
    title: document.getElementById('milestone-title').value,
    description: document.getElementById('milestone-desc').value,
    image_url: document.getElementById('milestone-image').value
  };

  const url = id ? `${pythonURI}/api/milestones/${id}` : `${pythonURI}/api/milestones`;
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      ...fetchOptions,
      method: method,
      headers: {
        ...(fetchOptions?.headers || {}),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Failed to save milestone");

    statusEl.style.color = "#86efac";
    statusEl.textContent = "Saved successfully!";
    resetMilestoneForm();
    loadMilestones();
    setTimeout(() => { statusEl.textContent = ""; }, 3000);
  } catch (err) {
    console.error(err);
    statusEl.style.color = "#fca5a5";
    statusEl.textContent = "Error saving milestone.";
  }
};

window.deleteMilestone = async function(id) {
  if (!confirm("Are you sure you want to delete this milestone?")) return;
  try {
    const res = await fetch(`${pythonURI}/api/milestones/${id}`, {
      ...fetchOptions,
      method: 'DELETE'
    });
    if (!res.ok) throw new Error("Failed to delete");
    loadMilestones();
  } catch (err) {
    console.error(err);
    alert("Error deleting milestone.");
  }
};

document.addEventListener("DOMContentLoaded", () => {
  initInlineCMS('about');
  loadMilestones();
});