#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

support="${MOVEL_SUPPORT_DIR:-$HOME/Library/Application Support/Movel}"
mkdir -p "$support/logs" "$support/redis"
chmod 700 "$support" "$support/logs" "$support/redis"
pg_owned=0
redis_pid=""
api_pid=""
web_pid=""
stopping=0
temp_dump=""

fail() { printf '%s\n' "$*" >&2; exit 1; }

for brew_prefix in /opt/homebrew /usr/local; do
    if [[ -x "$brew_prefix/opt/node@22/bin/node" ]]; then break; fi
done
node_bin="$brew_prefix/opt/node@22/bin"
pg="$brew_prefix/opt/postgresql@16/bin"
redis="$brew_prefix/opt/redis/bin"
pg_data="${MOVEL_PG_DATA:-$brew_prefix/var/postgresql@16}"
db="${MOVEL_DATABASE:-shovel}"
export MOVEL_DATABASE="$db"
export PATH="$node_bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
export NODE_ENV=production
[[ -x "$node_bin/node" && -x "$pg/pg_ctl" && -x "$redis/redis-server" ]] ||
    fail "Install the required runtimes with Homebrew: brew install node@22 postgresql@16 redis"
[[ "$db" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]] || fail "Invalid PostgreSQL database name."

cleanup() {
    if [[ "$stopping" == 1 ]]; then return; fi
    stopping=1
    trap '' TERM INT
    for pid in "$web_pid" "$api_pid" "$redis_pid"; do
        if [[ -n "$pid" ]]; then kill -TERM "$pid" 2>/dev/null || true; fi
    done
    # Next can wait indefinitely for open browser connections. Bound its shutdown
    # and allow Redis to finish saving before touching PostgreSQL.
    for pid in "$web_pid" "$api_pid"; do
        if [[ -z "$pid" ]]; then continue; fi
        for attempt in 1 2 3 4 5; do
            if ! kill -0 "$pid" 2>/dev/null; then break; fi
            sleep 1
        done
        kill -KILL "$pid" 2>/dev/null || true
        wait "$pid" 2>/dev/null || true
    done
    if [[ -n "$redis_pid" ]]; then wait "$redis_pid" 2>/dev/null || true; fi
    if [[ "$pg_owned" == 1 ]]; then
        "$pg/pg_ctl" -D "$pg_data" -w -t 15 -m fast stop >/dev/null || true
    fi
    if [[ -n "$temp_dump" ]]; then rm -f "$temp_dump"; fi
}
trap cleanup EXIT
trap 'exit 0' INT TERM

