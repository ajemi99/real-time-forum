import { displayErorr } from "./helpers.js"
import { formatTime } from "./helpers.js"
import { getCookie, checkCookie } from "./main.js";
import { closse, home } from "./home.js";
import { login } from "./auth.js";

let posts;

export function displayPosts(response) {
  posts = response.data;
  const container = document.querySelector("#postsSection");
  container.innerHTML = ""
  if (!posts) {
    container.innerHTML = `
      <p> There is No posts With this Categoris Yet!! </p<
    `
    return
  }
  Array.from(posts).forEach((post) => {
    const div = document.createElement("div");
    container.append(div);
    div.classList.add(`post-${post.Id}`);
    div.innerHTML = /*html*/`
            <h2 class="post-title">${escapeHTML(post.title)}</h2>
            
            <div class="post-info">
                <span class="post-username">Posted by: <strong>${post.User}</strong></span>
                <span class="post-date">| Date: ${formatTime(post.Date)}</span>
            </div>
    
            <p class="post-content">
            ${escapeHTML(post.content)}
            </p>
    
            <div class="post-categories">
                <strong>Categories:</strong>
                <span class="category">${post.categories}</span>
            </div>
    
            <div class="post-actions">
                <button class=comment-btn-${post.Id}>💬 Comment</button>
            </div>
        `;

    document.querySelector(`.comment-btn-${post.Id}`).addEventListener("click", comment);
  });
}


export function fetchPosts() {

  // if(!checkCookie()){
  //                 console.log("object");
  //                 document.querySelector("#home").innerHTML = ""
  //                 document.querySelector("#auth").style.display = "inline"
  //                 login()
  //                 return
  //               }

  fetch("http://localhost:8080/getallposts", {
    method: "POST",
  })
    .then((r) => r.json())
    .then((response) => {
      displayPosts(response)
    });
}


export function creatingPost() {
  // if (!checkCookie()) {
  //   console.log("object");
  //   document.querySelector("#home").innerHTML = ""
  //   document.querySelector("#auth").style.display = "inline"
  //   login()
  //   return
  // }
  const Post = {
    content: document.getElementById("postContent").value,
    title: document.getElementById("postTitle").value,
    categories: Array.from(
      document.getElementById("categories").selectedOptions
    ).map((option) => option.value),
    session: getCookie("SessionToken"),
  };

  const errormssg = document.querySelector("#error-mmssg");
  if (errormssg) {
    errormssg.remove();
  }
  if (!Post.content) {
    document.getElementById("postTitle").value = "";
    displayErorr("you should write something");
    return;
  }
  if (!Post.title) {
    document.getElementById("postContent").value = "";
    displayErorr("write a title!!");
    return;
  }
  if (Post.categories.length < 1) {
    displayErorr("you should at least choose one categorie!!");
    return;
  }

  fetch("http://localhost:8080/post", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(Post),
  })
    .then((response) => {
      if (!response.ok) {
        // Throwing here will go to .catch()
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      return response.json();
    })
    .then((r) => {
      posts = r.data;
      home();
    })
    .catch((error) => {
      console.error("Fetch error:", error.message);
      closse()
      document.querySelector("#header").innerHTML = ""
      document.querySelector("#home").innerHTML = ""
      document.querySelector("#auth").style.display = "inline"
      login()
    });

  ;
}

export async function displayComments(postid) {
  const comments = document.querySelector(".comments");
  comments.innerHTML = "";
  let response = await fetch("http://localhost:8080/getcomments", {
    method: "POST",
    headers: {
      "Content-Type": "plain/text",
    },
    body: postid,
  })

  if (!response.ok) {
    // document.querySelector("#header").innerHTML = ""
    // document.querySelector("#home").innerHTML = ""
    // document.querySelector("#auth").style.display = "inline"
    // closse()
    // login()
    // return
    console.log('error fetching data');
  }

  let data = await response.json();
  let container = document.querySelector(".comments");

  data.data.forEach((comment) => {
    const ccont = document.createElement("div");
    container.append(ccont);
    ccont.classList.add(`comment-${comment.Id}`);
    ccont.innerHTML = /*html*/`
            <p class="user">${comment.User}</p>
            <p class="time">${formatTime(comment.Date)}</p>
            <p>${escapeHTML(comment.content)}</p>
            `;
  });
}

