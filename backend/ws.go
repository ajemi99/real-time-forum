package forum

import (
	"encoding/json"
	"fmt"
	"net/http"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

type ConnData struct {
    Id      int    `json:"Id"`
    Session string `json:"user"`
    Display bool
    Conn    *websocket.Conn
    Message string `json:"message"`
    To      To
    One     bool `json:"one"`
    Offset  int  `json:"offset"` 
	Typing bool `json:"typing"`
	StopedTyping bool `json:"stopedtyping"`
}
type To struct {
	Id       int    `json:"Id"`
	Session  string `json:"Session"`
	Username string `json:"Username"`
}

var wsConnections = make(map[*websocket.Conn]string)


func WsHandler(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		fmt.Println("WebSocket upgrade error:", err)
		return
	}
	defer func ()  {
		
		Closeconn(conn)
		BroadcastAllUsers()

		} ()

	for {
		_, msg, err := conn.ReadMessage()
		if err != nil {
			break
		}
		var data ConnData
		if err := json.Unmarshal(msg, &data); err != nil {
			continue
		}
		data.Id, _ = getUsernameAndId(data.Session)
		wsConnections[conn] = data.Session
		
		offset := data.Offset
		if data.Typing {
			BroadcastTyping(data.To.Session,data.Typing,data.Session)
		}else if data.StopedTyping{
			BroadcastTyping(data.To.Session,data.Typing,data.Session)
		}else if data.One {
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
		}
	}
}

type typing struct {
	Istyping bool
	Sender string
}

func BroadcastTyping(session string,typ bool,ses string)  {
	_, username := getUsernameAndId(ses)
	for conn, s := range wsConnections {
		if s == session {
			data := typing{
				Istyping: typ,
				Sender: username,
			}
			fmt.Println(data)
			conn.WriteJSON(data)
		}
	}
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
    conn.WriteJSON(data)
}

func Closeconn(conn *websocket.Conn) {
	conn.Close()
	delete(wsConnections, conn)
}

type Response struct {
    Messages []Message
    Display  bool
    HasMore  bool 
	First bool
}

func BroadcastMssgs(sess1, sess2 string, convId int, offset int) {
    limit := 10
    conns := []*websocket.Conn{}
    for ws, session := range wsConnections {
        if session == sess1 || session == sess2 {
            conns = append(conns, ws)
        }
    }
    messages := getAllmessages(convId, limit, offset)
    for i, m := range messages {
        messages[i].Session = getsession(m.SenderId)
    }
    for _, conn := range conns {
        data := Response{
            Messages: messages,
            Display: true,
            HasMore: len(messages) == limit,
        }
        conn.WriteJSON(data)
    }
}

func BroadcastAllUsers() {
	allusers := getAllUsers()

	for _, user := range allusers {
		users := getAllUsersWithMssgs(user.Id)
		for i, u := range users {
			for _, session := range wsConnections {
				if u.Session == session {
					users[i].IsActive = true
				}
			}
		}
		fmt.Println(len(wsConnections))
		for conn, session := range wsConnections {
			if session == user.Session {
				conn.WriteJSON(users)
			}
		}

	}
}