configure() {
    node <<'JS'
const fs = require('node:fs');
const user = require('node:os').userInfo().username;
for (const [file, config] of Object.entries({
    'config.json': { local: true, secureSession: false },
    'psql_login.json': { username: user, password: '' },
    'redis_login.json': { password: '' },
    'google_auth.json': {}
})) {
    try {
        fs.writeFileSync(file, JSON.stringify(config, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    } catch (error) {
        if (error.code !== 'EEXIST') throw error;
    }
}
const config = require('./config.json');
if (!config.local || config.secureSession) {
    throw new Error('The Mac launcher needs local: true and secureSession: false in config.json.');
}
JS
    PGUSER="$(node -p "require('./psql_login.json').username")"
    PGPASSWORD="$(node -p "require('./psql_login.json').password || ''")"
    redis_password="$(node -p "require('./redis_login.json').password || ''")"
    export PGUSER PGPASSWORD PGHOST=localhost PGPORT=5432 PGCONNECT_TIMEOUT=5
    export REDISCLI_AUTH="$redis_password"
}

start_database() {
    if ! "$pg/pg_isready" -h localhost -p 5432 -d postgres -q; then
        [[ -f "$pg_data/PG_VERSION" ]] || fail "PostgreSQL is not initialized at $pg_data. See README.md."
        # Finder can launch without a locale. PostgreSQL needs a valid locale on macOS.
        LC_ALL=en_US.UTF-8 "$pg/pg_ctl" -D "$pg_data" -l "$support/logs/postgres.log" -w -t 20 start >&2 ||
            fail "PostgreSQL could not start. See postgres.log in the Movel Logs folder."
        pg_owned=1
    fi
}

ensure_database() {
    local exists
    exists="$("$pg/psql" -X -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname = '$db'")"
    if [[ "$exists" != 1 ]]; then "$pg/createdb" "$db"; fi
}

redis_ready() {
    [[ "$("$redis/redis-cli" -h 127.0.0.1 ping 2>/dev/null)" == PONG ]]
}

wait_until() {
    local timeout="$1"; shift
    local deadline=$((SECONDS + timeout))
    until "$@"; do
        if (( SECONDS >= deadline )); then return 1; fi
        sleep 0.25
    done
}

start_redis() {
    if redis_ready; then return; fi
    if /usr/bin/nc -z 127.0.0.1 6379; then
        fail "Redis is running but did not accept the password in redis_login.json."
    fi
    local args=(--bind 127.0.0.1 --dir "$support/redis" --dbfilename dump.rdb --save '60 1')
    if [[ -n "$redis_password" ]]; then args+=(--requirepass "$redis_password"); fi
    "$redis/redis-server" "${args[@]}" >> "$support/logs/redis.log" 2>&1 &
    redis_pid=$!
    wait_until 10 redis_ready || fail "Redis did not start. See redis.log."
}

fingerprint() {
    { shasum package-lock.json client/package-lock.json
      printf '%s\n' "hosted=${NEXT_PUBLIC_MOVEL_HOSTED:-}" "google=${NEXT_PUBLIC_MOVEL_GOOGLE_CLIENT_ID:-}"
      find client -maxdepth 1 -type f \( -name 'next.config.js' -o -name '.env*' \) -print
      find client/pages client/components client/contexts client/styles client/lib client/utilities client/reducers client/public -type f ! -name .DS_Store -print
    } | while IFS= read -r item; do
        if [[ -f "$item" ]]; then shasum "$item"; else printf '%s\n' "$item"; fi
    done | LC_ALL=C sort | shasum | cut -d ' ' -f 1
}

prepare_client() {
    local dep_dir lock stamp fingerprint_value
    for dep_dir in . client; do
        lock="$(shasum "$dep_dir/package-lock.json" | cut -d ' ' -f 1)"
        stamp="$dep_dir/node_modules/.movel-lock"
        if [[ ! -f "$stamp" || "$(<"$stamp")" != "$lock" ]]; then
            printf 'Installing dependencies in %s…\n' "$dep_dir" >&2
            (cd "$dep_dir" && npm ci --include=dev --no-audit --no-fund) >&2
            printf '%s\n' "$lock" > "$stamp"
        fi
    done
    fingerprint_value="$(fingerprint)"
    if [[ ! -f client/.next/BUILD_ID || ! -f client/.next/.movel-build ||
            "$(<client/.next/.movel-build)" != "$fingerprint_value" ]]; then
        printf 'Building Movel…\n' >&2
        (cd client && npm run build) >&2
        printf '%s\n' "$fingerprint_value" > client/.next/.movel-build
    fi
}

ready() {
    kill -0 "$api_pid" "$web_pid" 2>/dev/null &&
        /usr/bin/curl -fsS --max-time 2 http://localhost:3000/api/health 2>/dev/null |
        /usr/bin/grep -q '"app":"Movel"'
}

backup() {
    local dest="$1"
    temp_dump="$(mktemp "$(dirname "$dest")/.movel-backup.XXXXXX")"
    "$pg/pg_dump" -d "$db" --format=custom --no-owner --no-privileges -f "$temp_dump"
    "$pg/pg_restore" --list "$temp_dump" >/dev/null
    mv -f "$temp_dump" "$dest"
    temp_dump=""
}

configure
case "${1:-start}" in
    start)
        for port in 3000 5001; do
            if /usr/bin/nc -z 127.0.0.1 "$port" || /usr/bin/nc -z ::1 "$port"; then
                fail "Port $port is already in use. Close the other server and reopen Movel."
            fi
        done
        if [[ ! -s "$support/session-secret" ]]; then
            node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))' > "$support/session-secret"
        fi
        export MOVEL_SESSION_SECRET="$(<"$support/session-secret")"
        prepare_client
        start_database
        ensure_database
        start_redis
        node index.js >> "$support/logs/api.log" 2>&1 &
        api_pid=$!
        node client/node_modules/next/dist/bin/next start client -H 127.0.0.1 -p 3000 >> "$support/logs/web.log" 2>&1 &
        web_pid=$!
        wait_until 30 ready || fail "Movel did not start. See api.log and web.log."
        printf 'READY\n'
        while kill -0 "$api_pid" "$web_pid" 2>/dev/null; do sleep 1; done
        fail "A Movel server stopped. See api.log and web.log."
        ;;
    backup)
        start_database
        backup "${2:?Choose a backup destination}"
        ;;
    restore)
        [[ -f "${2:-}" ]] || fail "Choose an existing Movel database backup."
        "$pg/pg_restore" --list "$2" | awk '
            / TABLE public users / { users = 1 }
            / TABLE public room / { rooms = 1 }
            / TABLE public goals / { goals = 1 }
            END { exit !(users && rooms && goals) }
        ' || fail "This file does not contain a Movel database backup."
        start_database
        ensure_database
        mkdir -p "$support/backups"
        backup "$support/backups/before-restore-$(date +%Y%m%d-%H%M%S)-$$.dump"
        "$pg/pg_restore" -d "$db" --clean --if-exists --no-owner --no-privileges --single-transaction --exit-on-error "$2"
        ;;
    *) fail "Usage: $0 start | backup FILE | restore FILE" ;;
esac
