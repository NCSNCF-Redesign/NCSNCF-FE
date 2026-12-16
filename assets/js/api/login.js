import { baseurl, pythonURI, javaURI, fetchOptions, springEnabled } from './config.js';
import { savedCourse, selectEntryCourse, courseEntryUrl } from '../course-entry.js';
import { handleLogout } from './logout.js';

const AUTH_CACHE_KEY = 'ncsncf_auth_user';

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[ch]));
}

function renderLoggedOut(loginArea) {
    const isAuthPage = window.location.pathname.includes('/login') || window.location.pathname.includes('/signup');
    loginArea.innerHTML = `<a class="page-link" href="${baseurl}/login"${isAuthPage ? ' aria-current="page"' : ''}>Login</a>`;
    loginArea.style.opacity = '1';
}

function renderLoggedIn(loginArea, data) {
    const roles = Array.isArray(data.roles) ? data.roles : [];
    const rolesHtml = roles.length > 0
        ? `<div class="roles-list" style="padding: 8px 16px; color: #888; font-size: 0.95em;">
                Roles: ${roles.map(role => escapeHtml(typeof role === 'string' ? role : role?.name || '')).filter(Boolean).join(', ')}
           </div>
           <hr style="margin: 4px 0;">`
        : '';

    loginArea.innerHTML = `
        <div class="dropdown">
            <button type="button" class="dropbtn page-link" style="border:none; background:none; cursor:pointer; color:inherit; font-size:inherit; font-family:inherit;">${escapeHtml(data.name)}</button>
            <div class="dropdown-content hidden">
                ${rolesHtml}
                <a href="${baseurl}/profile">Profile</a>
                <a href="${baseurl}/logout" data-action="logout">Logout</a>
            </div>
        </div>
    `;

    const dropdownButton = loginArea.querySelector('.dropbtn');
    const dropdownContent = loginArea.querySelector('.dropdown-content');
    const logoutLink = loginArea.querySelector('a[data-action="logout"]');

    if (dropdownButton && dropdownContent) {
        dropdownButton.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            dropdownContent.classList.toggle('hidden');
        });

        if (!window._loginDropdownListener) {
            document.addEventListener('click', (event) => {
                const slot = document.getElementById('loginArea');
                const content = slot?.querySelector('.dropdown-content');
                if (content && slot && !slot.contains(event.target)) {
                    content.classList.add('hidden');
                }
            });
            window._loginDropdownListener = true;
        }
    }

    if (logoutLink) {
        logoutLink.addEventListener('click', async (event) => {
            event.preventDefault();
            event.stopPropagation();
            window.user = null;
            try {
                window.localStorage.removeItem(AUTH_CACHE_KEY);
            } catch (_) {}
            renderLoggedOut(loginArea);
            await handleLogout();
            window.location.href = `${baseurl}/login`;
        });
    }

    loginArea.style.opacity = '1';
}

document.addEventListener('DOMContentLoaded', function () {
    // Do not race with handleLogout() while the logout page is actively signing out
    if (/\/logout\/?$/.test(window.location.pathname)) {
        try { window.localStorage.removeItem(AUTH_CACHE_KEY); } catch (_) {}
        return;
    }

    waitForElement('#loginArea', 20, 100).then(loginArea => {
        getCredentials(baseurl)
            .then(data => {
                window.user = data;
                if (data && data.name) {
                    try {
                        window.localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify({
                            name: data.name,
                            roles: Array.isArray(data.roles) ? data.roles : [],
                        }));
                    } catch (_) {}

                    renderLoggedIn(loginArea, data);
                    warnIfSpringSignedOut(loginArea);

                    waitForElement('.trigger', 20, 100).then(() => {
                        updateNavigation(true);
                    });
                } else {
                    try { window.localStorage.removeItem(AUTH_CACHE_KEY); } catch (_) {}
                    renderLoggedOut(loginArea);
                    waitForElement('.trigger', 20, 100).then(() => {
                        updateNavigation(false);
                    });
                }
            })
            .catch(err => {
                console.error("Error fetching credentials: ", err);
                try { window.localStorage.removeItem(AUTH_CACHE_KEY); } catch (_) {}
                if (loginArea) {
                    renderLoggedOut(loginArea);
                }
                waitForElement('.trigger', 20, 100).then(() => {
                    updateNavigation(false);
                });
            });
    });
});

