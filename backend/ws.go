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
		if len(data.Message) >= 700 {
			safeWriteJSON(conn, map[string]string{"error": "Message too long"})
			continue
		}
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
			BroadcastTyping(data.To.Id, data.Typing, data.Session)
		} else if data.StopedTyping {
			BroadcastTyping(data.To.Id, data.Typing, data.Session)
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
			BroadcastMssgs(data.Session, data.To.Id, conv_id, 0)
			Notification(data.Session, data.To.Id)
		}
	}
}

func Notification(senderSession string, receiverId int) {
	_, Sender_username := GetUsernameAndId(senderSession)
	conns := []*websocket.Conn{}

	connMutex.RLock()
	for ws, session := range wsConnections {
		// Find receiver's connection by user ID
		userId, _ := GetUsernameAndId(session)
		if userId == receiverId {
			conns = append(conns, ws)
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

func BroadcastTyping(receiverId int, typ bool, senderSession string) {
	_, username := GetUsernameAndId(senderSession)

	connMutex.RLock()
	for conn, session := range wsConnections {
		// Find receiver's connection by user ID
		userId, _ := GetUsernameAndId(session)
		if userId == receiverId {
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

func BroadcastMssgs(senderSession string, receiverId int, convId int, offset int) {
	limit := 10
	conns := []*websocket.Conn{}

	connMutex.RLock()
	for ws, session := range wsConnections {
		// Include sender's connection
		if session == senderSession {
			conns = append(conns, ws)
			continue
		}

		// Include receiver's connection by checking user ID
		userId, _ := GetUsernameAndId(session)
		if userId == receiverId {
			conns = append(conns, ws)
		}
	}
	connMutex.RUnlock()

	messages := getAllmessages(convId, limit, offset)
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
	// Create a map of active user IDs from current connections
	activeUserIds := make(map[int]bool)
	connMutex.RLock()
	for _, session := range wsConnections {
		userId, _ := GetUsernameAndId(session)
		if userId != 0 {
			activeUserIds[userId] = true
		}
	}
	connMutex.RUnlock()

	// Send user list to each connected user
	connMutex.RLock()
	for conn, session := range wsConnections {
		currentUserId, _ := GetUsernameAndId(session)
		if currentUserId == 0 {
			continue
		}

		users := getAllUsersWithMssgs(currentUserId)

		// Mark users as active based on current connections
		for i, u := range users {
			users[i].IsActive = activeUserIds[u.Id]
		}

		connMutex.RUnlock()
		safeWriteJSON(conn, users)
		connMutex.RLock()
	}
	connMutex.RUnlock()
}
