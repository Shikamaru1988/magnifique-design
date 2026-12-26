#!/usr/bin/env bash
set -uo pipefail

CMD="${1:-test}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP_PREFIX="/tmp/md-local-prod-"

if [ "$CMD" = "clean" ]; then
  rm -rf "${TMP_PREFIX}"*
  echo "Cleaned all ${TMP_PREFIX}* test environments."
  exit 0
fi

if [ "$CMD" = "status" ]; then
  FOUND=0
  for d in "${TMP_PREFIX}"*; do
    [ -d "$d" ] || continue
    FOUND=1
    PID_FILE="$d/server.pid"
    if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      PORT_INFO=""
      [ -f "$d/port" ] && PORT_INFO=" — http://127.0.0.1:$(cat "$d/port")"
      echo "RUNNING: $d (PID $(cat "$PID_FILE"))$PORT_INFO"
    else
      echo "STOPPED: $d"
    fi
  done
  [ "$FOUND" -eq 0 ] && echo "No local-production test environments found."
  exit 0
fi

if [ "$CMD" = "stop" ]; then
  for d in "${TMP_PREFIX}"*; do
    [ -d "$d" ] || continue
    PID_FILE="$d/server.pid"
    if [ -f "$PID_FILE" ]; then
      PID="$(cat "$PID_FILE")"
      kill -TERM "$PID" 2>/dev/null || true
      wait "$PID" 2>/dev/null || true
      rm -f "$PID_FILE"
      echo "Stopped PID $PID in $d"
    fi
  done
  exit 0
fi

if [ "$CMD" = "preview" ]; then
  cd "$REPO_ROOT" || exit 1
  NODE_VER="$(node -v 2>/dev/null || echo 'missing')"
  NPM_VER="$(npm -v 2>/dev/null || echo 'missing')"
  if [ "$NODE_VER" = "missing" ] || [ "$NPM_VER" = "missing" ] || ! node -e "const [maj,min]=process.versions.node.split('.').map(Number); process.exit(maj>24||(maj===24&&min>=12)?0:1)" 2>/dev/null; then
    echo "ERROR: Node.js >=24.12.0 and npm required (got node=$NODE_VER, npm=$NPM_VER)" >&2
    exit 1
  fi
  [ -d dist ] || npm run build >/dev/null 2>&1
  WORK_DIR="$(mktemp -d "${TMP_PREFIX}XXXXXX")"
  STAGE_DIR="$WORK_DIR/stage"
  DATA_DIR="$WORK_DIR/data"
  LOG_FILE="$WORK_DIR/server.log"
  PID_FILE="$WORK_DIR/server.pid"
  mkdir -p "$STAGE_DIR/apps" "$STAGE_DIR/packages" "$DATA_DIR/uploads"
  cp -r dist package.json package-lock.json tsconfig.json firebase-applet-config.json "$STAGE_DIR/"
  cp -r apps/api "$STAGE_DIR/apps/"
  cp -r packages/shared "$STAGE_DIR/packages/"
  ln -s "$DATA_DIR" "$STAGE_DIR/.data"
  (cd "$STAGE_DIR" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund >/dev/null 2>&1)
  PORT="$(node -e 'const n=require("net");const s=n.createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close();});')"
  echo "$PORT" >"$WORK_DIR/port"
  ADMIN_SECRET="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')"
  ADMIN_PASS="$(node -e 'console.log(require("crypto").randomBytes(12).toString("hex"))')"
  (
    cd "$STAGE_DIR" && \
    PORT="$PORT" \
    NODE_ENV=production \
    STORAGE_DRIVER=json \
    DOCUMENT_STORAGE_DRIVER=local \
    ADMIN_SESSION_SECRET="$ADMIN_SECRET" \
    ADMIN_PASSCODE="$ADMIN_PASS" \
    nohup node "$STAGE_DIR/node_modules/.bin/tsx" "$STAGE_DIR/apps/api/index.ts" >>"$LOG_FILE" 2>&1 </dev/null &
    echo $! >"$PID_FILE"
  )
  for _ in $(seq 1 40); do
    if curl -sf "http://127.0.0.1:$PORT/api/v1/ready" >/dev/null 2>&1; then
      echo "PREVIEW RUNNING"
      echo "URL: http://127.0.0.1:$PORT"
      echo "Admin URL: http://127.0.0.1:$PORT/admin"
      echo "Admin Passcode: $ADMIN_PASS"
      echo "Stop with: bash scripts/local-production.sh stop"
      exit 0
    fi
    sleep 0.25
  done
  echo "ERROR: Preview server failed to become ready (see $LOG_FILE)" >&2
  exit 1