// Wait for an element to exist in the DOM, retrying up to maxAttempts (delay between attempts)
function waitForElement(selector, maxAttempts = 20, interval = 100) {
    return new Promise((resolve, reject) => {
        let attempts = 0;
        function check() {
            const el = document.querySelector(selector);
            if (el) {
                resolve(el);
            } else if (++attempts < maxAttempts) {
                setTimeout(check, interval);
            } else {
                reject(new Error('Element not found: ' + selector));
            }
        }
        check();
    });
}

// The name in the navbar only reflects the Flask login. Calendar and announcements
// need a separate Spring login, which can fail on its own (e.g. a different Spring
// password), so flag that in the account menu instead of letting those features 401 silently.
// A Flask-only site (spring: false in _config.yml) has no Spring login to check.
function warnIfSpringSignedOut(loginArea) {
    if (!springEnabled) return;
    fetch(`${javaURI}/api/person/get`, { ...fetchOptions, cache: 'no-store' })
        .then(response => {
            if (response.ok) return;
            console.warn("Signed in to Flask but not Spring: HTTP " + response.status);
            const button = loginArea.querySelector('.dropbtn');
            const menu = loginArea.querySelector('.dropdown-content');
            if (!button || !menu) return;
            button.textContent = `⚠️ ${button.textContent}`;
            button.title = 'Not signed in to Spring: calendar and announcements will not load';
            const relogin = document.createElement('a');
            relogin.href = `${baseurl}/login`;
            relogin.textContent = '⚠️ Spring sign-in failed. Log in again';
            menu.prepend(relogin);
        })
        .catch(err => console.warn("Spring session check failed:", err));
}

function getCredentials(baseurl) {
    const URL = pythonURI + '/api/id';
    return fetch(URL, { ...fetchOptions, cache: 'no-store' })
        .then(response => {
            if (!response.ok) {
                console.warn("HTTP status code: " + response.status);
                return null;
            }
            return response.json();
        })
        .then(data => {
            if (data === null) return null;
            return data;
        })
        .catch(err => {
            console.error("Fetch error: ", err);
            return null;
        });
}

// Update navigation based on login status and courses
async function updateNavigation(isLoggedIn) {
    const trigger = document.querySelector('.trigger');
    if (!trigger) {
        console.error("Navigation trigger not found!");
        return;
    }

    // Only the course entry changes with enrollment.
    const links = trigger.querySelectorAll('[data-course-entry]');
    console.log("Found links:", links.length);
    
    if (!isLoggedIn) {
        updateCourseEntry(links);
        return;
    }

    // Logged in: fetch user's courses
    console.log("User logged in, fetching courses...");
    try {
        const response = await fetch(`${pythonURI}/api/user/class`, fetchOptions ); 

        if (!response.ok) {
            console.warn("Course fetch failed:", response.status);
            // Keep direct entry available when enrollment cannot be loaded.
            updateCourseEntry(links);
            return;
        }

        const data = await response.json();
        console.log("Course data:", data);
        const classes = data.class || [];
        console.log("User classes:", classes);

        updateCourseEntry(links, classes);

    } catch (error) {
        console.error('Error fetching courses for nav:', error);
        updateCourseEntry(links);
    }
}

function updateCourseEntry(links, classes = []) {
    links.forEach(link => {
        const course = selectEntryCourse(classes, savedCourse(), link.dataset.defaultCourse);
        link.href = courseEntryUrl(baseurl, course);
        link.textContent = course === 'csp' || course === 'csa' ? `AP${course.toUpperCase()}` : course.toUpperCase();
    });
}

updateCourseEntry(document.querySelectorAll('[data-course-entry]'));
