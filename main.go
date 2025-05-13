package main

import (
	"errors"
	"fmt"
	forum "mojebbari/backend"
	"log"
	"net/http"
	"os"
	"text/template"
)

func main() {
	db, err := forum.Database()
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error for creating database : %v", err)
		return
	}

	defer db.Close()

	http.HandleFunc("/", Root)
	http.HandleFunc("/static/", ServeStaticFiles)
	http.HandleFunc("/ws", forum.WsHandler)
	http.Handle("/cookie", AuthMiddleware(http.HandlerFunc(forum.CheckCookie)))
	http.HandleFunc("/register", forum.Register)
	http.HandleFunc("/logout", (forum.Logout))
	http.HandleFunc("/login", forum.Login)
	http.Handle("/post", AuthMiddleware(http.HandlerFunc(forum.Post)))
	http.Handle("/getallposts", AuthMiddleware(http.HandlerFunc(forum.Getallposts)))
	http.Handle("/comment", AuthMiddleware(http.HandlerFunc(forum.Comment)))
	http.Handle("/getcomments", AuthMiddleware(http.HandlerFunc(forum.AllComments)))
	http.Handle("/filter", AuthMiddleware(http.HandlerFunc(forum.Filter)))
	http.Handle("/my-posts", AuthMiddleware(http.HandlerFunc(forum.Myposts)))
	http.HandleFunc("/username", Username)

	fmt.Println("http://localhost:8080")
	 err = http.ListenAndServe(":8080", nil)
	 if err != nil {
		log.Fatal("ERROR strtin the server")
	 }
}
func Username(w http.ResponseWriter, r *http.Request) {
    authHeader := r.Header.Get("Authorization")
    if authHeader == "" {
        http.Error(w, "Missing Authorization header", http.StatusUnauthorized)
        return
    }

    _, username := forum.GetUsernameAndId(authHeader)
    if username == "" {
        http.Error(w, "Invalid session token", http.StatusUnauthorized)
        return
    }

    w.Header().Set("Content-Type", "application/json")
    fmt.Fprintf(w, `{"username":"%s"}`, username)
}
func Root(w http.ResponseWriter, r *http.Request) {
	root, err := template.ParseFiles("static/index.html")
	if err != nil {
		http.Error(w, "internal server error", 500)
		return
	}
	root.Execute(w, nil)
}

func ServeStaticFiles(w http.ResponseWriter, r *http.Request) {
	fs := http.StripPrefix("/static/", http.FileServer(http.Dir("static")))
	fs.ServeHTTP(w, r)
}

func AuthMiddleware(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        // Try to get the session token cookie
        tokenCookie, err := r.Cookie("SessionToken")
        if err != nil {
            if errors.Is(err, http.ErrNoCookie) {
                http.Error(w, "Missing Authorization token", http.StatusUnauthorized)
                return
            }
            http.Error(w, "Failed to retrieve token", http.StatusBadRequest)
            return
        }

        token := tokenCookie.Value

        // Optional debug log
        if token == "" {
            fmt.Println("Empty token received")
            http.Error(w, "Missing Authorization token", http.StatusUnauthorized)
            return
        }

        // Validate the token (you need to define this function)
        if !forum.ValidToken(token) {
            http.Error(w, "Invalid token", http.StatusForbidden)
            return
        }

        // Token is valid — proceed to the next handler
        next.ServeHTTP(w, r)
    })
}
