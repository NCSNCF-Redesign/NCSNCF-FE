---
layout: profile
title: Your Profile
permalink: /profile
active_tab: profile
---

<!-- page formatting is fetched from the layout -->
<!-- this is the new profile page -->
<section id="preferences" class="user-preferences" aria-labelledby="ocs-prefs-title" style="margin-top: 2.5rem;">
  <h2 id="ocs-prefs-title">Site Preferences &amp; Cozy Themes</h2>
  <div id="preferences-container"></div>
</section>

<script type="module">
  import { pythonURI, fetchOptions } from '{{ site.baseurl }}/assets/js/api/config.js';
  import { initializePreferences } from '{{ site.baseurl }}/assets/js/pages/dashboard/preferences.js';

  document.addEventListener('DOMContentLoaded', () => {
    initializePreferences(pythonURI, fetchOptions);
  });
</script>
