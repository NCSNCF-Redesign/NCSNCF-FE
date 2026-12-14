---
---
import { pythonURI, fetchOptions } from '{{site.baseurl}}/assets/js/api/config.js';

function getCheckedValues(name) {
    return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`)).map(el => el.value);
}

function getAuthToken() {
    return localStorage.getItem('jwt') || 
           sessionStorage.getItem('jwt') || 
           localStorage.getItem('jwt_python_flask') || 
           localStorage.getItem('token');
}

function collectSurveyData() {
    return {
        connection: document.getElementById('ncsncfConnection')?.value || "",
        interestedInfo: getCheckedValues('interestedInfo'),
        preferredSchedule: getCheckedValues('preferredSchedule'),
        difficulties: getCheckedValues('difficulties'),
        involvementDrivers: getCheckedValues('involvementDrivers'),
        improvements: document.getElementById('ncsncfImprovements')?.value.trim() || ""
    };
}

function setSurveyStatus(msg, tone = 'info') {
    const statusEl = document.getElementById('ncsncfStatus');
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.className = `ncs-survey__status ncs-survey__status--${tone}`;
    statusEl.classList.remove('ocs__hidden');
}

function validateSurvey(data) {
    const connectionEl = document.getElementById('ncsncfConnection');
    const firstInterestEl = document.querySelector('input[name="interestedInfo"]');

    if (connectionEl) {
        connectionEl.removeAttribute('aria-invalid');
        connectionEl.removeAttribute('aria-describedby');
    }

    if (!data.connection) {
        if (connectionEl) {
            connectionEl.setAttribute('aria-invalid', 'true');
            connectionEl.setAttribute('aria-describedby', 'ncsncfStatus');
            connectionEl.focus();
        }
        setSurveyStatus("Please select your connection to the special needs community in Question 1 before continuing.", 'error');
        return false;
    }

    if (data.interestedInfo.length === 0) {
        setSurveyStatus("Please choose at least one program or activity you are interested in for Question 2.", 'error');
        firstInterestEl?.focus();
        return false;
    }

    return true;
}

export function reviewNcsncfSurvey() {
    const data = collectSurveyData();
    if (!validateSurvey(data)) return;

    const confirmBox = document.getElementById('surveyConfirmBox');
    const summaryEl = document.getElementById('surveyConfirmSummary');
    const confirmBtn = document.getElementById('confirmSurveySubmitBtn');
    const statusEl = document.getElementById('ncsncfStatus');
    if (statusEl) statusEl.classList.add('ocs__hidden');

    if (!confirmBox || !summaryEl) {
        saveNcsncfPreferences();
        return;
    }

    summaryEl.replaceChildren();
    const rows = [
        ['Community connection', data.connection],
        ['Programs of interest', data.interestedInfo.join(', ')],
        ['Preferred schedule', data.preferredSchedule.length ? data.preferredSchedule.join(', ') : 'None selected'],
        ['Participation barriers', data.difficulties.length ? data.difficulties.join(', ') : 'None selected'],
        ['Ways to get involved', data.involvementDrivers.length ? data.involvementDrivers.join(', ') : 'None selected'],
        ['Ideas & suggestions', data.improvements || 'None provided']
    ];
    const list = document.createElement('dl');
    rows.forEach(([label, val]) => {
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = val;
        list.append(dt, dd);
    });
    summaryEl.appendChild(list);

    confirmBox.classList.remove('ocs__hidden');
    confirmBtn?.focus();
}

export async function saveNcsncfPreferences() {
    const data = collectSurveyData();
    if (!validateSurvey(data)) return;

    const confirmBox = document.getElementById('surveyConfirmBox');
    const confirmBtn = document.getElementById('confirmSurveySubmitBtn');
    if (confirmBtn) confirmBtn.disabled = true;

    const payload = {
        organization: "North County Special Needs Community Foundation",
        community_connection: data.connection,
        interested_info: data.interestedInfo,
        preferred_schedule: data.preferredSchedule,
        difficulties: data.difficulties,
        involvement_drivers: data.involvementDrivers,
        improvements_feedback: data.improvements
    };

    const token = getAuthToken();
    const requestOptions = {
        ...fetchOptions,
        method: 'POST',
        headers: {
            ...(fetchOptions?.headers || {}),
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        credentials: 'include',
        body: JSON.stringify(payload)
    };

    try {
        setSurveyStatus("Submitting your survey...", 'info');
        const response = await fetch(`${pythonURI}/api/profile/ncsncf`, requestOptions);
        const resData = await response.json().catch(() => ({}));

        if (response.ok) {
            if (confirmBox) confirmBox.classList.add('ocs__hidden');
            setSurveyStatus("Survey submitted successfully! Thank you for helping us plan future events.", 'success');
        } else {
            setSurveyStatus(`Failed to save survey: ${resData.message || response.statusText}`, 'error');
        }
    } catch (error) {
        console.error("Error submitting survey:", error);
        setSurveyStatus("Network error occurred while submitting survey. Please try again.", 'error');
    } finally {
        if (confirmBtn) confirmBtn.disabled = false;
    }
}

window.reviewNcsncfSurvey = reviewNcsncfSurvey;
window.saveNcsncfPreferences = saveNcsncfPreferences;