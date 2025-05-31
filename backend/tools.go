package forum

import (
	"encoding/json"
	"io"
	"net/http"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

func HashPassword(password string) (string, error) {
	result, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	return string(result), nil
}

func ComparePassAndHashedPass(hashedPassword, password string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(password))
	return err == nil
}

func GenerateSessionToken() (string, error) {
	token, err := uuid.NewRandom()
	if err != nil {
		return "", err
	}
	return token.String(), nil
}

func CheckCookie(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "Invalid request method"})
		return
	}
	body, err := io.ReadAll(r.Body)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Error reading body"})
		return
	}
	token := string(body)
	if !ValidToken(token) {

		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Error reading body"})
		return
	}
	response := map[string]interface{}{
		"message": "Received successfully",
		"status":  200,
	}
	writeJSON(w, http.StatusOK, response)
}

func writeJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

type FilterRequest struct {
	Categories []string `json:"categories"`
}

func Myposts(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "Invalid request method"})
		return
	}
	d, _ := io.ReadAll(r.Body)

	session := string(d)
	id, _ := GetUsernameAndId(session)
	var data PostRequestData
	allposts := insertPost(data, false)
	var filteredPosts []PostRequestData
	for _, p := range allposts {
		if p.UserId == id {
			filteredPosts = append(filteredPosts, p)
		}
	}
	
	response := map[string]interface{}{
		"data":   filteredPosts,
		"status": 200,
	}
	writeJSON(w, http.StatusOK, response)
}

func Filter(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "Invalid request method"})
		return
	}
	var req FilterRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}
	var data PostRequestData
	var filteredPosts []PostRequestData

	allposts := insertPost(data, false)
	for _, p := range allposts {
		// matchCount := 0

		for _, reqc := range req.Categories {
			// found := false
			for _, c := range p.Categories {
				if reqc == c {
					// found = true
					// break
					filteredPosts = append(filteredPosts, p)
				}
			}
			// if found {
			// 	matchCount++
			// } else {
			// 	break
			// }
		}

		// if matchCount == len(req.Categories) {
		// }
	}

	response := map[string]interface{}{
		"data":   filteredPosts,
		"status": 200,
	}

	writeJSON(w, http.StatusOK, response)
}
