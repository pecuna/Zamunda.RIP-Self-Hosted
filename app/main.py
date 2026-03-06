import sqlite3
import urllib.request
import urllib.parse
import time
import re
import sys
import os
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from functools import lru_cache

def get_base_path():
    if getattr(sys, 'frozen', False):
        return sys._MEIPASS
    return os.path.dirname(os.path.abspath(__file__))

BASE_PATH = get_base_path()

def get_data_path():
    if getattr(sys, 'frozen', False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))

DB_PATH = os.path.join(get_data_path(), "zamunda_archive.db")
STATIC_PATH = os.path.join(BASE_PATH, "static")
TEMPLATES_PATH = os.path.join(BASE_PATH, "templates")

app = FastAPI()
app.mount("/static", StaticFiles(directory=STATIC_PATH), name="static")
templates = Jinja2Templates(directory=TEMPLATES_PATH)

PUBLIC_TRACKERS = ["udp://tracker.opentrackr.org:1337/announce"]
STATS_CACHE = None
STATS_LAST_UPDATED = 0
CACHE_DURATION = 300

DB_POOL = []
MAX_POOL_SIZE = 5

def get_db():
    if DB_POOL:
        return DB_POOL.pop()
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn

def return_db(conn):
    if len(DB_POOL) < MAX_POOL_SIZE:
        DB_POOL.append(conn)
    else:
        conn.close()

def fetch_fresh_trackers():
    global PUBLIC_TRACKERS
    url = "https://raw.githubusercontent.com/ngosang/trackerslist/master/trackers_best.txt"
    try:
        with urllib.request.urlopen(url, timeout=5) as response:
            content = response.read().decode('utf-8')
            fresh_list = [line.strip() for line in content.splitlines() if line.strip()]
            if fresh_list:
                PUBLIC_TRACKERS = fresh_list
    except Exception:
        pass

fetch_fresh_trackers()

def format_bytes(size):
    if isinstance(size, str) and not size.isdigit():
        return size
    try:
        n = int(size)
        if n <= 0: return "0 B"
        power = 2**10
        labels = {0: ' ', 1: 'KB', 2: 'MB', 3: 'GB', 4: 'TB'}
        count = 0
        while n > power:
            n /= power
            count += 1
        return f"{n:.2f} {labels[count]}"
    except:
        return str(size)

def clean_and_build_magnet(info_hash, title):
    if len(info_hash) == 40 and info_hash.isalnum():
        pure_hash = info_hash
    else:
        match = re.search(r'\b([A-Fa-f0-9]{40}|[A-Za-z2-7]{32})\b', info_hash)
        pure_hash = match.group(1) if match else info_hash.replace("magnet:?xt=urn:btih:", "").split("&")[0]
    base_url = f"magnet:?xt=urn:btih:{pure_hash}&dn={urllib.parse.quote(title)}"
    if not hasattr(clean_and_build_magnet, "trackers_str"):
        clean_and_build_magnet.trackers_str = "".join([f"&tr={urllib.parse.quote(tr)}" for tr in PUBLIC_TRACKERS])
    return base_url + clean_and_build_magnet.trackers_str

@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

@lru_cache(maxsize=4096)
def cached_search_logic(q: str, bg_audio: bool, bg_movies: bool, bg_arena: bool, zelka: bool, limit: int, offset: int):
    if offset > 50000:
        return []
    conn = get_db()
    cursor = conn.cursor()
    params = []
    base_filter = " AND m.link LIKE '%btih:%'"
    extra_filters = []
    try:
        if bg_audio:
            extra_filters.append("(m.is_bgaudio = 1 AND m.source = 'z')")
        if bg_movies:
            extra_filters.append("(m.category IN ('Филми/БГ') AND m.source = 'z')")
        if bg_arena:
            extra_filters.append("m.source = 'arenabg'")
        if zelka:
            extra_filters.append("m.source = 'zelka'")
        if extra_filters:
            base_filter += " AND (" + " OR ".join(extra_filters) + ")"

        clean_q = q.strip() if q else ""
        if clean_q:
            words = [w.strip() for w in clean_q.split() if w.strip()]
            if not words:
                return []
            words = words[:5]
            sanitized_words = []
            for word in words:
                clean_word = re.sub(r'[*"\'`()[\]{}]', '', word)
                if clean_word.upper() not in ['AND', 'OR', 'NOT'] and len(clean_word) >= 2:
                    sanitized_words.append(f"{clean_word}*")
            if not sanitized_words:
                return []
            search_terms = " ".join(sanitized_words)
            sql = f"""SELECT m.external_id, m.title, m.category, m.is_bgaudio, m.link, m.size, m.description, m.source
                     FROM magnets m JOIN magnets_search ms ON m.external_id = ms.rowid
                     WHERE ms.magnets_search MATCH ? {base_filter}"""
            params.insert(0, search_terms)
        else:
            sql = f"SELECT m.external_id, m.title, m.category, m.is_bgaudio, m.link, m.size, m.description, m.source FROM magnets m WHERE 1=1 {base_filter}"

        sql += " ORDER BY m.external_id DESC LIMIT ? OFFSET ?"
        params.extend([limit, offset])
        cursor.execute(sql, params)
        return [dict(row) for row in cursor.fetchall()]
    finally:
        return_db(conn)

@app.get("/api/torrents")
async def get_torrents(request: Request, q: str = "", bg_audio: bool = False, bg_movies: bool = False, bg_arena: bool = False, zelka: bool = False, offset: int = 0, limit: int = 20):
    if limit > 50: limit = 50
    if limit < 1: limit = 1
    if offset > 50000:
        raise HTTPException(status_code=400, detail="Offset too large")
    results = cached_search_logic(q, bg_audio, bg_movies, bg_arena, zelka, limit, offset)
    final_results = []
    for item in results:
        new_item = item.copy()
        new_item['size'] = format_bytes(new_item['size'])
        new_item['link'] = clean_and_build_magnet(new_item['link'], new_item['title'])
        final_results.append(new_item)
    return final_results

@app.get("/api/stats")
async def get_stats(request: Request):
    global STATS_CACHE, STATS_LAST_UPDATED
    if STATS_CACHE is not None and (time.time() - STATS_LAST_UPDATED) < CACHE_DURATION:
        return STATS_CACHE
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT count(rowid) FROM magnets")
        total = cursor.fetchone()[0]
        cursor.execute("SELECT count(rowid) FROM magnets WHERE source = 'arenabg'")
        arena = cursor.fetchone()[0]
        cursor.execute("SELECT count(rowid) FROM magnets WHERE source = 'zelka'")
        zelka = cursor.fetchone()[0]
        zamunda = total - arena - zelka
        STATS_CACHE = {"total": total, "zamunda": zamunda, "arena": arena, "zelka": zelka}
        STATS_LAST_UPDATED = time.time()
        return STATS_CACHE
    finally:
        return_db(conn)