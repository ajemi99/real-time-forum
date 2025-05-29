import { login } from "./auth.js";
import { checkCookie, getCookie } from "./main.js";
import { formatTime, scrollToBottom } from "./helpers.js";
import { fetchPosts, creatingPost, Myposts, FilterCat } from "./posts.js";
let socket;

export function logout() {
    document.getElementById("home").innerHTML = "";
    const header = document.querySelector("#header");
    header.style.display = "none";
    header.innerHTML = "";
    document.getElementById("auth").style.display = "block";

    fetch("http://localhost:8080/logout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: getCookie("SessionToken"),
    });

    login();

  };
// Helper to escape HTML special characters
const homeHtml= /*html*/ `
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
  `
function escapeHTML(str) {
  return str.replace(/[&<>"']/g, function(tag) {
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

export function home() {
  fetch("http://localhost:8080/username", {
    method: "GET",
    headers: {
      "Authorization": getCookie("SessionToken")
    }
  })
    .then(res => res.json())
    .then(data => {
      const username = data.username;
      // Use the username here
      const btn = document.querySelector("#logoutBtn")
      btn.textContent=`logout from ${username}`
    });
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
  document.querySelector("#applyFiltersBtn").addEventListener("click", FilterCat);
  document.querySelector("#allPostsBtn").addEventListener("click", fetchPosts);
  document.querySelector("#myPostsBtn").addEventListener("click", Myposts);

 const logout = () => {
    document.getElementById("home").innerHTML = "";
    const header = document.querySelector("#header");
    header.style.display = "none";
    header.innerHTML = "";
    document.getElementById("auth").style.display = "block";

    fetch("http://localhost:8080/logout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: getCookie("SessionToken"),
    });

    login();

  };

  const wsConnection = () => {
    socket = new WebSocket("ws://localhost:8080/ws");

    let currentOffset = 0;
    let isLoadingMessages = false;
    let activeConversation = null;
    let hasMoreMessages = true;
    socket.addEventListener("open", () => {
      const message = {
        user: getCookie("SessionToken"),
        message: "",
        active: true,
      };
      socket.send(JSON.stringify(message));
    });

    document.getElementById("logoutBtn").addEventListener("click", () => logout(socket));

    socket.addEventListener("message", (event) => {
      let data = JSON.parse(event.data);
      
      // Handle error messages from server
      if (data.error) {
        console.error("WebSocket error:", data.error);
        if (data.error.includes("Invalid or expired session token") || data.error.includes("Unable to identify user")) {
          // Session token is invalid, redirect to login
          socket.close();
          document.cookie = "SessionToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
          document.querySelector("#home").innerHTML = "";
          document.querySelector("#auth").style.display = "block";
          login();
          return;
        }
      }
      
        if (typeof(data)=== "string"){
        
          // Check if we're in an active conversation and message is from someone else
          if (activeConversation && data !== activeConversation.Username) {
            // Auto-close current conversation when receiving message from someone else
            const bar = document.querySelector(".right-sidebar");
            if (bar && bar.querySelector("#return-from-chat")) {
              bar.innerHTML = `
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
          }
        
          const notification = document.createElement("div")
          notification.innerHTML=`${data} sends you a message !!!`
          notification.id = "notification"
          document.getElementById("header").append(notification)
          setTimeout(() => {
            notification.remove()
          }, 3000);
        }
      if (!Array.isArray(data)) {

        if (data.Istyping) {
          const tt = document.querySelector(".typing-bubble")
          if (tt) {
            tt.remove()
          }
          const cont = document.querySelector(".right-sidebar")
          const typingbubble = document.createElement("div")
          typingbubble.classList.add("typing-bubble")
          typingbubble.textContent = `${data.Sender} is typing...`
          cont.append(typingbubble)
          scrollToBottom()
        } else if (!data.Istyping) {
          const typingbubble = document.querySelector(".typing-bubble")
          if (typingbubble) {
            typingbubble.remove()
          }
        }
        if (data.Display && data.Messages) {
          const container = document.querySelector(".messages");
          if (!container) return;

          // Check if we have an active conversation and if the messages belong to it
          if (activeConversation && data.Messages.length > 0) {
            // Check if any message in this batch belongs to the current conversation
            const messagesBelongToCurrentConv = data.Messages.some(mssg => {
              const isFromActiveUser = mssg.Session === activeConversation.Session;
              const isFromCurrentUser = mssg.Session === getCookie("SessionToken");
              return isFromActiveUser || isFromCurrentUser;
            });
            
            // If messages don't belong to current conversation, close it and return to user list
            if (!messagesBelongToCurrentConv) {
              const bar = document.querySelector(".right-sidebar");
              if (bar && bar.querySelector("#return-from-chat")) {
                bar.innerHTML = `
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
              return;
            }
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

          let displayMessages = [];
          if (Array.isArray(data.Messages)) {

            if (currentOffset === 0) {
              displayMessages = data.Messages.slice(-10);
            } else {
              displayMessages = data.Messages;
            }
          }

          if (currentOffset > 0) {
            const oldScrollHeight = container.scrollHeight;
            const oldScrollTop = container.scrollTop;

            const tempFragment = document.createDocumentFragment();

            displayMessages.forEach((mssg) => {
              const msg = document.createElement("div");
              msg.classList.add("message-bubble");
              msg.classList.add(mssg.Session === getCookie("SessionToken") ? 'message-outgoing' : 'message-incoming');

              msg.innerHTML = `
                <div class="message-sender">${escapeHTML(mssg.UserName)}</div>
                <div class="message-content">${escapeHTML(mssg.Content)}</div>
                <div class="message-time">${formatTime(mssg.Created_at)}</div>
              `;

              tempFragment.appendChild(msg);
            });

            if (container.firstChild) {
              container.insertBefore(tempFragment, container.firstChild);
            } else {
              container.appendChild(tempFragment);
            }

            const newScrollHeight = container.scrollHeight;
            container.scrollTop = oldScrollTop + (newScrollHeight - oldScrollHeight);

          } else {
            container.innerHTML = "";

            displayMessages.forEach((mssg) => {
              const msg = document.createElement("div");
              msg.classList.add("message-bubble");
              msg.classList.add(mssg.Session === getCookie("SessionToken") ? 'message-outgoing' : 'message-incoming');

              msg.innerHTML = `
                <div class="message-sender">${escapeHTML(mssg.UserName)}</div>
                <div class="message-content">${escapeHTML(mssg.Content)}</div>
                <div class="message-time">${formatTime(mssg.Created_at)}</div>
              `;

              container.appendChild(msg);
            });

            setTimeout(() => {
              scrollToBottom();
            }, 50);
          }

          if (!container.hasScrollListener) {
            container.hasScrollListener = true;

            setTimeout(() => {
              let canLoadMore = true;

              container.addEventListener("scroll", () => {
                if (
                  container.scrollTop < 50 &&
                  !isLoadingMessages &&
                  canLoadMore &&
                  hasMoreMessages
                ) {

                  isLoadingMessages = true;

                  const loadingIndicator = document.createElement("div");
                  loadingIndicator.className = "message-loading";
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
              });
            }, 500);
          }
        }
      } else {
        // Handle user list update
        const container = document.querySelector("#onlineUsersList");
        if (container) {
          container.innerHTML = "";
        }

        const sorted = data.sort((a, b) => {
          const dateA = new Date(a.ParsedDate);
          const dateB = new Date(b.ParsedDate);

          const isZeroA = dateA.getFullYear() === 1;
          const isZeroB = dateB.getFullYear() === 1;

          if (isZeroA && !isZeroB) return 1;
          if (!isZeroA && isZeroB) return -1;
          if (isZeroA && isZeroB) return 0;

          return dateB - dateA;
        });

        Array.from(sorted).forEach((user) => {
          if (user.Session != getCookie("SessionToken")) {
            const div = document.createElement("div");
            div.classList.add(`user-${user.Id}`);
            div.innerText = escapeHTML(user.Username);
            if (container) {
              container.append(div);
            }

            const listenToclick = () => {
              // Reset messages and offsets when starting a new conversation
              currentOffset = 0;
              activeConversation = user;
              isLoadingMessages = false;
              hasMoreMessages = true; // Reset this when starting a new conversation

              const bar = document.querySelector(".right-sidebar");
              bar.innerHTML = "";
              bar.innerHTML = /*html*/`
                <button id="return-from-chat">X</button>
                <div class="messages">
                  <div class="message-loading">Loading messages...</div>
                </div>
                <div class="making-text">
                  <input type="text" id="mssg" placeholder="Message..." class="input-field"><br>
                  <button id="mssgBtn-${user.Id}">Send</button>
                </div>
              `;

              document.querySelector("#return-from-chat").addEventListener("click", () => {
                bar.innerHTML = `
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
              });

              const message = {
                user: getCookie("SessionToken"),
                display: true,
                to: user,
                one: true,
                offset: 0,
                limit: 10
              };
              socket.send(JSON.stringify(message));

              const startConv = () => {
                if (!checkCookie()) {
                  socket.close()
                  document.querySelector("#home").innerHTML = ""
                  document.querySelector("#auth").style.display = "inline"
                  login()
                  return
                }
                let content = document.querySelector("#mssg").value;
                if (!content.trim()) return;

                document.querySelector("#mssg").value = "";

                currentOffset = 0;

                const message = {
                  user: getCookie("SessionToken"),
                  message: content,
                  active: true,
                  to: user,
                  offset: 0
                };
                socket.send(JSON.stringify(message));

                setTimeout(() => {
                  scrollToBottom();
                }, 50);
              };


              document.querySelector(`#mssgBtn-${user.Id}`).addEventListener("click", startConv)


              document.querySelector("#mssg").addEventListener("input", (e) => {
                const val = e.target.value;
                
                // Clear any existing timers when user types
                clearTimeout(window.typingTimer);
                clearTimeout(window.typingRefreshTimer);
                
                if (val !== "") {
                  // If not already marked as typing, send typing indicator immediately
                  if (!window.isCurrentlyTyping) {
                    window.isCurrentlyTyping = true;
                    const mssg = {
                      user: getCookie("SessionToken"),
                      to: user,
                      typing: true,
                      stopedtyping: false
                    };
                    socket.send(JSON.stringify(mssg));
                  }
                  
                  // Set a refresh timer to keep the typing indicator alive during long typing sessions
                  window.typingRefreshTimer = setTimeout(() => {
                    const mssg = {
                      user: getCookie("SessionToken"),
                      to: user,
                      typing: true,
                      stopedtyping: false
                    };
                    socket.send(JSON.stringify(mssg));
                  }, 4000); // Refresh typing indicator every 4 seconds
                  
                  // Set timer to detect when user stops typing
                  window.typingTimer = setTimeout(() => {
                    window.isCurrentlyTyping = false;
                    // Clear the refresh timer when typing stops
                    clearTimeout(window.typingRefreshTimer);
                    
                    const mssg = {
                      user: getCookie("SessionToken"),
                      to: user,
                      typing: false,
                      stopedtyping: true
                    };
                    socket.send(JSON.stringify(mssg));
                  }, 2000); // Stop typing after 2 seconds of inactivity
                } else {
                  // If field is empty, immediately send stopped typing
                  window.isCurrentlyTyping = false;
                  const mssg = {
                    user: getCookie("SessionToken"),
                    to: user,
                    typing: false,
                    stopedtyping: true
                  };
                  socket.send(JSON.stringify(mssg));
                }
              });

              document.querySelector("#mssg").addEventListener("keypress", (e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();

                  let mssg = {
                    user: getCookie("SessionToken"),
                    to: user,
                    typing: false,
                    stopedtyping: true
                  }

                  socket.send(JSON.stringify(mssg));

                  startConv();
                }
              });
            };

            if (user.IsActive) {
              div.classList.add("active");
              div.addEventListener("click", listenToclick);
            } else {
              div.classList.remove("active");
              div.removeEventListener("click", listenToclick);
              if (user.Username) {
                div.addEventListener("click", listenToclick);
              }
            }
          }
        });
      }
    });
  };

  wsConnection();
  fetchPosts();

  document.getElementById("postBtn").addEventListener("click", creatingPost);
}
export function closse() {
  socket.close()
}