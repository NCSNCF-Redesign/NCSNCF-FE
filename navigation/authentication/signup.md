---
layout: page
title: Sign Up
permalink: /signup
hide_title: true
search_exclude: true
show_reading_time: false
---

<section class="ncs-auth split-screen-container">
  
  <div class="ncs-auth__form-side form-side">
    <div class="ncs-auth__wrapper form-wrapper">
      <h1>Create an Account</h1>
      
      <form id="signupForm" class="ncs-auth__form" onsubmit="handleSignup(); return false;">
        <div class="ncs-auth__group form-group">
          <input type="text" id="username" placeholder="Username" required>
        </div>
        <div class="ncs-auth__group form-group">
          <input type="text" id="fullname" placeholder="Full Name" required>
        </div>
        <div class="ncs-auth__group form-group">
          <input type="email" id="email" placeholder="Email Address" required>
        </div>
        <div class="ncs-auth__group form-group">
          <input type="password" id="password" placeholder="Password" required>
        </div>
        
        <button type="submit" id="submitBtn" class="ncs-auth__submit-btn submit-button">Sign Up</button>
        <p id="signupMessage" class="ncs-auth__message"></p>
      </form>

      <p class="ncs-auth__toggle auth-toggle">
        Already have an account? <a href="{{ '/login' | relative_url }}">Log in here</a>
      </p>
    </div>
  </div>

  <div class="ncs-auth__showcase-side showcase-side">
    <img src="{{site.baseurl}}/images/NCSNCF.jpg" alt="NCSNCF Showcase">
  </div>

</section>

<script type="module">
import { javaURI, pythonURI } from '{{site.baseurl}}/assets/js/api/config.js';

window.handleSignup = function () {
  const btn = document.getElementById('submitBtn');
  const msg = document.getElementById('signupMessage');
  
  btn.disabled = true;
  btn.textContent = "Creating Account...";
  msg.style.color = "#333";
  msg.textContent = "Connecting to servers...";

  const username = document.getElementById("username").value;
  const fullname = document.getElementById("fullname").value;
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  // Python backend payload
  const pythonPayload = {
    name: fullname,
    uid: username,
    email: email,
    password: password,
    kasm_server_needed: false
  };

  // Java backend payload (hardcoding unused Open Coding Society variables)
  const javaPayload = {
    uid: username,
    sid: username, 
    email: email,
    dob: "01-01-2000", 
    name: fullname,
    password: password,
    kasmServerNeeded: false
  };

  // 1. Create Python Account
  fetch(`${pythonURI}/api/user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(pythonPayload)
  })
  .then(response => {
    if (!response.ok) throw new Error("Username or Email already exists.");
    return response.json();
  })
  .then(() => {
    // 2. Create Java Account
    return fetch(`${javaURI}/api/person/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(javaPayload)
    });
  })
  .then(response => {
    if (!response.ok) throw new Error("Could not sync with the Java server.");
    return response.json();
  })
  .then(() => {
    msg.style.color = "green";
    msg.textContent = "Account created successfully. Redirecting to login...";
    setTimeout(() => {
      window.location.href = '{{ "/login" | relative_url }}';
    }, 1500);
  })
  .catch(error => {
    msg.style.color = "red";
    msg.textContent = error.message;
    btn.disabled = false;
    btn.textContent = "Sign Up";
  });
}
</script>