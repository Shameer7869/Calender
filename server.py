from flask import Flask, render_template, request, jsonify
import sqlite3

app = Flask(__name__)
DB = "schedule.db"

def get_db():
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with get_db() as db:
        db.execute("""
        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            date TEXT NOT NULL,
            time TEXT,
            location TEXT NOT NULL,
            notes TEXT
        )
        """)

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/events")
def events_by_month():
    month = request.args.get("month")  # YYYY-MM
    x, y = month.split("-")
    y = int(y)+1
    month = f'{x}-{y}'
    db = get_db()
    rows = db.execute(
        "SELECT * FROM events WHERE date LIKE ?",
        (f"{month}%",)
    ).fetchall()
    return jsonify([dict(r) for r in rows])

@app.route("/events/all")
def all_events():
    db = get_db()
    rows = db.execute("SELECT * FROM events ORDER BY date").fetchall()
    return jsonify([dict(r) for r in rows])

@app.route("/add", methods=["POST"])
def add_event():
    data = request.json
    with get_db() as db:
        db.execute("""
            INSERT INTO events (title, date, time, location, notes)
            VALUES (?, ?, ?, ?, ?)
        """, (
            data["title"],
            data["date"],
            data.get("time"),
            data.get("location"),
            data.get("notes")
        ))
    return "", 204

@app.route("/update/<int:id>", methods=["PUT"])
def update_event(id):
    data = request.json
    with get_db() as db:
        db.execute("""
            UPDATE events
            SET title=?, date=?, time=?, location=?, notes=?
            WHERE id=?
        """, (
            data["title"],
            data["date"],
            data.get("time"),
            data.get("location"),
            data.get("notes"),
            id
        ))
    return "", 204

@app.route("/delete/<int:id>", methods=["DELETE"])
def delete_event(id):
    with get_db() as db:
        db.execute("DELETE FROM events WHERE id=?", (id,))
    return "", 204

if __name__ == "__main__":
    init_db()
    app.run(debug=True)
