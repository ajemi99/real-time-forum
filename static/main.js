import { register } from "./auth.js";
import { home } from "./home.js";

export function getCookie(name) {
    var nameEQ = name + "=";
    var ca = document.cookie.split(';');
    for (var i = 0; i < ca.length; i++) {
        var c = ca[i].trim();
        if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length);
    }
    return null;
}

export function checkCookie() {
    const cookie = getCookie("SessionToken");

    if (!cookie) {
        register();
        return false;
    }
    
    fetch("http://localhost:8080/cookie", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: cookie
    })
    .then(async response => {
        if (!response.ok) {
            console.error("Request failed with status:", response.status);
            document.cookie = "SessionToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";

            location.reload();
              
           return false; 
        }

        const data = await response.json();
        let rightSideBar = document.querySelector('.right-sidebar')
        if (!rightSideBar) {
            home(); 
        }
    })
    .catch(error => {
        console.error("Error occurred:", error);
        register(); 
    });

    return true
}

function main() {
    checkCookie()
}


main();
