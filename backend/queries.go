package forum

import (
	"database/sql"
	"fmt"
	"html"
	"log"
	"strings"
	"time"
)

func IsUserExist(nickname, email string) bool {
	var count int
	query := `SELECT COUNT(*) FROM users WHERE nickname = ? OR email = ?`
	err := Db.QueryRow(query, nickname, email).Scan(&count)
	if err != nil {
		return false
	}
	return count > 0
}

func InserUser(data RegisterRequestData, password string) error {
	statement, err := Db.Prepare(`INSERT INTO users (nickname,age, gender, firstname, lastname, email, password) values (?,?,?,?,?,?,?)`)
	if err != nil {
		return err
	}
	_, err = statement.Exec(data.Nickname, data.Age, data.Gender, data.FirstName, data.Lastname, data.Email, password)
	if err != nil {
		return err
	}
	return nil
}

func getEmailusingnickName(nickname string) string {
	var email string
	query := `SELECT email FROM users WHERE nickname = ?`
	_ = Db.QueryRow(query, nickname).Scan(&email)
	return email
}

func GetHashedPass(email string) (string, error) {
	var pass string
	if !strings.Contains(email, "@") {
		email = getEmailusingnickName(email)
	}

	query := `SELECT password FROM users WHERE email = ?`
	err := Db.QueryRow(query, email).Scan(&pass)
	if err != nil {
		if err == sql.ErrNoRows {
			return "", fmt.Errorf("no user found with email %s", email)
		}
		return "", fmt.Errorf("error retrieving hashed password: %w", err)
	}
	return pass, nil
}

func insertToken(sessionToken, email string, expiry time.Time) error {
	var query string
	if strings.Contains(email, "@") {
		query = `select id from users where email = ?`
	} else {
		query = `select id from users where nickname = ?`
	}

	var id int
	err := Db.QueryRow(query, email).Scan(&id)
	if err != nil {
		return err
	}

	alreadyHaveToken(id)
	statement, er := Db.Prepare(`INSERT INTO sessions (sessionToken, user_id, expiry) values (?,?,?)`)
	if er != nil {
		return er
	}
	_, er = statement.Exec(sessionToken, id, expiry)
	if er != nil {
		return er
	}
	return nil
}

func alreadyHaveToken(id int) {
	var expire time.Time
	query := `select expiry from sessions where user_id = ?`
	Db.QueryRow(query, id).Scan(&expire)

	if !expire.IsZero() {
		query := `DELETE FROM sessions WHERE expiry = ?`
		Db.Exec(query, expire)

	}
}

func ValidToken(token string) bool {
	var expire time.Time
	query := `select expiry from sessions where sessionToken = ?`
	err := Db.QueryRow(query, token).Scan(&expire)
	if err != nil {
		return false
	}
	return !expire.Before(time.Now())
}

func Removesesionid(sessionToke string) {
	query := `DELETE FROM sessions WHERE sessionToken = ?`
	Db.Exec(query, sessionToke)
}

func GetUsernameAndId(session string) (int, string) {
	var id int
	var username string

	// First validate that the session token is valid and not expired
	if !ValidToken(session) {
		return 0, ""
	}

	// Get user ID from sessions table
	query := `select user_id from sessions where sessionToken = ?`
	err := Db.QueryRow(query, session).Scan(&id)
	if err != nil {
		return 0, ""
	}

	// Get username from users table
	queryy := `select nickname from users where id = ?`
	err = Db.QueryRow(queryy, id).Scan(&username)
	if err != nil {
		return 0, ""
	}

	return id, username
}

func insertPost(post PostRequestData, insert bool) []PostRequestData {
	var posts []PostRequestData
	if insert {
		statement, _ := Db.Prepare(`INSERT INTO posts (user, user_id, title, content, categories, created_at) values (?,?,?,?,?,?)`)
		_, _ = statement.Exec(post.User, post.UserId, post.Title, post.Content, strings.Join(post.Categories, " "), time.Now())
	}

	s, _ := Db.Prepare(`SELECT * FROM posts ORDER BY created_at DESC`)
	defer s.Close()

	rows, _ := s.Query()
	for rows.Next() {
		var post PostRequestData
		var cat string
		_ = rows.Scan(&post.Id, &post.User, &post.UserId, &post.Title, &post.Content, &cat, &post.Date)
		post.Categories = strings.Split(cat, " ")
		post.Content = html.UnescapeString(post.Content)
		post.Title = html.UnescapeString(post.Title)

		posts = append(posts, post)
	}
	return posts
}

func InsertComment(data CommentRequestData) {
	statement, _ := Db.Prepare(`INSERT INTO comments (post_id, user_id, user, content, created_at) values (?,?,?,?,?)`)
	statement.Exec(data.PostId, data.UserId, data.User, data.Content, data.Date)
}

func getAllComments(postID string) []CommentRequestData {
	var comments []CommentRequestData
	s, _ := Db.Prepare(`SELECT * FROM comments WHERE post_id = ? ORDER BY created_at DESC`)

	defer s.Close()

	rows, _ := s.Query(postID)

	for rows.Next() {
		var comment CommentRequestData
		_ = rows.Scan(&comment.Id, &comment.PostId, &comment.UserId, &comment.User, &comment.Content, &comment.Date)
		comment.Content = html.UnescapeString(comment.Content)

		comments = append(comments, comment)
	}
	return comments
}

