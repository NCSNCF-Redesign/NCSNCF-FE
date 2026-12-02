import { pythonURI, javaURI, fetchOptions, baseurl } from '../api/config.js';

const FALLBACK_EVENTS = [
  {
    title: "Poway Padres Softball Weekly Practice",
    category: "Athletics",
    date: "Every Saturday, 10:00 AM",
    location: "Poway Community Park",
    capacity: 35
  },
  {
    title: "Monte Vista Housing Project Community Briefing",
    category: "Housing",
    date: "October 18, 2026",
    location: "Poway City Hall / Virtual",
    capacity: 100
  },
  {
    title: "Annual 2-Night Family Caregiver Retreat",
    category: "Community",
    date: "November 14-16, 2026",
    location: "Julian, CA",
    capacity: 20
  },
  {
    title: "NCSNCF Holiday Community Social",
    category: "Social",
    date: "December 19, 2026",
    location: "Old Poway Park",
    capacity: 150
  }
];

let isEditing = false;
let originalSnapshot = {};

// 1. Check Admin access via Java backend and reveal floating inline toolbar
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
    // Fallback visibility matching your existing setup
    if (adminBar) adminBar.style.display = 'flex';
  } catch (e) {
    console.warn("Admin check skipped or endpoint unavailable, keeping inline bar visible.");
    if (adminBar) adminBar.style.display = 'flex';
  }
}

// 2. Load saved page content into all [data-cms-key] elements
async function loadHomeContent() {
  try {
    const response = await fetch(`${pythonURI}/api/page-content/home`, fetchOptions);
    if (response.ok) {
      const data = await response.json();
      document.querySelectorAll('[data-cms-key]').forEach((el) => {
        const key = el.getAttribute('data-cms-key');
        if (data[key] !== undefined && data[key] !== null) {
          el.innerHTML = data[key];
        }
      });
    }
  } catch (err) {
    console.log("Using default home content layout.");
  }
}

// 3. Toggle contentEditable across all [data-cms-key] elements
function setInlineEditMode(enable) {
  isEditing = enable;
  const toggleBtn = document.getElementById('inline-edit-toggle');
  const saveBtn = document.getElementById('inline-save-btn');
  const cancelBtn = document.getElementById('inline-cancel-btn');
  const statusEl = document.getElementById('inline-edit-status');

  document.querySelectorAll('[data-cms-key]').forEach((el) => {
    const key = el.getAttribute('data-cms-key');
    if (enable) {
      originalSnapshot[key] = el.innerHTML;
      el.setAttribute('contenteditable', 'true');
    } else {
      el.removeAttribute('contenteditable');
    }
  });

  if (toggleBtn) toggleBtn.style.display = enable ? 'none' : 'inline-block';
  if (saveBtn) saveBtn.style.display = enable ? 'inline-block' : 'none';
  if (cancelBtn) cancelBtn.style.display = enable ? 'inline-block' : 'none';
  if (statusEl) {
    statusEl.style.color = '#f4e6ce';
    statusEl.textContent = enable ? 'Click any highlighted text to edit' : '';
  }
}

// 4. Save all [data-cms-key] values in a single POST payload to your Python endpoint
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
    payload[key] = el.innerHTML.trim();
  });

  try {
    const res = await fetch(`${pythonURI}/api/page-content/home`, {
      ...fetchOptions,
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`Failed to save (${res.status})`);

    setInlineEditMode(false);
    if (statusEl) {
      statusEl.style.color = '#86efac';
      statusEl.textContent = 'Saved successfully!';
      setTimeout(() => { statusEl.textContent = ''; }, 3000);
    }
  } catch (err) {
    console.error(err);
    if (statusEl) {
      statusEl.style.color = '#fca5a5';
      statusEl.textContent = 'Error saving changes.';
    }
  } finally {
    if (saveBtn) saveBtn.disabled = false;
  }
}

// 5. Revert unsaved inline edits
function cancelInlineEdits() {
  document.querySelectorAll('[data-cms-key]').forEach((el) => {
    const key = el.getAttribute('data-cms-key');
    if (originalSnapshot[key] !== undefined) {
      el.innerHTML = originalSnapshot[key];
    }
  });
  setInlineEditMode(false);
}

async function loadRecentEvents() {
  const gridContainer = document.getElementById("recent-events-grid");
  if (!gridContainer) return;

  try {
    const response = await fetch(`${pythonURI}/api/events`, fetchOptions);
    if (!response.ok) throw new Error(`HTTP Error status: ${response.status}`);
    const events = await response.json();
    if (Array.isArray(events) && events.length > 0) {
      renderEvents(events.slice(0, 4));
    } else {
      renderEvents(FALLBACK_EVENTS);
    }
  } catch (error) {
    console.warn("Using fallback events:", error);
    renderEvents(FALLBACK_EVENTS);
  }
}