fi

if [ "$CMD" != "test" ]; then
  echo "Usage: bash scripts/local-production.sh [test|preview|status|stop|clean]"
  exit 2
fi

WORK_DIR="$(mktemp -d "${TMP_PREFIX}XXXXXX")"
STAGE_DIR="$WORK_DIR/stage"
DATA_DIR="$WORK_DIR/data"
LOG_FILE="$WORK_DIR/server.log"
PID_FILE="$WORK_DIR/server.pid"

R_RUNTIME="FAIL"
R_DEPS="FAIL"
R_LINT="FAIL"
R_UNIT="FAIL"
R_BUILD="FAIL"
R_PROD_DEPS="FAIL"
R_START="FAIL"
R_FRONTEND="FAIL"
R_PUBLIC_API="FAIL"
R_AUTH="FAIL"
R_NL_CREATE="FAIL"
R_NL_PERSIST="FAIL"
R_UPLOAD="FAIL"
R_UPLOAD_PERSIST="FAIL"
R_READY="FAIL"
R_CLEANUP="FAIL"
FAILED_DIAG=""
PORT=""

cleanup() {
  if [ -f "$PID_FILE" ]; then
    PID="$(cat "$PID_FILE" 2>/dev/null || true)"
    if [ -n "$PID" ] && kill -0 "$PID" 2>/dev/null; then
      kill -TERM "$PID" 2>/dev/null || true
      wait "$PID" 2>/dev/null || true
    fi
    rm -f "$PID_FILE"
  fi
}
trap cleanup EXIT INT TERM

fail_step() {
  FAILED_DIAG="$1"
}

cd "$REPO_ROOT" || exit 1

NODE_VER="$(node -v 2>/dev/null || echo 'missing')"
NPM_VER="$(npm -v 2>/dev/null || echo 'missing')"
NODE_MAJOR="${NODE_VER#v}"
NODE_MAJOR="${NODE_MAJOR%%.*}"
GIT_BRANCH="$(git branch --show-current 2>/dev/null || echo 'unknown')"
GIT_SHA="$(git rev-parse --short HEAD 2>/dev/null || echo 'unknown')"

if [ "$NODE_VER" != "missing" ] && [ "$NPM_VER" != "missing" ] && node -e "const [maj,min]=process.versions.node.split('.').map(Number); process.exit(maj>24||(maj===24&&min>=12)?0:1)" 2>/dev/null; then
  R_RUNTIME="PASS"
else
  fail_step "Node.js >=24.12.0 and npm required (got node=$NODE_VER, npm=$NPM_VER)"
fi

if [ "$R_RUNTIME" = "PASS" ] && npm ci --no-audit --no-fund >/dev/null 2>&1; then
  R_DEPS="PASS"
else
  [ -z "$FAILED_DIAG" ] && fail_step "npm ci failed"
fi

if [ "$R_DEPS" = "PASS" ] && npm run lint >/dev/null 2>&1; then
  R_LINT="PASS"
else
  [ -z "$FAILED_DIAG" ] && fail_step "npm run lint failed"
fi

if [ "$R_LINT" = "PASS" ] && npm test >/dev/null 2>&1; then
  R_UNIT="PASS"
else
  [ -z "$FAILED_DIAG" ] && fail_step "npm test failed"
fi

if [ "$R_UNIT" = "PASS" ] && npm run build >/dev/null 2>&1; then
  R_BUILD="PASS"
else
  [ -z "$FAILED_DIAG" ] && fail_step "npm run build failed"
fi

if [ "$R_BUILD" = "PASS" ]; then
  mkdir -p "$STAGE_DIR/apps" "$STAGE_DIR/packages" "$DATA_DIR/uploads"
  cp -r dist package.json package-lock.json tsconfig.json firebase-applet-config.json "$STAGE_DIR/"
  cp -r apps/api "$STAGE_DIR/apps/"
  cp -r packages/shared "$STAGE_DIR/packages/"
  ln -s "$DATA_DIR" "$STAGE_DIR/.data"
  if (cd "$STAGE_DIR" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund >/dev/null 2>&1) && [ -x "$STAGE_DIR/node_modules/.bin/tsx" ]; then
    R_PROD_DEPS="PASS"
  else
    fail_step "Production-only dependency installation failed in $STAGE_DIR"
  fi
