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

export async function saveNcsncfPreferences() {
    const statusEl = document.getElementById('ncsncfStatus');

    const showStatus = (msg, isError = false) => {
        if (!statusEl) return;
        statusEl.textContent = msg;
        statusEl.style.color = isError ? '#ff4d4d' : '#28a745';
        statusEl.classList.remove('ocs__hidden');
    };

    const connection = document.getElementById('ncsncfConnection')?.value || "";
    const interestedInfo = getCheckedValues('interestedInfo');
    const preferredSchedule = getCheckedValues('preferredSchedule');
    const difficulties = getCheckedValues('difficulties');
    const involvementDrivers = getCheckedValues('involvementDrivers');
    const improvements = document.getElementById('ncsncfImprovements')?.value.trim() || "";

    // Validate core questions (Connection + at least one Activity Interest)
    if (!connection) {
        showStatus("Please select your connection to the special needs community (Question 1).", true);
        return;
    }

    if (interestedInfo.length === 0) {
        showStatus("Please select at least one program or activity you're interested in (Question 2).", true);
        return;
    }

    const payload = {
        organization: "North County Special Needs Community Foundation",
        community_connection: connection,
        interested_info: interestedInfo,
        preferred_schedule: preferredSchedule,
        difficulties: difficulties,
        involvement_drivers: involvementDrivers,
        improvements_feedback: improvements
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
        showStatus("Submitting survey...");
        const response = await fetch(`${pythonURI}/api/profile/ncsncf`, requestOptions);
        const data = await response.json().catch(() => ({}));

        if (response.ok) {
            showStatus("Survey submitted successfully! Thank you for helping us plan future events.");
        } else {
            showStatus(`Failed to save survey: ${data.message || response.statusText}`, true);
        }
    } catch (error) {
        console.error("Error submitting survey:", error);
        showStatus("Network error occurred while submitting survey.", true);
    }
}

window.saveNcsncfPreferences = saveNcsncfPreferences;