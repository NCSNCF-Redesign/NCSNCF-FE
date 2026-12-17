---
---
import { pythonURI, fetchOptions } from '{{site.baseurl}}/assets/js/api/config.js';

const SCHEMA_CACHE_KEY = 'ncsncf_survey_schema_v1';

const QUESTION_TYPES = [
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'checkbox', label: 'Checkboxes' },
  { value: 'multiple_choice', label: 'Multiple choice' },
  { value: 'short_answer', label: 'Short answer' }
];

const DEFAULT_SURVEY_SCHEMA = {
  title: 'Community Interest & Event Planning Survey',
  version: 1,
  questions: [
    {
      question_key: 'community_connection',
      label: 'How are you connected to the special needs community?',
      question_type: 'dropdown',
      options: [
        'Individual (Member of the special needs community)',
        'Family member or caregiver',
        'Volunteer or coach',
        'Educator or community supporter'
      ],
      placeholder: 'Select an option...',
      hint: '',
      required: true
    },
    {
      question_key: 'interested_info',
      label: 'Which programs and activities are you most interested in?',
      question_type: 'checkbox',
      options: [
        'Poway Padres Softball & athletics',
        'Social gatherings, bowling & parties',
        'Independent living & housing',
        'Continuing education, life skills & job opportunities',
        'Caregiver retreats & family support',
        'Volunteer & fundraising events'
      ],
      placeholder: '',
      hint: 'Select all that apply.',
      required: true
    },
    {
      question_key: 'preferred_schedule',
      label: 'Which days and times are you most likely to attend events?',
      question_type: 'checkbox',
      options: [
        'Weekday mornings',
        'Weekday evenings',
        'Saturday daytime',
        'Sunday daytime'
      ],
      placeholder: '',
      hint: 'Select all that apply.',
      required: false
    },
    {
      question_key: 'difficulties',
      label: 'What makes it harder to attend or participate in events?',
      question_type: 'checkbox',
      options: [
        'Not knowing what events are happening',
        'Scheduling conflicts',
        'Transportation or location',
        'Program cost',
        'Unclear accessibility details',
        'No barriers'
      ],
      placeholder: '',
      hint: 'Select all that apply.',
      required: false
    },
    {
      question_key: 'involvement_drivers',
      label: 'How would you like to stay connected or get involved?',
      question_type: 'checkbox',
      options: [
        'Attending community events',
        'Volunteering at programs',
        'Connecting with other families',
        'Receiving event & housing updates'
      ],
      placeholder: '',
      hint: 'Select all that apply.',
      required: false
    },
    {
      question_key: 'improvements_feedback',
      label: 'What new event, activity, or resource would you love to see us offer next? (Optional)',
      question_type: 'short_answer',
      options: [],
      placeholder: 'e.g., Bowling nights, cooking workshops, summer picnics, caregiver coffee mornings...',
      hint: '',
      required: false
    }
  ]
};

let currentSchema = cloneSchema(DEFAULT_SURVEY_SCHEMA);
let draftSchema = null;
let isEditMode = false;
let dragFromIndex = null;

