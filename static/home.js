
import { login, showLogin } from "./auth.js";
import { checkCookie, getCookie } from "./main.js";
import { formatTime, scrollToBottom } from "./helpers.js";
import { fetchPosts, creatingPost, Myposts, FilterCat } from "./posts.js";

const CONFIG = {
    WEBSOCKET_URL: "ws://localhost:8080/ws",

    API_BASE_URL: "http://localhost:8080",
    LOGOUT_ENDPOINT: "/logout",
    USERNAME_ENDPOINT: "/username",

    NOTIFICATION_DURATION: 3000,
    MESSAGES_PER_PAGE: 10,
    TYPING_TIMEOUT: 2000,
    TYPING_REFRESH_INTERVAL: 4000,
    SCROLL_LOAD_THRESHOLD: 50,


    CSS_CLASSES: {
        ACTIVE_USER: "active",
        MESSAGE_BUBBLE: "message-bubble",
        MESSAGE_OUTGOING: "message-outgoing",
        MESSAGE_INCOMING: "message-incoming",
        TYPING_BUBBLE: "typing-bubble",
        MESSAGE_LOADING: "message-loading"
    }
};


let socket;
let currentOffset = 0;
let isLoadingMessages = false;
let activeConversation = null;
let hasMoreMessages = true;



function escapeHTML(str) {
    return str.replace(/[&<>"']/g, function (tag) {
        const chars = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };
        return chars[tag] || tag;
    });
}


function showNotification(message, duration = CONFIG.NOTIFICATION_DURATION) {
    if (document.getElementById("notification")) {
        return;
    }
    const notification = document.createElement("div");
    notification.innerHTML = message;
    notification.id = "notification";
    document.getElementById("header").append(notification);

    setTimeout(() => {
        notification.remove();
    }, duration);
}


function displayUsername() {
    fetch(`${CONFIG.API_BASE_URL}${CONFIG.USERNAME_ENDPOINT}`, {
        method: "GET",
        headers: {
            "Authorization": getCookie("SessionToken")
        }
    })
        .then(res => res.json())
        .then(data => {
            const username = data.username;
            const btn = document.querySelector("#logoutBtn");
            btn.textContent = `logout from ${username}`;
        })
        .catch(error => {
            console.error("Error fetching username:", error);
        });
}


