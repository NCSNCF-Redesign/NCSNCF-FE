import { pythonURI, javaURI, fetchOptions, springEnabled } from './config.js';

// logout from both java and python backends
export async function handleLogout() {
    window.user = null;

    // Clear client-side cached user UI state immediately
    try {
        window.localStorage.removeItem('ncsncf_auth_user');
        window.localStorage.removeItem('ncsncfRsvpAdmin');
        window.localStorage.removeItem('sitePreferences');
        window.localStorage.removeItem('siteThemeDecor');
    } catch (_) {}

    // logout from python backend
    try {
        await fetch(pythonURI + '/api/authenticate', {
            ...fetchOptions,
            method: 'DELETE',
            cache: 'no-store'
        });
    } catch (e) {
        // log error but continue
        console.error('python logout failed:', e);
    }

    // Clear client-side cookie fallbacks (host-only & shared domain)
    document.cookie = 'jwt_python_flask=; Max-Age=0; path=/; SameSite=None; Secure';
    document.cookie = 'jwt_python_flask=; Max-Age=0; path=/;';
    document.cookie = 'jwt_python_flask=; Max-Age=0; path=/; domain=.opencodingsociety.com; SameSite=None; Secure';

    // logout from java backend, unless the site runs Flask only (spring: false in _config.yml)
    if (!springEnabled) return;
    try {
        await fetch(javaURI + '/api/logout', {
            ...fetchOptions,
            method: 'POST',
            cache: 'no-store'
        });
    } catch (e) {
        // log error but continue
        console.error('java logout failed:', e);
    }

}