function renderEvents(list) {
  const gridContainer = document.getElementById("recent-events-grid");
  if (!gridContainer) return;
  gridContainer.innerHTML = "";

  list.forEach((evt, index) => {
    const cell = document.createElement("div");
    cell.className = "ocs_grid-cell";
    cell.style.padding = "2rem";
    cell.style.borderRadius = "12px";
    cell.style.backgroundColor = index % 2 === 0 ? "#604140" : "#5b4241";
    cell.style.boxShadow = "0 6px 15px rgba(0,0,0,0.2)";
    cell.style.display = "flex";
    cell.style.flexDirection = "column";

    const fallbackImg = `https://placehold.co/600x300/fdf3e7/604140?text=${encodeURIComponent(evt.category || 'Event')}`;
    const thumbSrc = evt.image_url || fallbackImg;
    const thumbAlt = evt.image_alt || evt.title || "Event thumbnail";
    const eventId = evt.id || '';
    const eventTitle = encodeURIComponent(evt.title || '');
    const eventDetailUrl = `${baseurl || ''}/event/?id=${encodeURIComponent(eventId)}&title=${eventTitle}`;

    cell.innerHTML = `
      <img src="${thumbSrc}"
           alt="${thumbAlt}"
           onerror="this.onerror=null;this.src='${fallbackImg}';"
           style="width: 100%; height: 200px; object-fit: cover; border-radius: 8px; margin-bottom: 1.5rem; box-shadow: 0 4px 10px rgba(0,0,0,0.15);">
      <strong style="font-size: 1.4rem; color: #FFFFFF; display: block; margin-bottom: 0.75rem;">${evt.title || 'Community Gathering'}</strong>
      <div style="flex-grow: 1;">
        <p style="margin: 0 0 0.5rem; color: #f7eedf; font-size: 1.05rem;">
          <strong>Category:</strong> ${evt.category || 'Foundation'} | <strong>Date:</strong> ${evt.date || 'TBD'}
        </p>
        <p style="margin: 0 0 1rem; color: #FFFFFF; font-size: 1rem;">
          ${evt.location ? 'Location: ' + evt.location : (evt.price ? 'Price: $' + evt.price : 'Open community event')}
        </p>
        <div style="margin-top: 1rem;">
          <a class="ocs_btn" href="${eventDetailUrl}" style="display: inline-block; background-color: #f4e6ce; color: #3d2827; padding: 0.55rem 1.25rem; border-radius: 6px; font-weight: bold; text-decoration: none; font-size: 0.95rem;">
            RSVP &amp; Event Details &rarr;
          </a>
        </div>
      </div>
    `;
    gridContainer.appendChild(cell);
  });
}

async function loadHomeMilestones() {
  const container = document.getElementById('home-milestones-container');
  if (!container) return;

  try {
    const res = await fetch(`${pythonURI}/api/milestones`, fetchOptions);
    if (!res.ok) throw new Error(`HTTP Error status: ${res.status}`);
    const milestones = await res.json();

    if (!Array.isArray(milestones) || milestones.length === 0) {
      container.innerHTML = `
        <div class="ocs_card" style="padding: 2.5rem; border-radius: 12px; background-color: #5b4241; color: #f7eedf; text-align: center;">
          No community milestones found yet.
        </div>`;
      return;
    }

    container.innerHTML = '';

    milestones.forEach((m, index) => {
      const isReverse = index % 2 === 1;
      const flexDir = isReverse ? 'row-reverse' : 'row';

      const mediaHTML = m.image_url
        ? `<div style="flex: 1 1 400px; text-align: right;">
             <img src="${m.image_url}" alt="${m.title}" style="width: 100%; height: auto; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.2); object-fit: cover;">
           </div>`
        : `<div style="flex: 1 1 400px; background-color: #604140; border: 2px dashed #7c6161; border-radius: 12px; padding: 3rem 2rem; text-align: center; min-height: 220px; display: flex; align-items: center; justify-content: center;">
             <span style="color: #f7eedf; font-size: 1.5rem; font-weight: bold;">${m.title}</span>
           </div>`;

      const card = document.createElement('div');
      card.className = 'ocs_card';
      card.style.cssText = `padding: 3rem; border-radius: 12px; display: flex; flex-wrap: wrap; flex-direction: ${flexDir}; gap: 3rem; align-items: center; background-color: #5b4241; box-shadow: 0 6px 20px rgba(0,0,0,0.2);`;
      card.innerHTML = `
        <div style="flex: 1 1 400px;">
          <h3 style="color: #FFFFFF; margin-top: 0; font-size: 2rem; margin-bottom: 1rem;">
            ${m.title}<br>
            <span style="font-size: 1.35rem; font-weight: normal; color: #f7eedf;">(${m.year})</span>
          </h3>
          <p class="ocs_description" style="color: #FFFFFF; line-height: 1.8; font-size: 1.25rem; margin-bottom: 0;">
            ${m.description}
          </p>
        </div>
        ${mediaHTML}
      `;
      container.appendChild(card);
    });
  } catch (err) {
    console.error('Error loading home milestones:', err);
    container.innerHTML = `
      <div class="ocs_card" style="padding: 2.5rem; border-radius: 12px; background-color: #5b4241; color: #fca5a5; text-align: center;">
        Unable to load community milestones from server.
      </div>`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  checkAdminAccess();
  loadHomeContent();
  loadRecentEvents();
  loadHomeMilestones();

  document.getElementById('inline-edit-toggle')?.addEventListener('click', () => setInlineEditMode(true));
  document.getElementById('inline-save-btn')?.addEventListener('click', saveAllInlineEdits);
  document.getElementById('inline-cancel-btn')?.addEventListener('click', cancelInlineEdits);

  // Strip external rich-text formatting on paste so white typography stays intact
  document.addEventListener('paste', (e) => {
    if (isEditing && e.target.closest('[data-cms-key]')) {
      e.preventDefault();
      const plainText = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, plainText);
    }
  });
});