import { home } from "./home.js";
import { datavalidation } from "./helpers.js";
import { getCookie } from "./main.js";
import { logout } from "./home.js";

export function showRegister() {
  const header = document.querySelector("#header");
  header.style.display = "none";
  header.innerHTML = "";
  const registerForm =  /*html*/ `
    <div class="auth-container">
      <div class="auth-card">
        <h2 class="auth-title">Create Account</h2>
        <form id="registerForm" class="auth-form">
          <div class="auth-field-group">
            <input type="text" id="reg-nickname" class="auth-input" placeholder="Nickname" required>
            <input type="number" id="reg-age" class="auth-input" placeholder="Age" required>
          </div>
          <div class="auth-field-group">
            <input type="text" id="reg-gender" class="auth-input" placeholder="Gender" required>
            <input type="text" id="reg-firstName" class="auth-input" placeholder="First Name" required>
          </div>
          <div class="auth-field-group">
            <input type="text" id="reg-lastName" class="auth-input" placeholder="Last Name" required>
            <input type="email" id="reg-email" class="auth-input" placeholder="E-mail" required>
          </div>
          <div class="auth-field-group">
            <input type="password" id="reg-password" class="auth-input" placeholder="Password" required>
          </div>
          <button type="submit" class="auth-btn primary-btn">Sign Up</button>
        </form>
        <div class="auth-switch">
          <span>Already have an account?</span>
          <button id="toLoginBtn" class="auth-btn link-btn">Sign In</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById("auth").innerHTML = registerForm;

  document.getElementById("registerForm").addEventListener("submit", handleRegisterNew);
  document.getElementById("toLoginBtn").addEventListener("click", showLogin);
}

export function showLogin() {
  const loginForm = /*html*/`
    <div class="auth-container">
      <div class="auth-card">
        <h2 class="auth-title">Sign In</h2>
        <form id="loginForm" class="auth-form">
          <div class="auth-field-group">
            <input type="text" id="login-identifier" class="auth-input" placeholder="Nickname or E-mail" required>
          </div>
          <div class="auth-field-group">
            <input type="password" id="login-password" class="auth-input" placeholder="Password" required>
          </div>
          <button type="submit" class="auth-btn primary-btn">Login</button>
        </form>
        <div class="auth-switch">
          <span>Don't have an account?</span>
          <button id="toRegisterBtn" class="auth-btn link-btn">Register</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById("auth").innerHTML = loginForm;

  document.getElementById("loginForm").addEventListener("submit", handleLoginNew);
  document.getElementById("toRegisterBtn").addEventListener("click", showRegister);
}

export function handleRegisterNew(event) {
  event.preventDefault();
  const url = "http://localhost:8080/register";
  const user = {
    cookie: getCookie("SessionToken"),
    nickname: document.getElementById("reg-nickname").value,
    age: Number(document.getElementById("reg-age").value),
    gender: document.getElementById("reg-gender").value,
    firstName: document.getElementById("reg-firstName").value,
    lastName: document.getElementById("reg-lastName").value,
    email: document.getElementById("reg-email").value,
    password: document.getElementById("reg-password").value,
  };
  const errormssg = document.querySelector("#auth-error-msg");
  if (errormssg) errormssg.remove();
  let err = datavalidation(user);
  if (err) {
    const e = document.createElement("p");
    e.textContent = err;
    e.id = "auth-error-msg";
    e.className = "auth-error";
    document.querySelector(".auth-card").appendChild(e);
    return;
  }
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(user),
  })
    .then((response) => {

      return response.json();
    })
    .then((r) => {
      if (r.status) {
        home();
        logout()
        showLogin()
      } else {
        const e = document.createElement("p");
        e.textContent = r.error;
        e.id = "auth-error-msg";
        e.className = "auth-error";
        document.querySelector(".auth-card").appendChild(e);
          throw new Error(`Request failed with status ${response.status}`)
      }
    })
    .catch((error) => {
      console.error("Error during fetch:", error);
    });
}

export function handleLoginNew(event) {
  event.preventDefault();
  const url = "http://localhost:8080/login";
  const user = {
    input: document.getElementById("login-identifier").value,
    password: document.getElementById("login-password").value,
  };
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(user),
  })
    .then((response) => response.json())
    .then((r) => {
      if (r.status) {
        home();
      } else {
        const errormssg = document.querySelector("#auth-error-msg");
        if (errormssg) errormssg.remove();
        const e = document.createElement("p");
        e.textContent = r.error;
        e.id = "auth-error-msg";
        e.className = "auth-error";
        document.querySelector(".auth-card").appendChild(e);
      }
    });
}

// Export with new names for compatibility
export const register = showRegister;
export const login = showLogin;
export const handleRegister = handleRegisterNew;
export const handleLogin = handleLoginNew;