fi

if [ "$R_PROD_DEPS" = "PASS" ]; then
  PORT="$(node -e 'const n=require("net");const s=n.createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close();});')"
  ADMIN_SECRET="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')"
  ADMIN_PASS="$(node -e 'console.log(require("crypto").randomBytes(12).toString("hex"))')"

  start_prod() {
    (
      cd "$STAGE_DIR" && \
      PORT="$PORT" \
      NODE_ENV=production \
      STORAGE_DRIVER=json \
      DOCUMENT_STORAGE_DRIVER=local \
      ADMIN_SESSION_SECRET="$ADMIN_SECRET" \
      ADMIN_PASSCODE="$ADMIN_PASS" \
      node "$STAGE_DIR/node_modules/.bin/tsx" "$STAGE_DIR/apps/api/index.ts" >>"$LOG_FILE" 2>&1
    ) &
    echo $! >"$PID_FILE"
    for _ in $(seq 1 40); do
      if curl -sf "http://127.0.0.1:$PORT/api/v1/ready" >/dev/null 2>&1; then
        return 0
      fi
      sleep 0.25
    done
    return 1
  }

  stop_prod() {
    if [ -f "$PID_FILE" ]; then
      local pid
      pid="$(cat "$PID_FILE")"
      kill -TERM "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
      rm -f "$PID_FILE"
    fi
  }

  if start_prod; then
    R_START="PASS"
    R_READY="PASS"

    E2E_OUT="$(
      PORT="$PORT" ADMIN_PASS="$ADMIN_PASS" DATA_DIR="$DATA_DIR" WORK_DIR="$WORK_DIR" node -e '
      (async () => {
        const fs = require("node:fs");
        const path = require("node:path");
        const base = "http://127.0.0.1:" + process.env.PORT;

        const htmlRes = await fetch(base + "/");
        const html = await htmlRes.text();
        console.log("FRONTEND=" + (htmlRes.status === 200 && html.includes("id=\"root\"")));

        const lotsRes = await fetch(base + "/api/v1/lots");
        console.log("PUBLIC_API=" + (lotsRes.status === 200));

        const badAuth = await fetch(base + "/api/v1/admin/auth/passcode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ passcode: "wrong-passcode" })
        });
        const okAuth = await fetch(base + "/api/v1/admin/auth/passcode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ passcode: process.env.ADMIN_PASS })
        });
        const cookie = okAuth.headers.get("set-cookie")?.split(";")[0] ?? "";
        const meRes = await fetch(base + "/api/v1/admin/me", { headers: { Cookie: cookie } });
        console.log("AUTH=" + (badAuth.status === 401 && okAuth.status === 200 && meRes.status === 200));

        const email = "local-prod-" + Date.now() + "@example.com";
        const nlRes = await fetch(base + "/api/v1/newsletter", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, locale: "fr" })
        });
        const nlJson = await nlRes.json();
        console.log("NL_CREATE=" + (nlRes.status === 201 && Boolean(nlJson.id)));

        const fd = new FormData();
        fd.append("files", new Blob(["%PDF-1.4\n%local-prod\n"], { type: "application/pdf" }), "accept.pdf");
        const upRes = await fetch(base + "/api/v1/documents/upload", { method: "POST", body: fd });
        const upJson = await upRes.json();
        const upCount = fs.readdirSync(path.join(process.env.DATA_DIR, "uploads")).length;
        console.log("UPLOAD=" + (upRes.status === 202 && Boolean(upJson.documents?.[0]?.sha256) && upCount >= 1));

        fs.writeFileSync(path.join(process.env.WORK_DIR, "state.json"), JSON.stringify({ cookie, email, id: nlJson.id, upCount }));
      })();
      ' 2>>"$LOG_FILE"
    )"

    grep -q "FRONTEND=true" <<<"$E2E_OUT" && R_FRONTEND="PASS"
    grep -q "PUBLIC_API=true" <<<"$E2E_OUT" && R_PUBLIC_API="PASS"
    grep -q "AUTH=true" <<<"$E2E_OUT" && R_AUTH="PASS"
    grep -q "NL_CREATE=true" <<<"$E2E_OUT" && R_NL_CREATE="PASS"
    grep -q "UPLOAD=true" <<<"$E2E_OUT" && R_UPLOAD="PASS"

    stop_prod

    if start_prod; then
      PERSIST_OUT="$(
        PORT="$PORT" DATA_DIR="$DATA_DIR" WORK_DIR="$WORK_DIR" node -e '
        (async () => {
          const fs = require("node:fs");
          const path = require("node:path");
          const base = "http://127.0.0.1:" + process.env.PORT;
          const st = JSON.parse(fs.readFileSync(path.join(process.env.WORK_DIR, "state.json"), "utf8"));
          const readyRes = await fetch(base + "/api/v1/ready");
          const store = JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, "magnifique_store.json"), "utf8"));
          const sub = (store.newsletter || []).find(s => s.id === st.id && s.email === st.email);
          const upCount = fs.readdirSync(path.join(process.env.DATA_DIR, "uploads")).length;
          console.log("READY_RESTART=" + (readyRes.status === 200));
          console.log("NL_PERSIST=" + Boolean(sub));
          console.log("UPLOAD_PERSIST=" + (upCount === st.upCount && upCount >= 1));
        })();
        ' 2>>"$LOG_FILE"
      )"
      grep -q "READY_RESTART=true" <<<"$PERSIST_OUT" || R_READY="FAIL"
      grep -q "NL_PERSIST=true" <<<"$PERSIST_OUT" && R_NL_PERSIST="PASS"
      grep -q "UPLOAD_PERSIST=true" <<<"$PERSIST_OUT" && R_UPLOAD_PERSIST="PASS"
      stop_prod
    else
      R_READY="FAIL"
      fail_step "Server failed to restart"
    fi
  else
    fail_step "Production server failed to start or become ready (see $LOG_FILE)"
  fi
