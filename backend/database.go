package forum

import (
	"database/sql"
	"fmt"

	_ "github.com/mattn/go-sqlite3"
)

var Db *sql.DB

func Database() (*sql.DB, error) {
	var err error
	if Db != nil {
		return Db,nil
	}
	Db, err = sql.Open("sqlite3", "./database.db?_busy_timeout=5000")
	if err != nil {
		return nil, err
	}
	_, err = Db.Exec("PRAGMA journal_mode=WAL;")
	if err != nil {
		return nil , fmt.Errorf("error enabling WAL mode: %v", err)
	}
	err = CreateTables(Db)
	if err != nil {
		return nil, err
	}
	return Db, nil
}

func CreateTables(db *sql.DB) error {
	UsersTable := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			nickname TEXT NOT NULL UNIQUE,
			age INTEGER NOT NULL,
			gender TEXT NOT NULL,
			firstname TEXT NOT NULL,
			lastname TEXT NOT NULL,
			email TEXT NOT NULL unique,
			password TEXT NOT NULL,
			users TEXT 
		)`,

		`CREATE TABLE IF NOT EXISTS conversations (
    	id INTEGER PRIMARY KEY AUTOINCREMENT,
    	user1_id TEXT NOT NULL,
    	user2_id TEXT NOT NULL
		)`,

		`
		CREATE TABLE IF NOT EXISTS messages (
    	id INTEGER PRIMARY KEY AUTOINCREMENT,
    	conversation_id INTEGER NOT NULL,
    	sender_id TEXT NOT NULL,
		message TEXT NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    	FOREIGN KEY(conversation_id) REFERENCES conversations(id)
		)`,

		`CREATE TABLE IF NOT EXISTS posts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
			user TEXT NOT NULL,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
			categories TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )`,
		`CREATE TABLE IF NOT EXISTS sessions (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			sessionToken TEXT NOT NULL UNIQUE,
			user_id INTEGER NOT NULL UNIQUE,
			expiry TIMESTAMP NOT NULL,
			FOREIGN KEY(user_id) REFERENCES users(id)
		)`,
		`CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            posts_id INTEGER NOT NULL,
            category_name TEXT,
            FOREIGN KEY (posts_id) REFERENCES posts(id)
        )`,
		`CREATE TABLE IF NOT EXISTS comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            post_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
			user TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (post_id) REFERENCES posts(id)
        )`,
		`CREATE TABLE IF NOT EXISTS likes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            post_id INTEGER ,
            comment_id INTEGER ,
            user_id INTEGER NOT NULL,
            reaction TEXT NOT NULL,
			type text not null check(type in ('post' , 'comment')),
			check (
			(post_id is not null and comment_id is null) or
			(post_id is null and comment_id is not null) 
			),
			unique(user_id , post_id)
			unique(user_id , comment_id)
            FOREIGN KEY (post_id) REFERENCES posts(id)
            FOREIGN KEY ( user_id ) REFERENCES users(id)
			FOREIGN KEY ( comment_id) references comments(id)
		);`,
	}
	for _, v := range UsersTable {
		_, err := db.Exec(v)
		if err != nil {
			return err
		}
	}

	return nil
}
