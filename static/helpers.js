export function formatTime(time) {
  const date = new Date(time);

  const formatted = date.getFullYear() + '-' +
    String(date.getMonth() + 1).padStart(2, '0') + '-' +
    String(date.getDate()).padStart(2, '0') + ' ' +
    String(date.getHours()).padStart(2, '0') + ':' +
    String(date.getMinutes()).padStart(2, '0') + ':' +
    String(date.getSeconds()).padStart(2, '0');
  return formatted
}

export function scrollToBottom() {
  const messagesContainer = document.querySelector(".messages");
  if (messagesContainer) {
    setTimeout(() => {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;

      setTimeout(() => {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }, 50);
    }, 0);
  }
}

export function datavalidation(user) {
  if (isNaN(user.age) || user.age > 99 || user.age < 18) {
    return "invalid age"
  }
  if (user.password.length < 5) {
    return "short password"
  }
    if (user.gender.toLowerCase()!== "male" && user.gender.toLowerCase() !== "female") {
    return "unkown gender"
  }
} 

export function displayErorr(errormsg) {
  const e = document.createElement("p");
  e.textContent = errormsg;
  e.id = "error-mmssg";
  e.style.color = "red";
  document.querySelector(".post-creation").append(e);
}