fi

OVERALL="NOT ACCEPTED"
if [ "$R_RUNTIME" = "PASS" ] && [ "$R_DEPS" = "PASS" ] && [ "$R_LINT" = "PASS" ] && \
   [ "$R_UNIT" = "PASS" ] && [ "$R_BUILD" = "PASS" ] && [ "$R_PROD_DEPS" = "PASS" ] && \
   [ "$R_START" = "PASS" ] && [ "$R_FRONTEND" = "PASS" ] && [ "$R_PUBLIC_API" = "PASS" ] && \
   [ "$R_AUTH" = "PASS" ] && [ "$R_NL_CREATE" = "PASS" ] && [ "$R_NL_PERSIST" = "PASS" ] && \
   [ "$R_UPLOAD" = "PASS" ] && [ "$R_UPLOAD_PERSIST" = "PASS" ] && [ "$R_READY" = "PASS" ]; then
  rm -rf "$WORK_DIR"
  R_CLEANUP="PASS"
  OVERALL="ACCEPTED"
else
  R_CLEANUP="PASS (preserved $WORK_DIR for debugging)"
fi

echo ""
echo "LOCAL PRODUCTION ACCEPTANCE"
echo ""
echo "- Runtime compatibility: $R_RUNTIME"
echo "- Dependency installation: $R_DEPS"
echo "- Lint: $R_LINT"
echo "- Unit tests: $R_UNIT"
echo "- Frontend production build: $R_BUILD"
echo "- Production-only dependencies: $R_PROD_DEPS"
echo "- Production server startup: $R_START"
echo "- Frontend HTTP: $R_FRONTEND"
echo "- Public API: $R_PUBLIC_API"
echo "- Admin authentication: $R_AUTH"
echo "- Newsletter creation: $R_NL_CREATE"
echo "- Newsletter persistence after restart: $R_NL_PERSIST"
echo "- Upload: $R_UPLOAD"
echo "- Upload persistence after restart: $R_UPLOAD_PERSIST"
echo "- Readiness: $R_READY"
echo "- Cleanup: $R_CLEANUP"
echo ""
echo "Timestamp: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "Node/npm: $NODE_VER / $NPM_VER"
echo "Git: $GIT_BRANCH ($GIT_SHA)"
echo "Port: ${PORT:-n/a}"
echo "Isolated data dir: $DATA_DIR"
echo "Log location: $LOG_FILE"
[ -n "$FAILED_DIAG" ] && echo "Diagnostic: $FAILED_DIAG"
echo "Overall result: $OVERALL"

[ "$OVERALL" = "ACCEPTED" ]