function cloneSchema(schema) {
  return {
    title: String(schema?.title || DEFAULT_SURVEY_SCHEMA.title),
    version: Number(schema?.version || 1),
    questions: Array.isArray(schema?.questions)
      ? schema.questions.map((q, idx) => ({
          question_key: String(q.question_key || `q_${idx + 1}`),
          label: String(q.label || '').trim(),
          question_type: ['dropdown', 'checkbox', 'multiple_choice', 'short_answer'].includes(q.question_type)
            ? q.question_type
            : 'short_answer',
          options: Array.isArray(q.options) ? q.options.map((o) => String(o)) : [],
          placeholder: String(q.placeholder || ''),
          hint: String(q.hint || ''),
          required: Boolean(q.required)
        }))
      : []
  };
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

function getAuthToken() {
  return (
    localStorage.getItem('jwt') ||
    sessionStorage.getItem('jwt') ||
    localStorage.getItem('jwt_python_flask') ||
    localStorage.getItem('token')
  );
}

function buildAuthHeaders() {
  const token = getAuthToken();
  return {
    ...(fetchOptions?.headers || {}),
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

function setSurveyStatus(msg, tone = 'info') {
  const statusEl = document.getElementById('ncsncfStatus');
  if (!statusEl) return;
  statusEl.textContent = msg;
  statusEl.className = `ncs-survey__status ncs-survey__status--${tone}`;
  statusEl.classList.remove('ocs__hidden');
}

function clearSurveyStatus() {
  const statusEl = document.getElementById('ncsncfStatus');
  if (statusEl) statusEl.classList.add('ocs__hidden');
}

function renderViewMode() {
  const titleEl = document.getElementById('ncsncfSurveyTitle');
  const titleEditWrap = document.getElementById('ncsSurveyTitleEditWrap');
  const container = document.getElementById('ncsSurveyQuestions');
  const addWrap = document.getElementById('ncsSurveyAddWrap');
  const submitRow = document.getElementById('ncsSurveySubmitRow');
  const confirmBox = document.getElementById('surveyConfirmBox');

  if (titleEl) {
    titleEl.textContent = currentSchema.title;
    titleEl.classList.remove('ocs__hidden');
  }
  titleEditWrap?.classList.add('ocs__hidden');
  addWrap?.classList.add('ocs__hidden');
  submitRow?.classList.remove('ocs__hidden');
  confirmBox?.classList.add('ocs__hidden');

  if (!container) return;
  container.innerHTML = '';

  currentSchema.questions.forEach((q, idx) => {
    const qNum = idx + 1;
    const fieldId = `ncsSurveyField_${q.question_key}`;
    const reqMark = q.required ? ' <span class="ncs-survey__req" aria-hidden="true">*</span>' : '';
    const displayLabel = `${qNum}. ${escapeHtml(q.label)}${reqMark}`;

    if (q.question_type === 'dropdown') {
      const div = document.createElement('div');
      div.className = 'ocs__field ncs-survey__question';
      div.dataset.questionKey = q.question_key;

      const optionsHtml = (q.options || [])
        .map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`)
        .join('');

      div.innerHTML = `
        <label for="${escapeHtml(fieldId)}" class="ocs__label ncs-survey__label">${displayLabel}</label>
        ${q.hint ? `<small>${escapeHtml(q.hint)}</small>` : ''}
        <div class="ncs-survey__select-wrap">
          <select id="${escapeHtml(fieldId)}" name="${escapeHtml(q.question_key)}" class="ocs__input ncs-survey__select" ${q.required ? 'required' : ''}>
            <option value="" disabled selected>${escapeHtml(q.placeholder || 'Select an option...')}</option>
            ${optionsHtml}
          </select>
        </div>
      `;
      container.appendChild(div);
      return;
    }

    if (q.question_type === 'checkbox' || q.question_type === 'multiple_choice') {
      const isRadio = q.question_type === 'multiple_choice';
      const inputType = isRadio ? 'radio' : 'checkbox';
      const inputClass = isRadio ? 'ncs-survey__radio' : 'ncs-survey__checkbox';
      const defaultHint = isRadio ? 'Select one option.' : 'Select all that apply.';
      const hintText = q.hint || defaultHint;

      const fieldset = document.createElement('fieldset');
      fieldset.className = 'ocs__field ncs-survey__question';
      fieldset.dataset.questionKey = q.question_key;

      const cellsHtml = (q.options || [])
        .map(
          (opt) => `
          <div class="ocs__grid-cell ncs-survey__option-cell">
            <label class="ncs-survey__option">
              <input type="${inputType}" name="${escapeHtml(q.question_key)}" value="${escapeHtml(opt)}" class="${inputClass}">
              <span>${escapeHtml(opt)}</span>
            </label>
          </div>
        `
        )
        .join('');

      fieldset.innerHTML = `
        <legend class="ocs__label ncs-survey__label">${displayLabel}</legend>
        ${hintText ? `<small>${escapeHtml(hintText)}</small>` : ''}
        <div class="ocs__grid ocs__grid--standard cols-2 ncs-survey__options">
          ${cellsHtml}
        </div>
      `;
      container.appendChild(fieldset);
      return;
    }

    // Short answer
    const div = document.createElement('div');
    div.className = 'ocs__field ncs-survey__question';
    div.dataset.questionKey = q.question_key;
    div.innerHTML = `
      <label for="${escapeHtml(fieldId)}" class="ocs__label ncs-survey__label">${displayLabel}</label>
      ${q.hint ? `<small>${escapeHtml(q.hint)}</small>` : ''}
      <textarea
        id="${escapeHtml(fieldId)}"
        name="${escapeHtml(q.question_key)}"
        rows="4"
        placeholder="${escapeHtml(q.placeholder || 'Type your answer here...')}"
        class="ocs__input ncs-survey__textarea"
        ${q.required ? 'required' : ''}
      ></textarea>
    `;
    container.appendChild(div);
  });
}

function renderEditMode() {
  const titleEl = document.getElementById('ncsncfSurveyTitle');
  const titleEditWrap = document.getElementById('ncsSurveyTitleEditWrap');
  const titleInput = document.getElementById('ncsSurveyTitleInput');
  const container = document.getElementById('ncsSurveyQuestions');
  const addWrap = document.getElementById('ncsSurveyAddWrap');
  const submitRow = document.getElementById('ncsSurveySubmitRow');
  const confirmBox = document.getElementById('surveyConfirmBox');

  if (!draftSchema || !container) return;

  titleEl?.classList.add('ocs__hidden');
  titleEditWrap?.classList.remove('ocs__hidden');
  if (titleInput && titleInput.value !== draftSchema.title) {
    titleInput.value = draftSchema.title;
  }
  addWrap?.classList.remove('ocs__hidden');
  submitRow?.classList.add('ocs__hidden');
  confirmBox?.classList.add('ocs__hidden');
  clearSurveyStatus();

  container.innerHTML = '';

  draftSchema.questions.forEach((q, idx) => {
    const card = document.createElement('div');
    card.className = 'ncs-survey__edit-card';
    card.draggable = true;
    card.dataset.index = String(idx);

    const typeOptionsHtml = QUESTION_TYPES.map(
      (t) => `<option value="${t.value}"${q.question_type === t.value ? ' selected' : ''}>${t.label}</option>`
    ).join('');

    const isChoiceType = ['dropdown', 'checkbox', 'multiple_choice'].includes(q.question_type);
    const optionMarker = q.question_type === 'multiple_choice'
      ? '&#9675;'
      : q.question_type === 'checkbox'
        ? '&#9744;'
        : `${idx + 1}.`;

    const choiceEditorHtml = isChoiceType
      ? `
        <div class="ncs-survey__edit-options">
          <div class="ncs-survey__edit-subhead">Options (${q.question_type === 'dropdown' ? 'Dropdown items' : q.question_type === 'multiple_choice' ? 'Single-select choices' : 'Multi-select checkboxes'})</div>
          <div class="ncs-survey__edit-options-list">
            ${(q.options || [])
              .map(
                (opt, optIdx) => `
              <div class="ncs-survey__edit-opt-row" data-opt-index="${optIdx}">
                <span class="ncs-survey__edit-opt-marker" aria-hidden="true">${q.question_type === 'dropdown' ? `${optIdx + 1}.` : optionMarker}</span>
                <input type="text" class="ocs__input ncs-survey__edit-opt-input" value="${escapeHtml(opt)}" placeholder="Option text..." aria-label="Question ${idx + 1} option ${optIdx + 1}">
                <button type="button" class="ncs-survey__edit-mini-btn ncs-survey__opt-del" aria-label="Remove option ${optIdx + 1}" ${q.options.length <= 1 ? 'disabled' : ''}>&times;</button>
              </div>
            `
              )
              .join('')}
          </div>
          <button type="button" class="ncs-survey__edit-mini-btn ncs-survey__opt-add">+ Add Option</button>
        </div>
      `
      : `
        <div class="ncs-survey__edit-short">
          <label class="ncs-survey__edit-field-label">Placeholder text (optional)</label>
          <input type="text" class="ocs__input ncs-survey__edit-placeholder-input" value="${escapeHtml(q.placeholder || '')}" placeholder="e.g., Type your response here...">
        </div>
      `;

    card.innerHTML = `
      <div class="ncs-survey__edit-card-bar">
        <div class="ncs-survey__edit-card-left">
          <span class="ncs-survey__drag-handle" title="Drag to reorder question" aria-hidden="true">&#8942;&#8942;</span>
          <span class="ncs-survey__edit-badge">Question ${idx + 1}</span>
          <button type="button" class="ncs-survey__edit-mini-btn ncs-survey__move-up" aria-label="Move question ${idx + 1} up" ${idx === 0 ? 'disabled' : ''}>&#9650; Up</button>
          <button type="button" class="ncs-survey__edit-mini-btn ncs-survey__move-down" aria-label="Move question ${idx + 1} down" ${idx === draftSchema.questions.length - 1 ? 'disabled' : ''}>&#9660; Down</button>
        </div>
        <div class="ncs-survey__edit-card-right">
          <label class="ncs-survey__edit-type-wrap">
            <span>Type:</span>
            <select class="ocs__input ncs-survey__edit-type-select" aria-label="Question ${idx + 1} type">
              ${typeOptionsHtml}
            </select>
          </label>
          <label class="ncs-survey__edit-req-toggle">
            <input type="checkbox" class="ncs-survey__edit-req-checkbox" ${q.required ? 'checked' : ''}>
            <span>Required</span>
          </label>
          <button type="button" class="ncs-survey__edit-mini-btn ncs-survey__edit-mini-btn--danger ncs-survey__del-q" aria-label="Remove question ${idx + 1}" ${draftSchema.questions.length <= 1 ? 'disabled' : ''}>Remove</button>
        </div>
      </div>

      <div class="ncs-survey__edit-body">
        <div class="ncs-survey__edit-field">
          <label class="ncs-survey__edit-field-label">Question Text</label>
          <input type="text" class="ocs__input ncs-survey__edit-label-input" value="${escapeHtml(q.label)}" placeholder="Enter question prompt...">
        </div>
        <div class="ncs-survey__edit-field">
          <label class="ncs-survey__edit-field-label">Helper Hint (optional)</label>
          <input type="text" class="ocs__input ncs-survey__edit-hint-input" value="${escapeHtml(q.hint || '')}" placeholder="e.g., Select all that apply.">
        </div>
        ${choiceEditorHtml}
      </div>
    `;

    // Prevent inputs/selects from triggering card drag when clicking or selecting text
    card.querySelectorAll('input, select, textarea').forEach((control) => {
      control.addEventListener('mousedown', () => { card.draggable = false; });
      control.addEventListener('blur', () => { card.draggable = true; });
    });

    card.querySelector('.ncs-survey__edit-label-input')?.addEventListener('input', (e) => {
      draftSchema.questions[idx].label = e.target.value;
    });

    card.querySelector('.ncs-survey__edit-hint-input')?.addEventListener('input', (e) => {
      draftSchema.questions[idx].hint = e.target.value;
    });

    card.querySelector('.ncs-survey__edit-placeholder-input')?.addEventListener('input', (e) => {
      draftSchema.questions[idx].placeholder = e.target.value;
    });

    card.querySelector('.ncs-survey__edit-req-checkbox')?.addEventListener('change', (e) => {
      draftSchema.questions[idx].required = e.target.checked;
    });

    card.querySelector('.ncs-survey__edit-type-select')?.addEventListener('change', (e) => {
      const nextType = e.target.value;
      draftSchema.questions[idx].question_type = nextType;
      if (['dropdown', 'checkbox', 'multiple_choice'].includes(nextType)) {
        if (!Array.isArray(draftSchema.questions[idx].options) || draftSchema.questions[idx].options.length === 0) {
          draftSchema.questions[idx].options = ['Option 1', 'Option 2'];
        }
      }
      renderEditMode();
    });

    card.querySelector('.ncs-survey__move-up')?.addEventListener('click', () => {
      if (idx === 0) return;
      const [moved] = draftSchema.questions.splice(idx, 1);
      draftSchema.questions.splice(idx - 1, 0, moved);
      renderEditMode();
    });

    card.querySelector('.ncs-survey__move-down')?.addEventListener('click', () => {
      if (idx >= draftSchema.questions.length - 1) return;
      const [moved] = draftSchema.questions.splice(idx, 1);
      draftSchema.questions.splice(idx + 1, 0, moved);
      renderEditMode();
    });

    card.querySelector('.ncs-survey__del-q')?.addEventListener('click', () => {
      if (draftSchema.questions.length <= 1) return;
      draftSchema.questions.splice(idx, 1);
      renderEditMode();
    });

    card.querySelectorAll('.ncs-survey__edit-opt-row').forEach((optRow) => {
      const optIdx = Number(optRow.dataset.optIndex);
      optRow.querySelector('.ncs-survey__edit-opt-input')?.addEventListener('input', (e) => {
        draftSchema.questions[idx].options[optIdx] = e.target.value;
      });
      optRow.querySelector('.ncs-survey__opt-del')?.addEventListener('click', () => {
        if (draftSchema.questions[idx].options.length <= 1) return;
        draftSchema.questions[idx].options.splice(optIdx, 1);
        renderEditMode();
      });
    });

    card.querySelector('.ncs-survey__opt-add')?.addEventListener('click', () => {
      draftSchema.questions[idx].options.push(`Option ${draftSchema.questions[idx].options.length + 1}`);
      renderEditMode();
      const updatedCard = container.querySelector(`.ncs-survey__edit-card[data-index="${idx}"]`);
      const optInputs = updatedCard?.querySelectorAll('.ncs-survey__edit-opt-input');
      optInputs?.[optInputs.length - 1]?.focus();
    });

    // Drag & drop reordering for questions
    card.addEventListener('dragstart', (e) => {
      dragFromIndex = idx;
      card.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(idx));
      }
    });

    card.addEventListener('dragend', () => {
      dragFromIndex = null;
      card.classList.remove('is-dragging');
      container.querySelectorAll('.ncs-survey__edit-card.is-drop-target').forEach((el) => {
        el.classList.remove('is-drop-target');
      });
    });

    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (dragFromIndex === null || dragFromIndex === idx) return;
      card.classList.add('is-drop-target');
    });

    card.addEventListener('dragleave', () => {
      card.classList.remove('is-drop-target');
    });

    card.addEventListener('drop', (e) => {
      e.preventDefault();
      card.classList.remove('is-drop-target');
      if (dragFromIndex === null || dragFromIndex === idx) return;
      const [moved] = draftSchema.questions.splice(dragFromIndex, 1);
      draftSchema.questions.splice(idx, 0, moved);
      dragFromIndex = null;
      renderEditMode();
    });

    container.appendChild(card);
  });
}

function setAdminBarEditState(editing) {
  const toggleBtn = document.getElementById('inline-edit-toggle');
  const saveBtn = document.getElementById('inline-save-btn');
  const cancelBtn = document.getElementById('inline-cancel-btn');
  const statusEl = document.getElementById('inline-edit-status');

  if (toggleBtn) toggleBtn.style.display = editing ? 'none' : 'inline-flex';
  if (saveBtn) saveBtn.style.display = editing ? 'inline-flex' : 'none';
  if (cancelBtn) cancelBtn.style.display = editing ? 'inline-flex' : 'none';
  if (statusEl) {
    statusEl.textContent = editing ? 'Edit questions, reorder, or change question types' : '';
  }
}

function enterEditMode() {
  draftSchema = cloneSchema(currentSchema);
  isEditMode = true;
  setAdminBarEditState(true);
  renderEditMode();
}

function exitEditMode(discard = true) {
  if (discard) {
    draftSchema = null;
  }
  isEditMode = false;
  setAdminBarEditState(false);
  renderViewMode();
}

async function saveSchemaEdits() {
  if (!draftSchema) return;
  const saveBtn = document.getElementById('inline-save-btn');
  const statusEl = document.getElementById('inline-edit-status');

  const cleanedTitle = String(draftSchema.title || '').trim() || DEFAULT_SURVEY_SCHEMA.title;
  const cleanedQuestions = [];

  for (let i = 0; i < draftSchema.questions.length; i++) {
    const q = draftSchema.questions[i];
    const label = String(q.label || '').trim();
    if (!label) {
      if (statusEl) statusEl.textContent = `Question ${i + 1} needs question text.`;
      return;
    }
    const isChoice = ['dropdown', 'checkbox', 'multiple_choice'].includes(q.question_type);
    const cleanedOpts = (q.options || []).map((o) => String(o || '').trim()).filter(Boolean);
    if (isChoice && cleanedOpts.length === 0) {
      if (statusEl) statusEl.textContent = `Question ${i + 1} needs at least one option.`;
      return;
    }
    cleanedQuestions.push({
      question_key: q.question_key,
      label,
      question_type: q.question_type,
      options: isChoice ? cleanedOpts : [],
      placeholder: String(q.placeholder || '').trim(),
      hint: String(q.hint || '').trim(),
      required: Boolean(q.required)
    });
  }

  if (saveBtn) saveBtn.disabled = true;
  if (statusEl) statusEl.textContent = 'Saving survey schema...';

  try {
    const res = await fetch(`${pythonURI}/api/survey/schema`, {
      ...fetchOptions,
      method: 'PUT',
      headers: buildAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify({
        title: cleanedTitle,
        questions: cleanedQuestions
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `HTTP ${res.status}`);
    }

    currentSchema = cloneSchema(data);
    try {
      window.localStorage.setItem(SCHEMA_CACHE_KEY, JSON.stringify(currentSchema));
    } catch (_) {}

    exitEditMode(false);
    if (statusEl) {
      statusEl.textContent = 'Survey saved!';
      setTimeout(() => { statusEl.textContent = ''; }, 3000);
    }
  } catch (err) {
    console.error('Failed to save survey schema:', err);
    if (statusEl) statusEl.textContent = `Save failed (${err.message})`;
  } finally {
    if (saveBtn) saveBtn.disabled = false;
  }
}

function collectSurveyAnswers() {
  const answersMap = {};
  const orderedAnswers = [];

  currentSchema.questions.forEach((q) => {
    const key = q.question_key;
    let value;

    if (q.question_type === 'checkbox') {
      value = Array.from(document.querySelectorAll(`input[name="${CSS.escape(key)}"]:checked`)).map((el) => el.value);
    } else if (q.question_type === 'multiple_choice') {
      const checked = document.querySelector(`input[name="${CSS.escape(key)}"]:checked`);
      value = checked ? checked.value : '';
    } else if (q.question_type === 'dropdown') {
      const selectEl = document.querySelector(`select[name="${CSS.escape(key)}"]`);
      value = selectEl ? selectEl.value : '';
    } else {
      const textEl = document.querySelector(`textarea[name="${CSS.escape(key)}"], input[name="${CSS.escape(key)}"]`);
      value = textEl ? textEl.value.trim() : '';
    }

    answersMap[key] = value;
    orderedAnswers.push({
      question_key: key,
      label: q.label,
      question_type: q.question_type,
      value
    });
  });

  return { answersMap, orderedAnswers };
}

function validateSurveyAnswers(answersMap) {
  document.querySelectorAll('[aria-invalid="true"]').forEach((el) => {
    el.removeAttribute('aria-invalid');
  });

  for (let idx = 0; idx < currentSchema.questions.length; idx++) {
    const q = currentSchema.questions[idx];
    if (!q.required) continue;

    const val = answersMap[q.question_key];
    const answered = Array.isArray(val) ? val.length > 0 : Boolean(String(val || '').trim());
    if (!answered) {
      const focusTarget = document.querySelector(`[name="${CSS.escape(q.question_key)}"]`);
      if (focusTarget) {
        focusTarget.setAttribute('aria-invalid', 'true');
        focusTarget.focus();
      }
      setSurveyStatus(`Please answer Question ${idx + 1} ("${q.label}") before continuing.`, 'error');
      return false;
    }
  }

  return true;
}

export function reviewNcsncfSurvey() {
  if (isEditMode) return;
  const { answersMap, orderedAnswers } = collectSurveyAnswers();
  if (!validateSurveyAnswers(answersMap)) return;

  const confirmBox = document.getElementById('surveyConfirmBox');
  const summaryEl = document.getElementById('surveyConfirmSummary');
  const confirmBtn = document.getElementById('confirmSurveySubmitBtn');
  clearSurveyStatus();

  if (!confirmBox || !summaryEl) {
    saveNcsncfPreferences();
    return;
  }

  summaryEl.replaceChildren();
  const list = document.createElement('dl');
  orderedAnswers.forEach((entry, idx) => {
    const dt = document.createElement('dt');
    dt.textContent = `${idx + 1}. ${entry.label}`;
    const dd = document.createElement('dd');
    if (Array.isArray(entry.value)) {
      dd.textContent = entry.value.length ? entry.value.join(', ') : 'None selected';
    } else {
      dd.textContent = entry.value || 'None provided';
    }
    list.append(dt, dd);
  });
  summaryEl.appendChild(list);

  confirmBox.classList.remove('ocs__hidden');
  confirmBtn?.focus();
}

export async function saveNcsncfPreferences() {
  if (isEditMode) return;
  const { answersMap, orderedAnswers } = collectSurveyAnswers();
  if (!validateSurveyAnswers(answersMap)) return;

  const confirmBox = document.getElementById('surveyConfirmBox');
  const confirmBtn = document.getElementById('confirmSurveySubmitBtn');
  if (confirmBtn) confirmBtn.disabled = true;

  const toStringVal = (v) => (Array.isArray(v) ? v.join(', ') : String(v || ''));
  const toListVal = (v) => (Array.isArray(v) ? v : (String(v || '').trim() ? [String(v).trim()] : []));

  const payload = {
    organization: 'North County Special Needs Community Foundation',
    survey_version: currentSchema.version,
    answers: orderedAnswers,
    // Keep legacy fields synced for backwards-compatible analytics
    community_connection: toStringVal(answersMap.community_connection),
    interested_info: toListVal(answersMap.interested_info),
    preferred_schedule: toListVal(answersMap.preferred_schedule),
    difficulties: toListVal(answersMap.difficulties),
    involvement_drivers: toListVal(answersMap.involvement_drivers),
    improvements_feedback: toStringVal(answersMap.improvements_feedback)
  };

  try {
    setSurveyStatus('Submitting your survey...', 'info');
    const response = await fetch(`${pythonURI}/api/profile/ncsncf`, {
      ...fetchOptions,
      method: 'POST',
      headers: buildAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload)
    });
    const resData = await response.json().catch(() => ({}));

    if (response.ok) {
      confirmBox?.classList.add('ocs__hidden');
      setSurveyStatus('Survey submitted successfully! Thank you for helping us plan future events.', 'success');
    } else {
      setSurveyStatus(`Failed to save survey: ${resData.message || response.statusText}`, 'error');
    }
  } catch (error) {
    console.error('Error submitting survey:', error);
    setSurveyStatus('Network error occurred while submitting survey. Please try again.', 'error');
  } finally {
    if (confirmBtn) confirmBtn.disabled = false;
  }
}

async function checkSurveyAdminAccess() {
  const adminBar = document.getElementById('inline-admin-bar');
  if (adminBar) adminBar.style.display = 'none';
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
    if (isAdmin && adminBar) {
      adminBar.style.display = 'flex';
      setAdminBarEditState(false);
    }
  } catch (_) {
    if (adminBar) adminBar.style.display = 'none';
  }
}

async function fetchSurveySchema() {
  try {
    const res = await fetch(`${pythonURI}/api/survey/schema`, fetchOptions);
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data?.questions) && data.questions.length > 0) {
      currentSchema = cloneSchema(data);
      try {
        window.localStorage.setItem(SCHEMA_CACHE_KEY, JSON.stringify(currentSchema));
      } catch (_) {}
      if (!isEditMode) {
        renderViewMode();
      }
    }
  } catch (err) {
    console.warn('Using fallback survey schema:', err);
  }
}

export function initNcsncfSurvey() {
  // Hydrate immediately from cache or default so page renders instantaneously
  try {
    const cached = window.localStorage.getItem(SCHEMA_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed?.questions) && parsed.questions.length > 0) {
        currentSchema = cloneSchema(parsed);
      }
    }
  } catch (_) {}

  renderViewMode();
  fetchSurveySchema();
  checkSurveyAdminAccess();

  document.getElementById('saveNcsncfPreferencesBtn')?.addEventListener('click', reviewNcsncfSurvey);
  document.getElementById('confirmSurveySubmitBtn')?.addEventListener('click', saveNcsncfPreferences);
  document.getElementById('editSurveyAnswersBtn')?.addEventListener('click', () => {
    document.getElementById('surveyConfirmBox')?.classList.add('ocs__hidden');
    document.querySelector('#ncsSurveyQuestions input, #ncsSurveyQuestions select, #ncsSurveyQuestions textarea')?.focus();
  });

  // Admin inline editor bindings
  document.getElementById('inline-edit-toggle')?.addEventListener('click', enterEditMode);
  document.getElementById('inline-save-btn')?.addEventListener('click', saveSchemaEdits);
  document.getElementById('inline-cancel-btn')?.addEventListener('click', () => exitEditMode(true));

  document.getElementById('ncsSurveyTitleInput')?.addEventListener('input', (e) => {
    if (draftSchema) draftSchema.title = e.target.value;
  });

  document.getElementById('ncsSurveyAddQuestionBtn')?.addEventListener('click', () => {
    if (!draftSchema) return;
    draftSchema.questions.push({
      question_key: `q_${Date.now().toString(36)}`,
      label: 'New survey question',
      question_type: 'multiple_choice',
      options: ['Option 1', 'Option 2'],
      placeholder: '',
      hint: '',
      required: false
    });
    renderEditMode();
    const cards = document.querySelectorAll('.ncs-survey__edit-card');
    const lastCard = cards[cards.length - 1];
    lastCard?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    lastCard?.querySelector('.ncs-survey__edit-label-input')?.focus();
  });
}

window.reviewNcsncfSurvey = reviewNcsncfSurvey;
window.saveNcsncfPreferences = saveNcsncfPreferences;
