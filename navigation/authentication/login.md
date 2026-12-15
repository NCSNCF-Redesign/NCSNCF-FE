---
layout: page
title: Login
permalink: /login
hide_title: true
search_exclude: true
show_reading_time: false
---

<section class="ncs-auth split-screen-container">
  <!-- Left Side: The Login Form -->
  <div class="ncs-auth__form-side form-side">
    <div class="ncs-auth__wrapper form-wrapper">
      <h1>Welcome Back</h1>
      <form id="pythonForm" class="ncs-auth__form" onsubmit="loginBoth(); return false;">
        <div class="ncs-auth__group form-group">
          <label for="uid" class="ncs-auth__label">Username</label>
          <input type="text" id="uid" placeholder="Enter your username" autocomplete="username" required>
        </div>
        <div class="ncs-auth__group form-group">
          <label for="password" class="ncs-auth__label">Password</label>
          <div class="ncs-auth__password-wrap">
            <input type="password" id="password" placeholder="Enter your password" autocomplete="current-password" required>
            <button type="button" id="toggleLoginPassword" class="ncs-auth__toggle-pw" aria-pressed="false" aria-controls="password">Show</button>
          </div>
        </div>
        <button type="submit" class="ncs-auth__submit-btn submit-button">Sign In</button>
        <p id="message" class="ncs-auth__message" role="status" aria-live="polite"></p>
      </form>
      <p class="ncs-auth__toggle auth-toggle">
        Don't have an account? <a href="{{ '/signup' | relative_url }}">Sign up here!</a>
      </p>

      <!-- Passwordless Sign-In (WCAG 2.2 3.3.9 Accessible Authentication - Enhanced AAA) -->
      <details class="ncs-auth__magic" id="magicLinkSection">
        <summary class="ncs-auth__magic-summary">Sign in without a password (Email Link)</summary>
        <form id="magicLinkForm" class="ncs-auth__magic-form" novalidate>
          <p class="ncs-auth__magic-help">
            Enter your email address or username to get a one-click sign-in link—no password to remember.
          </p>
          <div class="ncs-auth__group form-group">
            <label for="magicIdentifier" class="ncs-auth__label">Email Address or Username</label>
            <input type="text" id="magicIdentifier" placeholder="you@example.com or username" autocomplete="username" required>
          </div>
          <button type="submit" id="magicLinkSubmitBtn" class="ncs-auth__submit-btn submit-button">
            Send One-Click Sign-In Link
          </button>
          <p id="magicLinkStatus" class="ncs-auth__message" role="status" aria-live="polite"></p>
          <div id="magicLinkDevBox" class="ncs-auth__magic-dev" hidden>
            <a id="magicLinkDevAnchor" class="ncs-auth__submit-btn" href="#">Open One-Click Sign-In Link</a>
          </div>
        </form>
      </details>
    </div>
  </div>

  <!-- Right Side: The Image Showcase -->
  <div class="ncs-auth__showcase-side showcase-side">
    <img src="{{site.baseurl}}/images/NCSNCF.jpg" alt="North County Special Needs Community Foundation members gathered together">
  </div>
</section>