type User struct {
	IsActive   bool
	Id         int
	Username   string
	Session    string
	LastMssg   string
	ParsedDate time.Time
}

func getAllUsers() []User {
	s, err := Db.Prepare(`SELECT id, nickname FROM users ORDER BY nickname COLLATE NOCASE ASC`)
	    if err != nil {
        fmt.Println("Erreur Prepare:", err)
        return nil
    }
	rows, err := s.Query()
	 if err != nil {
        fmt.Println("Erreur Query:", err)
        return nil
    }

	defer rows.Close()
	var user User
	var users []User

	for rows.Next() {
		var session string
		err := rows.Scan(&user.Id, &user.Username)
		     if err != nil {
            fmt.Println("Erreur Scan:", err)
            continue
        }
		query := (`SELECT sessionToken FROM sessions WHERE user_id =?`)
		Db.QueryRow(query, user.Id).Scan(&session)
		user.Session = session
		users = append(users, user)
	}
	return users
}

func getAllUsersWithMssgs(id int) []User {
	s, _ := Db.Prepare(`SELECT id, nickname FROM users ORDER BY nickname COLLATE NOCASE ASC`)
	rows, _ := s.Query()

	defer rows.Close()
	var user User
	var users []User

	for rows.Next() {
		var session string
		_ = rows.Scan(&user.Id, &user.Username)
		query := (`SELECT sessionToken FROM sessions WHERE user_id =?`)
		Db.QueryRow(query, user.Id).Scan(&session)
		user.Session = session
		// conv := Conversations(id, user.Id)
		convId := Conversations(id, user.Id)
		if convId != 0 {
			lastmssg := getlastMssgOfaConv(convId)
			user.ParsedDate, _ = time.Parse(time.RFC3339Nano, lastmssg)
		}

		// if convId != nil {
		// 	lastmssg := getlastMssgOfaConv(convId)
		// }
		// user.Date = lastmssg
		users = append(users, user)
	}
	return users
}

func getlastMssgOfaConv(id int) string {
	var created_at string
	query := `
	SELECT created_at
	FROM messages
	WHERE conversation_id = ?
	ORDER BY created_at DESC
	LIMIT 1;
	`
	err := Db.QueryRow(query, id).Scan(&created_at)
	if err != nil {
		// fmt.Println(err)
	}
	return created_at
}

type Convs struct {
	ConvId       int
	UserReceiver int
}

func getConv(id int) []Convs {
	query := `
	SELECT id, user2_id AS other_user_id
	FROM conversations
	WHERE user1_id = ?
	UNION ALL
	SELECT id, user1_id AS other_user_id
	FROM conversations
	WHERE user2_id = ?
	`

	rows, _ := Db.Query(query, id, id)

	var cooonvs []Convs
	for rows.Next() {
		var conv Convs
		_ = rows.Scan(&conv.ConvId, &conv.UserReceiver)

		// _,mssg.UserName = getUsernameAndId(mssg.Session)
		cooonvs = append(cooonvs, conv)

	}
	return cooonvs
}

func Conversations(id1, id2 int) int {
	var id int
	query := `
	SELECT id
	FROM conversations
	WHERE (user1_id = ? AND user2_id = ?)
	   OR (user1_id = ? AND user2_id = ?)
`
	row := Db.QueryRow(query, id1, id2, id2, id1)
	err := row.Scan(&id)
	if err != nil {
		if err == sql.ErrNoRows {
			statement, err := Db.Prepare(`INSERT INTO conversations (user1_id, user2_id) values (?,?)`)
			if err != nil {
				log.Println("Db.Prepare failed:", err)
				return 0
			}
			res, err := statement.Exec(id1, id2)
			if err != nil {
				log.Println("Exec failed:", err)
				return 0
			}
			last, err := res.LastInsertId()
			if err != nil {
				log.Println("LastInsertId failed:", err)
				return 0
			}
			return int(last)
		} else {
			log.Println("QueryRow.Scan failed:", err)
			return 0
		}
	}
	return id
}

func insertMssg(convId int, senderid int, message string) {
	statement, _ := Db.Prepare(`INSERT INTO messages (conversation_id, sender_id, message, created_at) values (?,?,?,?)`)
	statement.Exec(convId, senderid, message, time.Now())
}

type Message struct {
	SenderId   string
	Content    string
	Session    string
	Created_at string
	UserName   string
}

func getsession(id string) string {
	var session string
	query := `select sessionToken from sessions where user_id = ?`
	_ = Db.QueryRow(query, id).Scan(&session)

	return session
}

func getAllmessages(convId int, limit int, offset int) []Message {
	query := `SELECT sender_id, message, created_at FROM messages 
              WHERE conversation_id = ? 
              ORDER BY created_at DESC 
              LIMIT ? OFFSET ?`

	s, _ := Db.Prepare(query)
	defer s.Close()

	rows, _ := s.Query(convId, limit, offset)
	var mssgs []Message
	for rows.Next() {
		var mssg Message
		_ = rows.Scan(&mssg.SenderId, &mssg.Content, &mssg.Created_at)
		mssg.Session = getsession(mssg.SenderId)
		_, mssg.UserName = GetUsernameAndId(mssg.Session)
		mssgs = append(mssgs, mssg)
	}

	for i, j := 0, len(mssgs)-1; i < j; i, j = i+1, j-1 {
		mssgs[i], mssgs[j] = mssgs[j], mssgs[i]
	}
	return mssgs
}
