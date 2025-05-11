import { home } from "./home.js";
import { datavalidation } from "./helpers.js";
import { getCookie } from "./main.js";

export function register() {
  const header = document.querySelector("#header");
  header.style.display = "none";
  header.innerHTML = "";
  const registerForm =  /*html*/ `
        <h2>Register</h2>
        <form id="registerForm">
            <input type="text" id="nickname" placeholder="Nickname" required><br>
            <input type="number" id="age" placeholder="Age" required><br>
            <input type="text" id="gender" placeholder="Gender" required><br>
            <input type="text" id="firstName" placeholder="First Name" required><br>
            <input type="text" id="lastName" placeholder="Last Name" required><br>
            <input type="email" id="email" placeholder="E-mail" required><br>
            <input type="password" id="password" placeholder="Password" required><br>
            <button type="submit">Register</button>
        </form>
        <button id="loginbtn">Go to Login</button>
    `;
  document.getElementById("auth").innerHTML = registerForm;

  document
    .getElementById("registerForm")
    .addEventListener("submit", handleRegister);
  document.getElementById("loginbtn").addEventListener("click", login);
}

export function login() {
  const loginForm = /*html*/`
        <h2>Login</h2>
        <form id="loginForm">
            <input type="text" id="loginInput" placeholder="Nickname or E-mail" required><br>
            <input type="password" id="loginPassword" placeholder="Password" required><br>
            <button type="submit">Login</button>
        </form>
        <button id="registerbtn">Go to Register</button>
    `;
  document.getElementById("auth").innerHTML = loginForm;
  

  document.getElementById("loginForm").addEventListener("submit", handleLogin);
  document.getElementById("registerbtn").addEventListener("click", register);
}

export function handleRegister(event) {
  event.preventDefault();

  const url = "http://localhost:8080/register";

  const user = {
    cookie : getCookie("SessionToken"),
    nickname: document.getElementById("nickname").value,
    age: Number(document.getElementById("age").value),
    gender: document.getElementById("gender").value,
    firstName: document.getElementById("firstName").value,
    lastName: document.getElementById("lastName").value,
    email: document.getElementById("email").value,
    password: document.getElementById("password").value,
  };

  const errormssg = document.querySelector("#error-mmssg");
  if (errormssg) {
    errormssg.remove();
  }
  let err = datavalidation(user);
  if (err) {
    const e = document.createElement("p");
    e.textContent = err;
    e.id = "error-mmssg";
    e.style.color = "red";
    document.getElementById("auth").appendChild(e);
    return;
  }

  fetch(url, {
    method: "POST",
    headers: {
        "Content-Type": "application/json",
    },
    body: JSON.stringify(user), 
})
.then((response) => {
    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
    }
    return response.json();  
})
.then((r) => {
    if (r.status) {
        login(); 
    } else {
        const e = document.createElement("p");
        e.textContent = r.error;
        e.id = "error-mmssg";
        e.style.color = "red";
        document.getElementById("auth").appendChild(e);  
    }
})
.catch((error) => {
    console.error("Error during fetch:", error);
});

}

export function handleLogin(event) {
  event.preventDefault();
  const url = "http://localhost:8080/login";

  const user = {
    input: document.getElementById("loginInput").value,
    password: document.getElementById("loginPassword").value,
  };

  fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(user),
  })
    .then((response) => response.json())
    .then((r) => {
      if (r.status) {
        home()
      } else {
        const errormssg = document.querySelector("#error-mmssg");
        if (errormssg) {
          errormssg.remove();
        }
        const e = document.createElement("p");
        e.textContent = r.error;
        e.id = "error-mmssg";
        e.style.color = "red";
        document.getElementById("auth").appendChild(e);
      }
    });
}



