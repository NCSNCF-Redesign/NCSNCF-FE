import { pythonURI, fetchOptions, baseurl } from '../api/config.js';
import { initInlineCMS } from './inline_cms.js';
import { createHomeBuilder } from './home-builder.js';

const FALLBACK_EVENTS = [
  {
    title: "Poway Padres Special Olympics Softball",
    category: "Athletics",
    date: "Seasonal — Contact Tony for schedule",
    location: "Poway & Rancho Bernardo Fields",
    image_url: "/images/gallery/poway-padres-gold-medal.jpg",
    capacity: 40
  },
  {
    title: "Unified Social Club Nights (Adults 18+)",
    category: "Social",
    date: "Twice Monthly — See unifiedsocialclub.com",
    location: "Mickey Cafagna Community Center, Poway",
    image_url: "/images/gallery/5df5d6_6605eac1fa1845d7b33e3f15d00cdec3~mv2.jpg",
    capacity: 100
  },
  {
    title: "Poway PASS Monthly Parent Meetings",
    category: "Education",
    date: "Monthly — Email PowayPASS@gmail.com",
    location: "Poway / Hybrid",
    image_url: "/images/NCSNCF.jpg",
    capacity: 60
  },
  {
    title: "Annual Poway Heroes Softball Game",
    category: "Athletics",
    date: "Annual Fall Tradition — Date TBA",
    location: "Poway, CA",
    image_url: "/images/gallery/5df5d6_1200fb9059344939abe7a788312e6120~mv2.jpg",
    capacity: 200
  }
];

let eventsPromise = null;
let milestonesPromise = null;

function fetchEventsData() {
  if (!eventsPromise) {
    eventsPromise = fetch(`${pythonURI}/api/events`, fetchOptions)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP Error status: ${res.status}`);
        return res.json();
      })
      .then((events) => (Array.isArray(events) && events.length > 0 ? events : FALLBACK_EVENTS))
      .catch((err) => {
        console.warn("Using fallback events:", err);
        return FALLBACK_EVENTS;
      });
  }
  return eventsPromise;
}

function fetchMilestonesData() {
  if (!milestonesPromise) {
    milestonesPromise = fetch(`${pythonURI}/api/milestones`, fetchOptions)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP Error status: ${res.status}`);
        return res.json();
      })
      .then((list) => (Array.isArray(list) ? list : []))
      .catch((err) => {
        console.error('Error loading home milestones:', err);
        return null;
      });
  }
  return milestonesPromise;
}

function renderEventsInto(gridContainer, list) {
  if (!gridContainer) return;
  gridContainer.innerHTML = "";

  list.forEach((evt) => {
    const cell = document.createElement("div");
    cell.className = "ocs_grid-cell";
    cell.style.padding = "2rem";
    cell.style.borderRadius = "12px";
    cell.style.backgroundColor = "var(--panel, #5b4241)";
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
           class="ncs-home-event-img">
      <strong class="ncs-home-event-title">${evt.title || 'Community Gathering'}</strong>
      <div style="flex-grow: 1;">
        <p class="ncs-home-event-meta">
          <strong>Category:</strong> ${evt.category || 'Foundation'} | <strong>Date:</strong> ${evt.date || 'TBD'}
        </p>
        <p class="ncs-home-event-desc">
          ${evt.location ? 'Location: ' + evt.location : (evt.price ? 'Price: $' + evt.price : 'Open community event')}
        </p>
        ${evt.accessibility ? `<p class="ncs-home-event-desc"><strong>Accessibility:</strong> ${evt.accessibility}</p>` : ''}
        <div class="ncs-home-event-cta">
          <a class="ocs_btn ocs_btn--compact" href="${eventDetailUrl}">
            RSVP &amp; Event Details &rarr;
          </a>
        </div>
      </div>
    `;
    gridContainer.appendChild(cell);
  });
}

async function renderEventCardsInto(gridContainer, limit = 4) {
  if (!gridContainer) return;
  const events = await fetchEventsData();
  renderEventsInto(gridContainer, events.slice(0, Math.max(1, Number(limit) || 4)));
}

async function renderMilestonesInto(container, limit = 1) {
  if (!container) return;
  const milestones = await fetchMilestonesData();

  if (milestones === null) {
    container.innerHTML = `
      <div class="ocs_card ocs_card--status">
        Unable to load community milestones from server.
      </div>`;
    return;
  }

  if (milestones.length === 0) {
    container.innerHTML = `
      <div class="ocs_card ocs_card--status">
        No community milestones found yet.
      </div>`;
    return;
  }

  const subset = limit === 'all' ? milestones : milestones.slice(0, Math.max(1, Number(limit) || 1));
  container.innerHTML = '';

  subset.forEach((m, index) => {
    const isReverse = index % 2 === 1;
    const flexDir = isReverse ? 'row-reverse' : 'row';

    const mediaHTML = m.image_url
      ? `<div class="ncs-milestone-row__col">
           <img src="${m.image_url}" alt="${m.title}" class="ncs-milestone-row__img">
         </div>`
      : `<div class="ncs-milestone-row__col ncs-milestone-row__placeholder">
           <span>${m.title}</span>
         </div>`;

    const card = document.createElement('div');
    card.className = 'ocs_card';
    card.style.cssText = `padding: 3rem; border-radius: 12px; display: flex; flex-wrap: wrap; flex-direction: ${flexDir}; gap: 3rem; align-items: center; background-color: var(--panel, #5b4241); box-shadow: 0 6px 20px rgba(0,0,0,0.2);`;
    card.innerHTML = `
      <div class="ncs-milestone-row__col">
        <h3 class="ncs-milestone-row__title">
          ${m.title}<br>
          <span>(${m.year})</span>
        </h3>
        <p class="ocs_description ncs-milestone-row__desc">
          ${m.description}
        </p>
      </div>
      ${mediaHTML}
    `;
    container.appendChild(card);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  let cmsController = null;
  const builder = createHomeBuilder({
    renderEventCardsInto,
    renderMilestonesInto,
    getCmsController: () => cmsController
  });

  cmsController = initInlineCMS('home', {
    onLoad: (data) => builder.onLoad(data),
    onEditModeChange: (isEditing) => builder.onEditModeChange(isEditing),
    onSave: (payload) => builder.onSave(payload),
    onCancel: () => builder.onCancel()
  });

  renderEventCardsInto(document.getElementById("recent-events-grid"), 4);
  renderMilestonesInto(document.getElementById("home-milestones-container"), 1);
});