function handleLogout() {
    document.getElementById("home").innerHTML = "";

    const header = document.querySelector("#header");
    header.style.display = "none";
    header.innerHTML = "";

    document.getElementById("auth").style.display = "block";

    fetch(`${CONFIG.API_BASE_URL}${CONFIG.LOGOUT_ENDPOINT}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: getCookie("SessionToken"),
    })
        .catch(error => {
            console.error("Error during logout:", error);
        });

    if (socket) {
        socket.close();
    }
    login();
}

export function logout() {
    handleLogout();
}
const homeHtml = /*html*/ `
<div class="main-container">
        <div class="sidebar left-sidebar">
        <h3>Filters</h3>
        <button id="allPostsBtn" class="filter-btn active">All Posts</button>
        <button id="myPostsBtn" class="filter-btn">My Posts</button>
        
        <h3>Categories</h3>
        <div class="category-filters">
            <label><input type="checkbox" name="category" value="Technology"> Technology</label>
            <label><input type="checkbox" name="category" value="Science"> Science</label>
            <label><input type="checkbox" name="category" value="Health"> Health</label>
            <label><input type="checkbox" name="category" value="Sports"> Sports</label>
            <label><input type="checkbox" name="category" value="Entertainment"> Entertainment</label>
        </div>
        <button id="applyFiltersBtn" class="apply-btn">Search</button>
    </div>

    <div class="content-area">
        <div class="post-creation">
            <input type="text" id="postTitle" placeholder="The Title" class="input-field"><br>
            <textarea id="postContent" rows="4" placeholder="description ..." class="input-field"></textarea><br>
            
            <select id="categories" multiple class="input-field">
                <option value="Technology">Technology</option>
                <option value="Science">Science</option>
                <option value="Health">Health</option>
                <option value="Sports">Sports</option>
                <option value="Entertainment">Entertainment</option>
            </select><br>

            <button id="postBtn">Publish</button>
        </div>

        <div class="posts" id="postsSection"></div>
    </div>



    <div class="sidebar right-sidebar">
        <h3>Users</h3>
        <div id="onlineUsersList" class="users-list">
        </div>
    </div>

    
</div>
`;


function setupHomePage() {
    const home = document.querySelector("#home");
    const auth = document.querySelector("#auth");
    const header = document.querySelector("#header");


    auth.style.display = "none";
    header.style.display = "block";


    header.innerHTML = `
        <div class="header-container">
            <h1>Real Time Forum</h1>
            <button id="logoutBtn" class="logout-btn"></button>
        </div>
    `;

    auth.innerHTML = "";
    home.innerHTML = homeHtml;

    displayUsername();
}


function attachEventListeners() {
    document.querySelector("#applyFiltersBtn").addEventListener("click", FilterCat);
    document.querySelector("#allPostsBtn").addEventListener("click", fetchPosts);
    document.querySelector("#myPostsBtn").addEventListener("click", Myposts);
    document.getElementById("postBtn").addEventListener("click", creatingPost);

    document.getElementById("logoutBtn").addEventListener("click", handleLogout);
}



function establishWebSocketConnection() {
    socket = new WebSocket("ws://localhost:8080/ws");

    socket.addEventListener("open", handleWebSocketOpen);
    socket.addEventListener("message", handleWebSocketMessage);
    socket.addEventListener("error", handleWebSocketError);
    socket.addEventListener("close", handleWebSocketClose);
}

function handleWebSocketOpen() {
    console.log("WebSocket connection established");
    fetch(`${CONFIG.API_BASE_URL}${CONFIG.USERNAME_ENDPOINT}`, {
        method: "GET",
        headers: {
            "Authorization": getCookie("SessionToken")
        }
    })
        .then(res => res.json())
        .then(data => {
            // Store user ID globally for message comparison
            window.currentUserId = data.userId || "";
        })
        .catch(error => {
            console.error("Error fetching user data:", error);
        });

    const message = {
        user: getCookie("SessionToken"),
        message: "",
        active: true,
    };
    socket.send(JSON.stringify(message));
}


function handleWebSocketError(errorData) {
    console.error("WebSocket error:", errorData.error || errorData);
    if (errorData.error === "Message too long"){
        showNotification("Message too long, please shorten your message.");
        return;
    }

    if (errorData.error && (errorData.error.includes("Invalid or expired session token") ||
        errorData.error.includes("Unable to identify user"))) {
        
        document.cookie = "SessionToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
        document.querySelector("#home").innerHTML = "";
        document.querySelector("#header").innerHTML = "";
        document.querySelector("#auth").style.display = "block";
        showLogin();
        window.location.reload();
        socket.close();
    }
}


function handleWebSocketClose() {
    console.log("WebSocket connection closed");
}


function handleWebSocketMessage(event) {
    let data;
    if (!checkCookie){
        handleWebSocketError({ error: "Invalid or expired session token" });
        console.log("we are in handleWebSocketMessage")
        return;
    }
    try {
        data = JSON.parse(event.data);
    } catch (error) {
        console.error("Error parsing WebSocket message:", error);
        return;
    }
    console.log(data)
    if (data.error) {

        handleWebSocketError(data);
    } else if (typeof data === "string") {

        handleIncomingMessageNotification(data);
    } else if (data.Istyping !== undefined) {
        handleTypingIndicator(data);
    } else if (data.Display && data.Messages) {

        handleChatMessages(data);
    } else if (Array.isArray(data)) {

        handleUserListUpdate(data);
    }
}


function handleIncomingMessageNotification(senderName) {

    if (activeConversation && senderName !== activeConversation.Username) {
        closeCurrentConversation();
    }


    showNotification(`${senderName} sends you a message !!!`);
}


function handleTypingIndicator(data) {
    const existingTypingBubble = document.querySelector(".typing-bubble");

    if (data.Istyping) {

        if (existingTypingBubble) {
            existingTypingBubble.remove();
        }


        const container = document.querySelector(".right-sidebar");
        if (container) {
            const typingBubble = document.createElement("div");
            typingBubble.classList.add("typing-bubble");
            typingBubble.textContent = `${data.Sender} is typing...`;
            container.append(typingBubble);
            scrollToBottom();
        }
    } else {

        if (existingTypingBubble) {
            existingTypingBubble.remove();
        }
    }
}



function handleChatMessages(data) {
    const container = document.querySelector(".messages");
    if (!container) return;


    if (!validateMessagesForCurrentConversation(data.Messages)) {
        closeCurrentConversation();
        return;
    }


    const loadingIndicator = container.querySelector(".message-loading");
    if (loadingIndicator) {
        loadingIndicator.remove();
    }


    hasMoreMessages = data.HasMore;
    isLoadingMessages = false;


    if (data.Messages.length === 0 && currentOffset > 0) {
        return;
    }

    const displayMessages = prepareMessagesForDisplay(data.Messages);

    if (currentOffset > 0) {
        prependMessages(container, displayMessages);
    } else {
        replaceAllMessages(container, displayMessages);
    }


    setupMessageScrollListener(container);
}


function validateMessagesForCurrentConversation(messages) {
    if (!activeConversation || messages.length === 0) {
        return true;
    }
    const currentUserId = getCurrentUserId();

    return messages.some(msg => {
        const isFromActiveUser = msg.UserId === activeConversation.Id.toString();
        const isFromCurrentUser = msg.UserId === currentUserId;

        return isFromActiveUser || isFromCurrentUser;
    });
}


function prepareMessagesForDisplay(messages) {
    if (!Array.isArray(messages)) {
        return [];
    }
    return currentOffset === 0 ? messages.slice(-10) : messages;
}


function createMessageElement(msg) {
    const messageDiv = document.createElement("div");
    messageDiv.classList.add("message-bubble");

    const isMyMessage = (msg.UserId === getCurrentUserId());

    if (isMyMessage) {
        messageDiv.classList.add('message-outgoing');  
    } else {
        messageDiv.classList.add('message-incoming');  
    }
    messageDiv.innerHTML = `
        <div class="message-sender">${escapeHTML(msg.UserName)}</div>
        <div class="message-content">${escapeHTML(msg.Content)}</div>
        <div class="message-time">${formatTime(msg.Created_at)}</div>
    `;

    return messageDiv;
}


function prependMessages(container, messages) {
    const oldScrollHeight = container.scrollHeight;
    const oldScrollTop = container.scrollTop;

    const tempFragment = document.createDocumentFragment();
    messages.forEach((msg) => {
        tempFragment.appendChild(createMessageElement(msg));
    });

    if (container.firstChild) {
        container.insertBefore(tempFragment, container.firstChild);
    } else {
        container.appendChild(tempFragment);
    }


    const newScrollHeight = container.scrollHeight;
    container.scrollTop = oldScrollTop + (newScrollHeight - oldScrollHeight);
}


function replaceAllMessages(container, messages) {
    container.innerHTML = "";
    messages.forEach((msg) => {
        container.appendChild(createMessageElement(msg));
    });

    setTimeout(() => scrollToBottom(), 50);
}


function setupMessageScrollListener(container) {
    if (container.hasScrollListener) return;

    container.hasScrollListener = true;
    setTimeout(() => {
        container.addEventListener("scroll", () => {
            if (container.scrollTop < 50 && !isLoadingMessages && hasMoreMessages) {
                loadMoreMessages();
            }
        });
    }, 500);
}


function loadMoreMessages() {
    isLoadingMessages = true;
    const container = document.querySelector(".messages");

    const loadingIndicator = document.createElement("div");
    loadingIndicator.className = "message-loading";
    loadingIndicator.textContent = "Loading more messages...";
    container.prepend(loadingIndicator);

    currentOffset += 10;
    const loadMoreMessage = {
        user: getCookie("SessionToken"),
        display: true,
        to: activeConversation,
        offset: currentOffset
    };
    socket.send(JSON.stringify(loadMoreMessage));
}


function handleUserListUpdate(users) {
    const container = document.querySelector("#onlineUsersList");
    if (!container) return;


    container.innerHTML = "";


    const sortedUsers = sortUsersByActivity(users);


    sortedUsers.forEach((user) => {
        if (user.Session !== getCookie("SessionToken")) {
            createUserElement(user, container);
        }
    });
}


function sortUsersByActivity(users) {
    return users.sort((a, b) => {
        const dateA = new Date(a.ParsedDate);
        const dateB = new Date(b.ParsedDate);
        const isZeroA = dateA.getFullYear() === 1;
        const isZeroB = dateB.getFullYear() === 1;

        if (isZeroA && !isZeroB) return 1;
        if (!isZeroA && isZeroB) return -1;
        if (isZeroA && isZeroB) return 0;

        return dateB - dateA;
    });
}


function createUserElement(user, container) {
    const userDiv = document.createElement("div");
    userDiv.classList.add(`user-${user.Id}`);
    userDiv.innerText = escapeHTML(user.Username);
    container.append(userDiv);

    const clickHandler = () => startConversationWithUser(user);

    if (user.IsActive) {
        userDiv.classList.add("active");
        userDiv.addEventListener("click", clickHandler);
    } else {
        userDiv.classList.remove("active");
        userDiv.removeEventListener("click", clickHandler);
        if (user.Username) {
            userDiv.addEventListener("click", clickHandler);
        }
    }
}


function startConversationWithUser(user) {

    currentOffset = 0;
    activeConversation = user;
    isLoadingMessages = false;
    hasMoreMessages = true;


    setupChatInterface(user);
    requestInitialMessages(user);
}


function setupChatInterface(user) {
    const sidebar = document.querySelector(".right-sidebar");
    sidebar.innerHTML = `
        <button id="return-from-chat">X</button>
        <div class="messages">
            <div class="message-loading">Loading messages...</div>
        </div>
        <div class="making-text">
            <input type="text" id="mssg" placeholder="Message..." class="input-field"><br>
            <button id="mssgBtn-${user.Id}">Send</button>
        </div>
    `;

    document.querySelector("#return-from-chat").addEventListener("click", closeCurrentConversation);
    document.querySelector(`#mssgBtn-${user.Id}`).addEventListener("click", sendMessage);
    setupMessageInputHandlers(user);
}


function setupMessageInputHandlers(user) {
    const messageInput = document.querySelector("#mssg");

    messageInput.addEventListener("input", (e) => handleTypingInput(e, user));
    messageInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            stopTypingIndicator(user);
            sendMessage();
        }
    });
}