<script type="module">
  import { login, pythonURI, javaURI, springEnabled, fetchOptions } from '{{site.baseurl}}/assets/js/api/config.js';

  // Read the URL for a redirect parameter and set fallback destination
  const urlParams = new URLSearchParams(window.location.search);
  const redirectTarget = urlParams.get('redirect') || '{{site.baseurl}}/profile';
  const magicToken = urlParams.get('magic_token');

  const toggleLoginPwBtn = document.getElementById('toggleLoginPassword');
  const loginPwInput = document.getElementById('password');
  if (toggleLoginPwBtn && loginPwInput) {
    toggleLoginPwBtn.addEventListener('click', () => {
      const showing = loginPwInput.type === 'password';
      loginPwInput.type = showing ? 'text' : 'password';
      toggleLoginPwBtn.textContent = showing ? 'Hide' : 'Show';
      toggleLoginPwBtn.setAttribute('aria-pressed', String(showing));
    });
  }

  async function verifyMagicLinkToken(token) {
    const messageEl = document.getElementById('message');
    if (messageEl) {
      messageEl.className = 'ncs-auth__message ncs-auth__message--info';
      messageEl.textContent = 'Verifying your one-click sign-in link...';
    }
    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('magic_token');
      window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search);
    } catch (_) {}

    try {
      const res = await fetch(`${pythonURI}/api/auth/magic-link/verify`, {
        ...fetchOptions,
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Sign-in link is invalid or expired.');
      }
      if (messageEl) {
        messageEl.className = 'ncs-auth__message ncs-auth__message--success';
        messageEl.textContent = 'Signed in! Redirecting...';
      }
      window.location.href = redirectTarget;
    } catch (err) {
      if (messageEl) {
        messageEl.className = 'ncs-auth__message ncs-auth__message--error';
        messageEl.textContent = err.message || 'Could not verify your sign-in link.';
      }
    }
  }

  if (magicToken) {
    verifyMagicLinkToken(magicToken);
  }

  const magicForm = document.getElementById('magicLinkForm');
  const magicInput = document.getElementById('magicIdentifier');
  const magicStatus = document.getElementById('magicLinkStatus');
  const magicSubmitBtn = document.getElementById('magicLinkSubmitBtn');
  const magicDevBox = document.getElementById('magicLinkDevBox');
  const magicDevAnchor = document.getElementById('magicLinkDevAnchor');

  if (magicForm && magicInput && magicStatus) {
    magicForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const identifier = magicInput.value.trim();
      if (!identifier) {
        magicInput.setAttribute('aria-invalid', 'true');
        magicInput.setAttribute('aria-describedby', 'magicLinkStatus');
        magicStatus.className = 'ncs-auth__message ncs-auth__message--error';
        magicStatus.textContent = 'Please enter your email address or username first.';
        magicInput.focus();
        return;
      }
      magicInput.removeAttribute('aria-invalid');
      if (magicDevBox) magicDevBox.hidden = true;
      if (magicSubmitBtn) {
        magicSubmitBtn.disabled = true;
        magicSubmitBtn.textContent = 'Sending link...';
      }
      magicStatus.className = 'ncs-auth__message ncs-auth__message--info';
      magicStatus.textContent = 'Preparing your one-click sign-in link...';

      try {
        const res = await fetch(`${pythonURI}/api/auth/magic-link/request`, {
          ...fetchOptions,
          method: 'POST',
          body: JSON.stringify({
            identifier,
            redirect: redirectTarget,
            loginPath: window.location.pathname,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || 'Could not create a sign-in link right now.');
        }
        magicStatus.className = 'ncs-auth__message ncs-auth__message--success';
        magicStatus.textContent = data.message || 'Check your email for your one-click sign-in link.';
        if (data.dev_magic_link && magicDevBox && magicDevAnchor) {
          magicDevAnchor.href = data.dev_magic_link;
          magicDevBox.hidden = false;
        }
      } catch (err) {
        magicStatus.className = 'ncs-auth__message ncs-auth__message--error';
        magicStatus.textContent = err.message || 'Could not send sign-in link.';
      } finally {
        if (magicSubmitBtn) {
          magicSubmitBtn.disabled = false;
          magicSubmitBtn.textContent = 'Send One-Click Sign-In Link';
        }
      }
    });
  }

  window.loginBoth = function () {
    if (springEnabled) {
      javaLogin();
    }
    pythonLogin();
  };

  window.pythonLogin = function () {
    const options = {
      URL: `${pythonURI}/api/authenticate`,
      callback: pythonDatabase,
      message: "message",
      method: "POST",
      cache: "no-cache",
      body: {
        uid: document.getElementById("uid").value,
        password: document.getElementById("password").value,
      }
    };
    login(options);
  };

  window.javaLogin = function () {
    if (!springEnabled) return;

    const loginURL = `${javaURI}/authenticate`;
    const databaseURL = `${javaURI}/api/person/get`;
    const signupURL = `${javaURI}/api/person/create`;

    const userCredentials = JSON.stringify({
      uid: document.getElementById("uid").value,
      password: document.getElementById("password").value,
    });

    const loginOptions = {
      ...fetchOptions,
      method: "POST",
      body: userCredentials,
    };

    fetch(loginURL, loginOptions)
      .then(response => {
        if (!response.ok) {
          throw new Error("Invalid login");
        }
        return response.json();
      })
      .then(data => {
        // Redirect using the smart target
        window.location.href = redirectTarget;
        return fetch(databaseURL, fetchOptions)
          .then(response => {
            if (!response.ok) {
              throw new Error(`Spring server response: ${response.status}`);
            }
            return response.json();
          });
      })
      .catch(error => {
        if (error.message === "Invalid login") {
          alert("Login for Spring failed. Creating a new Java account...");
          const signupData = JSON.stringify({
            uid: document.getElementById("uid").value,
            email: document.getElementById("uid").value + "@gmail.com",
            dob: "11-01-2024",
            name: document.getElementById("uid").value,
            password: document.getElementById("password").value,
            kasmServerNeeded: false,
          });

          const signupOptions = {
            ...fetchOptions,
            method: "POST",
            body: signupData,
          };

          fetch(signupURL, signupOptions)
            .then(signupResponse => {
              if (!signupResponse.ok) {
                throw new Error("Account creation failed!");
              }
              return signupResponse.json();
            })
            .then(signupResult => {
              alert("Account Creation Successful. Logging you into Flask/Spring!");
              return fetch(loginURL, loginOptions)
                .then(newLoginResponse => {
                  if (!newLoginResponse.ok) {
                    throw new Error("Login failed after account creation");
                  }
                  return fetch(databaseURL, fetchOptions)
                    .then(response => {
                      if (!response.ok) {
                        throw new Error(`Spring server response: ${response.status}`);
                      }
                      return response.json();
                    });
                });
            })
            .catch(newLoginError => {
              console.error("Error after account creation:", newLoginError.message);
            });
        }
      });
  };

  function pythonDatabase() {
    const URL = `${pythonURI}/api/id`;
    fetch(URL, fetchOptions)
      .then(response => {
        if (!response.ok) {
          throw new Error(`Flask server response: ${response.status}`);
        }
        return response.json();
      })
      .then(data => {
        // Redirect using the smart target
        window.location.href = redirectTarget;
      })
      .catch(error => {
        document.getElementById("message").textContent = `Error: ${error.message}`;
      });
  }

  function javaDatabase() {
    const URL = `${javaURI}/api/person/get`;
    fetch(URL, fetchOptions)
      .then(response => {
        if (!response.ok) {
          throw new Error(`Spring server response: ${response.status}`);
        }
        return response.json();
      })
      .catch(error => {
        console.error("Java Database Error:", error);
      });
  }
</script>