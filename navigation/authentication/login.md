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