function handleTypingInput(e, user) {
    const value = e.target.value;

    clearTimeout(window.typingTimer);
    clearTimeout(window.typingRefreshTimer);

    if (value !== "") {
        if (!window.isCurrentlyTyping) {
            window.isCurrentlyTyping = true;
            sendTypingIndicator(user, true);
        }

        window.typingRefreshTimer = setTimeout(() => {
            sendTypingIndicator(user, true);
        }, 4000);

        window.typingTimer = setTimeout(() => {
            stopTypingIndicator(user);
        }, 2000);
    } else {
        stopTypingIndicator(user);
    }
}


function sendTypingIndicator(user, isTyping) {
    const message = {
        user: getCookie("SessionToken"),
        to: user,
        typing: isTyping,
        stopedtyping: !isTyping
    };
    socket.send(JSON.stringify(message));
}


function stopTypingIndicator(user) {
    window.isCurrentlyTyping = false;
    clearTimeout(window.typingRefreshTimer);
    sendTypingIndicator(user, false);
}


function requestInitialMessages(user) {
    const message = {
        user: getCookie("SessionToken"),
        display: true,
        to: user,
        one: true,
        offset: 0,
        limit: 10
    };
    socket.send(JSON.stringify(message));
}


function sendMessage() {
    if (!checkCookie()) {
        socket.close();
        document.querySelector("#home").innerHTML = "";
        document.querySelector("#auth").style.display = "inline";
        login();
        return;
    }

    const messageInput = document.querySelector("#mssg");
    const content = messageInput.value.trim();

    if (!content) return;

    messageInput.value = "";
    currentOffset = 0;

    const message = {
        user: getCookie("SessionToken"),
        message: content,
        active: true,
        to: activeConversation,
        offset: 0
    };
    socket.send(JSON.stringify(message));

    setTimeout(() => scrollToBottom(), 50);
}


function closeCurrentConversation() {
    const sidebar = document.querySelector(".right-sidebar");
    sidebar.innerHTML = `
        <h3>Forum Users</h3>
        <div id="onlineUsersList" class="users-list">
        </div>
    `;

    activeConversation = null;
    currentOffset = 0;

    const message = {
        user: getCookie("SessionToken"),
        message: "",
        active: true,
    };
    socket.send(JSON.stringify(message));
}

export function home() {

    setupHomePage();


    attachEventListeners();


    establishWebSocketConnection();


    fetchPosts();
}
export function closse() {
    if (socket) {
        socket.close();
    }
}
function getCurrentUserId() {
    // Store user ID globally when establishing WebSocket connection
    // This avoids using session token in message comparison
    return window.currentUserId || "";
}