---
layout: page
title: Sign Up
permalink: /signup
hide_title: true
search_exclude: true
show_reading_time: false
---

<section class="ncs-auth split-screen-container">
  <!-- Left Side: The Sign Up Form -->
  <div class="ncs-auth__form-side form-side">
    <div class="ncs-auth__wrapper form-wrapper">
      <h1>Create an Account</h1>
      <form id="signupForm" class="ncs-auth__form" onsubmit="handleSignup(event); return false;" novalidate>
        <div class="ncs-auth__group form-group">
          <label for="name" class="ncs-auth__label">Full Name</label>
          <input type="text" id="name" placeholder="Enter your full name" required autocomplete="name">
        </div>
        <div class="ncs-auth__group form-group">
          <label for="uid" class="ncs-auth__label">Username</label>
          <input type="text" id="uid" placeholder="Choose a username (letters, numbers, or email)" required autocomplete="username">
        </div>
        <div class="ncs-auth__group form-group">
          <label for="email" class="ncs-auth__label">Email Address</label>
          <input type="email" id="email" placeholder="you@example.com" required autocomplete="email">
        </div>
        <div class="ncs-auth__group form-group">
          <label for="password" class="ncs-auth__label">Password</label>
          <div class="ncs-auth__password-wrap">
            <input type="password" id="password" placeholder="Create a strong password" required autocomplete="new-password" aria-describedby="signupPasswordRule">
            <button type="button" id="toggleSignupPassword" class="ncs-auth__toggle-pw" aria-pressed="false" aria-controls="password">Show</button>
          </div>
          <small id="signupPasswordRule" class="ncs-auth__hint">
            Must be at least 8 characters with an uppercase letter, lowercase letter, number, and symbol (such as ! @ # $ % ^ &amp; *).
          </small>
        </div>

        <!-- Hidden anti-spam honeypot field -->
        <div style="position: absolute; left: -9999px; opacity: 0; height: 0; overflow: hidden;" aria-hidden="true">
          <label for="signupWebsite">Leave this field empty</label>
          <input type="text" id="signupWebsite" name="website" tabindex="-1" autocomplete="off">
        </div>

        <button type="submit" id="signupSubmitBtn" class="ncs-auth__submit-btn submit-button">Sign Up</button>
        <p id="signupMessage" class="ncs-auth__message" role="status" aria-live="polite"></p>
      </form>
      <p class="ncs-auth__toggle auth-toggle">
        Already have an account? <a href="{{ '/login' | relative_url }}">Log in here</a>
      </p>
    </div>
  </div>

  <!-- Right Side: The Image Showcase -->
  <div class="ncs-auth__showcase-side showcase-side">
    <img src="{{site.baseurl}}/images/NCSNCF.jpg" alt="North County Special Needs Community Foundation members gathered together">
  </div>
</section>

<script type="module">
  import { pythonURI, fetchOptions } from '{{ site.baseurl }}/assets/js/api/config.js';

  const urlParams = new URLSearchParams(window.location.search);
  const redirectTarget = urlParams.get('redirect') || '{{ site.baseurl }}/login';

  const toggleSignupPwBtn = document.getElementById('toggleSignupPassword');
  const signupPwInput = document.getElementById('password');
  if (toggleSignupPwBtn && signupPwInput) {
    toggleSignupPwBtn.addEventListener('click', () => {
      const showing = signupPwInput.type === 'password';
      signupPwInput.type = showing ? 'text' : 'password';
      toggleSignupPwBtn.textContent = showing ? 'Hide' : 'Show';
      toggleSignupPwBtn.setAttribute('aria-pressed', String(showing));
    });
  }

  function meetsPasswordRule(pw) {
    return (
      typeof pw === 'string' &&
      pw.length >= 8 &&
      /[A-Z]/.test(pw) &&
      /[a-z]/.test(pw) &&
      /[0-9]/.test(pw) &&
      /[`~!@#$%^&*()]/.test(pw)
    );
  }

  window.handleSignup = async function (event) {
    if (event) event.preventDefault();

    const signupMessage = document.getElementById('signupMessage');
    const submitBtn = document.getElementById('signupSubmitBtn');

    const name = (document.getElementById('name')?.value || '').trim();
    const uid = (document.getElementById('uid')?.value || '').trim();
    const email = (document.getElementById('email')?.value || '').trim();
    const password = document.getElementById('password')?.value || '';
    const website = (document.getElementById('signupWebsite')?.value || '').trim();

    if (!name || name.length < 2) {
      signupMessage.className = 'ncs-auth__message ncs-auth__message--error';
      signupMessage.textContent = 'Please enter your full name (at least 2 characters).';
      document.getElementById('name')?.focus();
      return;
    }

    if (!uid || !/^[A-Za-z0-9][A-Za-z0-9._+@-]+$/.test(uid) || uid.includes('..')) {
      signupMessage.className = 'ncs-auth__message ncs-auth__message--error';
      signupMessage.textContent = 'Please choose a valid username (at least 2 characters; letters, numbers, dots, underscores, or an email address).';
      document.getElementById('uid')?.focus();
      return;
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      signupMessage.className = 'ncs-auth__message ncs-auth__message--error';
      signupMessage.textContent = 'Please enter a valid email address.';
      document.getElementById('email')?.focus();
      return;
    }

    if (!meetsPasswordRule(password)) {
      signupMessage.className = 'ncs-auth__message ncs-auth__message--error';
      signupMessage.textContent = 'Password needs 8+ characters with an uppercase letter, a lowercase letter, a number, and a symbol (like ! @ # $ % ^ & *).';
      document.getElementById('password')?.focus();
      return;
    }

    signupMessage.className = 'ncs-auth__message ncs-auth__message--info';
    signupMessage.textContent = 'Creating your account...';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating Account...';
    }

    try {
      const response = await fetch(`${pythonURI}/api/user`, {
        ...fetchOptions,
        method: 'POST',
        body: JSON.stringify({
          name,
          uid,
          email,
          password,
          website,
          kasm_server_needed: false
        })
      });

      const raw = await response.text();
      let data = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch (_) {
        data = { message: raw };
      }

      if (response.status === 429) {
        throw new Error('Too many sign-up attempts right now. Please wait a few minutes and try again.');
      }

      if (!response.ok || data.success === false) {
        throw new Error(data.message || data.error || `Sign up failed (${response.status})`);
      }

      signupMessage.className = 'ncs-auth__message ncs-auth__message--success';
      signupMessage.textContent = 'Account created successfully! Redirecting to login...';
      document.getElementById('signupForm')?.reset();

      setTimeout(() => {
        window.location.href = redirectTarget;
      }, 1400);
    } catch (error) {
      signupMessage.className = 'ncs-auth__message ncs-auth__message--error';
      signupMessage.textContent = error.message || 'Sign up failed. Please try again.';
      console.error('Error during signup:', error);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign Up';
      }
    }
  };

  window.signup = window.handleSignup;
</script>
