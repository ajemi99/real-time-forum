export const homeHtml= /*html*/ `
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
        <button id="applyFiltersBtn" class="apply-btn">Apply Filters</button>
    </div>

    <div class="content-area">
        <div class="post-creation">
            <input type="text" id="postTitle" placeholder="Title" class="input-field"><br>
            <textarea id="postContent" rows="4" placeholder="Write something..." class="input-field"></textarea><br>
            
            <select id="categories" multiple class="input-field">
                <option value="Technology">Technology</option>
                <option value="Science">Science</option>
                <option value="Health">Health</option>
                <option value="Sports">Sports</option>
                <option value="Entertainment">Entertainment</option>
            </select><br>

            <button id="postBtn">Post</button>
        </div>

        <div class="posts" id="postsSection"></div>
    </div>



    <div class="sidebar right-sidebar">
        <h3>Forum Users</h3>
        <div id="onlineUsersList" class="users-list">
        </div>
    </div>

    
</div>
  `