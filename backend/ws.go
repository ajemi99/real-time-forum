package forum

import (
	"encoding/json"
	"net/http"
	"sync"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

type ConnData struct {
	Id           int    `json:"Id"`
	Session      string `json:"user"`
	Display      bool
	Conn         *websocket.Conn
	Message      string `json:"message"`
	To           To
	One          bool `json:"one"`
	Offset       int  `json:"offset"`
	Typing       bool `json:"typing"`
	StopedTyping bool `json:"stopedtyping"`
}
type To struct {
	Id       int    `json:"Id"`
	Session  string `json:"Session"`
	Username string `json:"Username"`
}

var (
	wsConnections = make(map[*websocket.Conn]string)
	connMutex     = sync.RWMutex{} // Protects wsConnections map
	writeMutex    = sync.Mutex{}   // Protects WebSocket writes
)

// safeWriteJSON safely writes JSON to a WebSocket connection
func safeWriteJSON(conn *websocket.Conn, data interface{}) error {
	writeMutex.Lock()
	defer writeMutex.Unlock()
	return conn.WriteJSON(data)
}

func WsHandler(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	defer func() {
		Closeconn(conn)
		BroadcastAllUsers()
	}()

	for {
		_, msg, err := conn.ReadMessage()
		if err != nil {
			break
		}
		var data ConnData
		er := json.Unmarshal(msg, &data)
		if er != nil {
			continue
		}

		// Validate session token before processing any data
		if !ValidToken(data.Session) {
			// Send error message and close connection for invalid token
			safeWriteJSON(conn, map[string]string{"error": "Invalid or expired session token"})
			conn.Close()
			break
		}

		id, username := GetUsernameAndId(data.Session)
		data.Id = id

		// Double-check that we got valid user data
		if data.Id == 0 || username == "" {
			safeWriteJSON(conn, map[string]string{"error": "Unable to identify user"})
			conn.Close()
			break
		}

		connMutex.Lock()
		wsConnections[conn] = data.Session
		connMutex.Unlock()

		offset := data.Offset
		if data.Typing {
			BroadcastTyping(data.To.Session, data.Typing, data.Session)
		} else if data.StopedTyping {
			BroadcastTyping(data.To.Session, data.Typing, data.Session)
		} else if data.One {
			conv_id := Conversations(data.Id, data.To.Id)
			BrodcastToOne(conn, conv_id, offset)
		} else if data.Display {
			conv_id := Conversations(data.Id, data.To.Id)
			BrodcastToOne(conn, conv_id, offset)

		}

		if data.Message == "" {
			if offset == 0 {
				BroadcastAllUsers()
			}
		} else {
			conv_id := Conversations(data.Id, data.To.Id)
			insertMssg(conv_id, data.Id, data.Message)
			BroadcastMssgs(data.Session, data.To.Session, conv_id, 0)
			Notification(data.Session, data.To.Session)
		}
	}
}

func Notification(sender, receiver string) {
	_, Sender_username := GetUsernameAndId(sender)
	conns := []*websocket.Conn{}

	connMutex.RLock()
	for ws, session := range wsConnections {
		if session == receiver {
			conns = append(conns, ws)
		}
		if len(conns) == 1 {
			break
		}
	}
	connMutex.RUnlock()

	for _, conn := range conns {
		data := Sender_username
		safeWriteJSON(conn, string(data))
	}
}

type typing struct {
	Istyping bool
	Sender   string
}

func BroadcastTyping(session string, typ bool, ses string) {
	_, username := GetUsernameAndId(ses)

	connMutex.RLock()
	for conn, s := range wsConnections {
		if s == session {
			data := typing{
				Istyping: typ,
				Sender:   username,
			}
			connMutex.RUnlock()
			safeWriteJSON(conn, data)
			connMutex.RLock()
		}
	}
	connMutex.RUnlock()
}

var firstMessageSent = make(map[*websocket.Conn]map[int]bool)

func BrodcastToOne(conn *websocket.Conn, convId int, offset int) {
	if firstMessageSent[conn] == nil {
		firstMessageSent[conn] = make(map[int]bool)
	}

	limit := 10
	messages := getAllmessages(convId, limit, offset)
	for i, m := range messages {
		messages[i].Session = getsession(m.SenderId)
	}

	first := !firstMessageSent[conn][convId]
	if first {
		firstMessageSent[conn][convId] = true
	}

	data := Response{
		Messages: messages,
		Display:  true,
		HasMore:  len(messages) == limit,
		First:    first,
	}
	safeWriteJSON(conn, data)
}

func Closeconn(conn *websocket.Conn) {
	conn.Close()
	connMutex.Lock()
	delete(wsConnections, conn)
	connMutex.Unlock()
}

type Response struct {
	Messages []Message
	Display  bool
	HasMore  bool
	First    bool
}

func BroadcastMssgs(sess1, sess2 string, convId int, offset int) {
	limit := 10
	conns := []*websocket.Conn{}

	connMutex.RLock()
	for ws, session := range wsConnections {
		if session == sess1 || session == sess2 {
			conns = append(conns, ws)
		}
		if len(conns) == 2 {
			break
		}
	}
	connMutex.RUnlock()

	messages := getAllmessages(convId, limit, offset)
	for i, m := range messages {
		messages[i].Session = getsession(m.SenderId)
	}
	for _, conn := range conns {
		data := Response{
			Messages: messages,
			Display:  true,
			HasMore:  len(messages) == limit,
		}
		safeWriteJSON(conn, data)
	}
}

func BroadcastAllUsers() {
	allusers := getAllUsers()
	sortUsersByAlphabeticNames(allusers)
	for _, user := range allusers {
		users := getAllUsersWithMssgs(user.Id)

		connMutex.RLock()
		for i, u := range users {
			for _, session := range wsConnections {
				if u.Session == session {
					users[i].IsActive = true
				}
			}
		}

		for conn, session := range wsConnections {
			if session == user.Session {
				connMutex.RUnlock()
				safeWriteJSON(conn, users)
				connMutex.RLock()
			}
		}
		connMutex.RUnlock()
	}
}

func toLower(b byte) byte {
	if b >= 'A' && b <= 'Z' {
		return b + 32
	}
	return b
}

func lessIgnoreCase(a, b string) bool {
	minLen := len(a)
	if len(b) < minLen {
		minLen = len(b)
	}
	for i := 0; i < minLen; i++ {
		ra := toLower(a[i])
		rb := toLower(b[i])
		if ra < rb {
			return true
		} else if ra > rb {
			return false
		}
	}
	return len(a) < len(b)
}

func sortUsersByAlphabeticNames(users []User) []User {
	n := len(users)
	for i := 0; i < n-1; i++ {
		for j := 0; j < n-i-1; j++ {
			if !lessIgnoreCase(users[j].Username, users[j+1].Username) {
				users[j], users[j+1] = users[j+1], users[j]
			}
		}
	}
	return users
}