const comment = (e) => {
  // if(!checkCookie()){
  //   console.log("object");
  //   document.querySelector("#home").innerHTML = ""
  //   document.querySelector("#auth").style.display = "inline"
  //   login()
  //   return
  // }
  const btn = e.target;
  let postid = btn.parentNode.parentNode.classList.value;
  postid = postid.slice(5);
  const container = document.querySelector(".main-container");
  container.innerHTML = "";
  container.innerHTML = /*html*/`
      <div class="create-comment">
          <h2>Leave a Comment</h2>
          <textarea id="comment-content" name="comment" rows="4" required></textarea>
          <button class="comment-submit" type="submit">Submit</button>
          <button class="return" type="submit">return</button>
      </div>

      <div class="comments">
      </div>
      `;

  document.querySelector(".return").addEventListener("click", (e) => {
    home();
  });

  displayComments(postid);

  document.querySelector(".comment-submit").addEventListener("click", (e) => {
    const content = document.querySelector("#comment-content");
    const commentData = {
      session: getCookie("SessionToken"),
      content: content.value,
      post_id: postid,
    };
    document.querySelector("#comment-content").value = "";
    const errormssg = document.querySelector("#error-mmssg");
    if (errormssg) {
      errormssg.remove();
    }
    if (!commentData.content) {
      const e = document.createElement("p");
      e.textContent = "you should write something!";
      e.id = "error-mmssg";
      e.style.color = "red";
      document.querySelector(".create-comment").appendChild(e);
      return;
    }
    fetch("http://localhost:8080/comment", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commentData),
    }).then((r) => {
      if (r.ok) {
        displayComments(postid);
      }
    });
  });
};

export const Myposts = (e) => {
  // if(!checkCookie()){
  //   console.log("object");
  //   document.querySelector("#home").innerHTML = ""
  //   document.querySelector("#auth").style.display = "inline"
  //   login()
  //   return
  // }
  fetch("http://localhost:8080/my-posts", {
    method: "POST",
    headers: {
      "Content-Type": "text/plain",
    },
    body: getCookie("SessionToken")
  })
    .then((response) => {
      if (response.status == 401 || response.status == 403) {
        document.querySelector("#header").innerHTML = ""
        document.querySelector("#home").innerHTML = ""
        document.querySelector("#auth").style.display = "inline"
        login()
        closse()
        return
      }
      return response.json()
    })
    .then((data) => {
      displayPosts(data)
    })
    .catch((error) => {
      console.error("Error:", error);
    })
}

export const FilterCat = (e) => {

  // if(!checkCookie()){
  //               console.log("object");
  //               document.querySelector("#home").innerHTML = ""
  //               document.querySelector("#auth").style.display = "inline"
  //               login()
  //               return
  //             }
  const checkedCategories = [];
  const checkboxes = document.querySelectorAll(
    'input[name="category"]:checked'
  );

  checkboxes.forEach((checkbox) => {
    checkedCategories.push(checkbox.value);
  });

  fetch("http://localhost:8080/filter", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      categories: checkedCategories,
    }),
  })
    .then((response) => {
      if (response.status == 401 || response.status == 403) {
        document.querySelector("#header").innerHTML = ""
        document.querySelector("#home").innerHTML = ""
        closse()
        document.querySelector("#auth").style.display = "inline"
        login()
        return
      }
      return response.json()
    })
    .then((data) => {
      console.log(data);
      displayPosts(data)
    })
    .catch((error) => {
      console.error("Error:", error);
    })
}


function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, function (char) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[char];
  });
}