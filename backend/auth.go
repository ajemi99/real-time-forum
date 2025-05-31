package forum

import (
	"encoding/json"
	"fmt"
	"html"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/gorilla/websocket"
)

var Connections = make(map[string]*connectedClients)

type connectedClients struct {
	Id       int
	Username string
	Session  string
	Conn     *websocket.Conn
}

type Clients struct {
	Id           int
	Username     string
	IscConnected bool
}

type LoginRequestData struct {
	Input    string `json:"input"`
	Password string `json:"password"`
}

type MessageData struct {
	User    string           `json:"user"`
	Message string           `json:"message"`
	Active  bool             `json:"active"`
	To      connectedClients `json:"to"`
}

type CommentRequestData struct {
	Id      int
	PostId  string `json:"post_id"`
	UserId  int
	User    string
	Session string `json:"session"`
	Content string `json:"content"`
	Date    time.Time
}

type PostRequestData struct {
	Id         int
	UserId     int
	User       string
	Date       string
	Content    string   `json:"content"`
	Title      string   `json:"title"`
	Categories []string `json:"categories"`
	Session    string   `json:"session"`
}

type RegisterRequestData struct {
	Cookie    string `json:"cookie"`
	Nickname  string `json:"nickname"`
	Age       int    `json:"age"`
	Gender    string `json:"gender"`
	FirstName string `json:"firstname"`
	Lastname  string `json:"lastname"`
	Email     string `json:"email"`
	Password  string `json:"password"`
}

func Register(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "Invalid request method"})
		return
	}

	var data RegisterRequestData
	err := json.NewDecoder(r.Body).Decode(&data)
	if data.Nickname == "" || data.Age < 18 || (strings.ToLower(data.Gender) != "male" && strings.ToLower(data.Gender) != "female") || !strings.Contains(data.Email, "@") || data.Password == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid credentials"})
		return
	}
	if data.Cookie != "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
		return
	}
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid JSON"})
		return
	}

	hashedpass, err := HashPassword(data.Password)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": fmt.Sprintf("%v", err)})
		return
	}

	if IsUserExist(data.Nickname, data.Email) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "email or username already taken"})
		return
	}

	err = InserUser(data, hashedpass)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": fmt.Sprintf("%v", err)})
		return
	}

	// Auto-login after successful registration
	expireT := time.Now().Add(1 * time.Hour)
	sessionToken, _ := GenerateSessionToken()
	http.SetCookie(w, &http.Cookie{
		Name:    "SessionToken",
		Value:   sessionToken,
		Expires: expireT,
	})

	insertToken(sessionToken, data.Email, expireT)
	_, username := GetUsernameAndId(sessionToken)

	response := map[string]interface{}{
		"message":  "Received successfully",
		"status":   200,
		"username": username,
	}

	writeJSON(w, http.StatusOK, response)
}

func Login(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Invalid request method", http.StatusMethodNotAllowed)
		return
	}

	var data LoginRequestData
	err := json.NewDecoder(r.Body).Decode(&data)
	if err != nil {
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}

	HashPassword, err := GetHashedPass(data.Input)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": fmt.Sprintf("%v", err)})
		return
	}

	if !ComparePassAndHashedPass(HashPassword, data.Password) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "wrong password"})
		return
	}

	expireT := time.Now().Add(24 * time.Hour)
	sessionToken, _ := GenerateSessionToken()
	http.SetCookie(w, &http.Cookie{
		Name:    "SessionToken",
		Value:   sessionToken,
		Expires: expireT,
	})

	insertToken(sessionToken, data.Input, expireT)
	_, username := GetUsernameAndId(sessionToken)

	response := map[string]string{
		"message":  "Received successfully",
		"status":   "200",
		"username": username,
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func Logout(w http.ResponseWriter, r *http.Request) {
	token, err := r.Cookie("SessionToken")
	if err != nil || token == nil {
		// No session token found, just clear any potential cookie and return
		http.SetCookie(w, &http.Cookie{
			Name:    "SessionToken",
			Value:   "",
			Expires: time.Unix(0, 0),
		})
		return
	}

	Removesesionid(token.Value)
	http.SetCookie(w, &http.Cookie{
		Name:    "SessionToken",
		Value:   "",
		Expires: time.Unix(0, 0),
	})
	var conn *websocket.Conn

	for k, v := range wsConnections {
		if v == token.Value {
			conn = k
		}
	}

	delete(wsConnections, conn)
	BroadcastAllUsers()
}

func Getallposts(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "Invalid request method"})
		return
	}
	var data PostRequestData

	allposts := insertPost(data, false)
	response := map[string]interface{}{
		"data":   allposts,
		"status": 200,
	}
	writeJSON(w, http.StatusOK, response)
}

func Post(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "Invalid request method"})
		return
	}
	var data PostRequestData
	err := json.NewDecoder(r.Body).Decode(&data)
	if err != nil {
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}

	data.UserId, data.User = GetUsernameAndId(data.Session)
	data.Content = html.EscapeString(data.Content)
	data.Title = html.EscapeString(data.Title)

	allposts := insertPost(data, true)
	// if len(allposts)==0 {
	// 	return
	// }

	response := map[string]interface{}{
		"data":   allposts,
		"status": 200,
	}
	writeJSON(w, http.StatusOK, response)
}

func Comment(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "Invalid request method"})
		return
	}

	var data CommentRequestData
	err := json.NewDecoder(r.Body).Decode(&data)
	if err != nil {
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}
	idd := 0
	er := Db.QueryRow(`SELECT id FROM posts WHERE id = ?`, (data.PostId)).Scan(&idd)
	if er != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Bad Request"})
		return
	}

	data.Date = time.Now()
	data.UserId, data.User = GetUsernameAndId(data.Session)
	data.Content = html.EscapeString(data.Content)
	InsertComment(data)

	response := map[string]interface{}{
		"status": 200,
	}
	writeJSON(w, http.StatusOK, response)
}

func AllComments(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "Invalid request method"})
		return
	}
	body, _ := io.ReadAll(r.Body)

	comments := getAllComments(string(body))

	response := map[string]any{
		"data": comments,
	}

	writeJSON(w, http.StatusOK, response)
}
