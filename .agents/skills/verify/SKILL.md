---
name: verify
description: Verify the Austria trip site by driving the production build in a headless browser. Use the checklist, trip phases and maps, the timeline filter, a weather outage in mid-trip and the WebMCP tools, at phone and desktop width. Use before shipping a change to app/, components/ or lib/, including itinerary data; skip for docs-only or test-only changes.
---

# Verify vienna-travel

`pnpm run ci` covers the suites. This drives the built site that a traveler and a browser agent use. No secrets. Needs Node, pnpm, `jq` and Google Chrome.

Run everything from the repository root in one zsh or bash shell. macOS's own bash (3.2) loses parts of a long paste: there, copy a block and run `eval "$(pbpaste)"`.

## Launch

The run builds a copy of your working tree, without ignored files and `.env*`, in a clean environment with a temporary home folder. The checkout, your pnpm store and your settings stay untouched, and two runs can go side by side. The server runs through portless with a private proxy. Map tiles are drawn locally, and the browser can reach nothing but this site.

```sh
REPO=$PWD NAME=verify.vienna-travel APP= URL= CHECKED=
RUN=$(mktemp -d) && RUN=$(cd "$RUN" && pwd -P) && : > "$RUN/procs" || RUN=
EVIDENCE=${VERIFY_EVIDENCE:-$(mktemp -d)} && mkdir -p "$EVIDENCE" && EVIDENCE=$(cd "$EVIDENCE" && pwd -P) || EVIDENCE=
COPY=$RUN/app
ISO=(env -i PATH="$PATH" HOME="$RUN/home" TMPDIR="${TMPDIR:-/tmp}" LANG=en_US.UTF-8 CI=1 HUSKY=0 NEXT_TELEMETRY_DISABLED=1 PORTLESS_STATE_DIR="$RUN/portless" PORTLESS_HTTPS=0 PORTLESS_SYNC_HOSTS=0)
iso() { "${ISO[@]}" "$@" < /dev/null; }
proxy() { iso "$COPY/node_modules/.bin/portless" "$@"; }
sources() { (cd "$REPO" && comm -23 <(git -c core.quotePath=false ls-files -co --exclude-standard | sort -u) <(git -c core.quotePath=false ls-files -d | sort -u) | awk '/\.env\.(schema|example)$/ || !/(^|\/)\.env[^\/]*$/'); }
sums() { sources && sources | (cd "$1" && tr '\n' '\0' | xargs -0 shasum 2> /dev/null; true); }
freeport() { node -e 'const s=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})'; }
kids() { local p; echo "$1"; for p in $(pgrep -P "$1"); do kids "$p"; done; }
stamp() { LC_ALL=C TZ=UTC0 ps -o pid=,lstart= -p "$1"; }
serve() { cd "$COPY" && exec "${ISO[@]}" node_modules/.bin/portless run --no-worktree --name "$NAME" node_modules/.bin/next start --hostname 127.0.0.1; }
launch() {
  [ -n "$RUN" ] && [ -n "$EVIDENCE" ] && mkdir "$RUN/home" "$RUN/browser" "$COPY" || return 1
  sources | tar -C "$REPO" -cf "$RUN/copy.tar" -T - && tar -xf "$RUN/copy.tar" -C "$COPY" && sums "$COPY" > "$RUN/sums" || return 1
  (cd "$COPY" && iso pnpm install --frozen-lockfile && iso pnpm build && iso npm install --silent --prefix "$RUN/cli" @playwright/cli@0.1.27) > "$EVIDENCE/build.log" 2>&1 || return 1
  ISO+=(PORTLESS_PORT="$(freeport)")
  serve > "$EVIDENCE/app.log" 2>&1 < /dev/null & APP=$!
  URL=$(proxy get "$NAME" --no-worktree)
  for i in $(seq 60); do
    stamp "$(kids "$APP" | paste -sd, -)" >> "$RUN/procs"
    curl -sf -m 10 -o /dev/null "$URL/" && return 0
    kill -0 "$APP" 2> /dev/null || return 1
    sleep 1
  done
  return 1
}
printf 'RUN=%q REPO=%q EVIDENCE=%q\n' "$RUN" "$REPO" "$EVIDENCE"; launch; echo "launch $?"
```

`launch 0` means something answers; Doctor proves that it is this build. If not, read `build.log` and `app.log` in `$EVIDENCE`, clean up and stop. After an edit: Clean up, then Launch again.

## Helpers

```sh
browser() { (cd "$RUN/browser" && iso "$RUN/cli/node_modules/.bin/playwright-cli" -s="${RUN##*.}" "$@"); }
checked() { [ -n "$CHECKED" ] || { echo "STOP: Doctor has not passed" >&2; return 1; }; }
web() { checked && curl -s -m 30 "$@"; }
drive() { local out; checked && { out=$(browser --raw run-code "async page => { const url = '$URL'; $1 }") || { echo "$out" >&2; return 1; }; } && printf '%s' "$out" | jq -r 'if type == "string" then . else tojson end'; }
want() { [ "$3" = "$2" ] && echo "ok $1: $3" || { echo "FAILED $1: got '$3', want '$2'"; return 1; }; }
has() { case $3 in *"$2"*) echo "ok $1: $2" ;; *) echo "FAILED $1: got '$3', want '$2' in it"; return 1 ;; esac; }
lacks() { case $3 in '' | *"$2"*) echo "FAILED $1: got '$3', want it without '$2'"; return 1 ;; *) echo "ok $1: no $2" ;; esac; }
shot() { drive "await page.screenshot({ path: '$RUN/browser/$1.png', fullPage: ${2:-false} })" > /dev/null && mv "$RUN/browser/$1.png" "$EVIDENCE/$1.png" && echo "$EVIDENCE/$1.png"; }
```

`drive` runs Playwright code, with the site's address in `url`, and prints what it returns. `want LABEL EXPECTED ACTUAL` and `has` or `lacks LABEL PART ACTUAL` print `ok` or `FAILED`. Any `FAILED` line is a finding.

## Doctor

```sh
FENCE='page.setDefaultTimeout(10000); const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNsaGj4DwAFhAKAjM1mJgAAAABJRU5ErkJggg==", "base64"); await page.context().route(u => !u.hostname.endsWith(".localhost"), r => /tile|carto/.test(r.request().url()) ? r.fulfill({ contentType: "image/png", body: pixel }) : r.abort());'
RULES='--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE *.localhost, EXCLUDE 127.0.0.1'
checks() {
  printf '{"browser":{"browserName":"chromium","isolated":false,"userDataDir":"%s","launchOptions":{"channel":"chrome","args":["%s"]}}}' "$RUN/profile" "$RULES" > "$RUN/browser.json" &&
    proxy doctor > "$EVIDENCE/portless.txt" && echo "proxy is ours" &&
    [ "$(proxy list --json | jq -r '.routes[] | "\(.hostname) \(.pid)"')" = "$NAME.localhost $APP" ] && echo "route is ours" &&
    [ "$(lsof -nP -a -p "$(kids "$APP" | paste -sd, -)" -iTCP -sTCP:LISTEN -Fn | grep '^n' | sed 's/:.*//' | sort -u)" = n127.0.0.1 ] && echo "server is loopback only" &&
    [ -s "$RUN/sums" ] && [ "$(cat "$RUN/sums")" = "$(sums "$REPO")" ] && echo "build is current" &&
    curl -sf -m 10 "$URL/" > "$RUN/page.html" && [ -s "$COPY/.next/BUILD_ID" ] && grep -qF -- "$(cat "$COPY/.next/BUILD_ID")" "$RUN/page.html" && echo "page is this build" &&
    browser open about:blank --config "$RUN/browser.json" > /dev/null && browser run-code "async page => { $FENCE }" > /dev/null && browser goto "$URL/" > /dev/null &&
    [ "$(browser --raw eval '() => location.origin + " " + document.title')" = "\"$URL Austria Expedition 2026\"" ] && echo "browser shows it"
}
doctor() { CHECKED=; checks > "$EVIDENCE/doctor.txt" 2>&1 && CHECKED=1; cat "$EVIDENCE/doctor.txt"; checked; }
doctor
```

Expect all six lines. The checks stop at the first that fails, and `web`, `drive` and `shot` refuse to run until all have passed.

## Drive

[features/README.md](features/README.md) lists each feature. Run the files your change touches, or all of them for a change to shared code, styles or the build.

## Clean up

In a new shell, first paste the `RUN=` line that Launch printed.

```sh
stamp() { LC_ALL=C TZ=UTC0 ps -o pid=,lstart= -p "$1"; }
alive() { stamp "$(awk '{ print $1 }' "$RUN/procs" | sort -u | paste -sd, -)" 2> /dev/null | grep -Fxf "$RUN/procs" | while read -r p _; do case $(ps -o stat= -p "$p") in '' | Z*) ;; *) echo "$p" ;; esac; done; }
strays() {
  local p=$$ mine=" $$ "
  while [ "${p:-1}" -gt 1 ]; do p=$(ps -o ppid= -p "$p" | tr -d ' '); mine="$mine$p "; done
  { ps -axww -o pid=,command= | grep -F "$RUN/"; lsof -a -u "$(id -u)" -d cwd -Fpn 2> /dev/null | awk -v run="$RUN/" '/^p/ { p = substr($0, 2) } /^n/ && index(substr($0, 2) "/", run) == 1 { print p }'; } |
    awk -v mine="$mine" 'index(mine, " " $1 " ") == 0 { print $1 }' | sort -u | while read -r p; do stamp "$p"; done >> "$RUN/procs"
}
cleanup() {
  [ -n "$RUN" ] && [ -f "$RUN/procs" ] || { echo "STOP: no run to clean up; paste the RUN= line first"; return 1; }
  ps -o pid= -p $$ > /dev/null && lsof -a -p $$ -d cwd -Fp > /dev/null 2>&1 || { echo "STOP: ps or lsof does not work here; nothing was stopped or removed"; return 1; }
  strays; alive | xargs kill 2> /dev/null
  for i in $(seq 20); do [ -z "$(alive)" ] && break; sleep 0.5; done
  strays; alive | xargs kill -9 2> /dev/null; sleep 0.5
  [ -z "$(alive)" ] || { echo "STOP: still running: $(alive | paste -sd' ' -)"; return 1; }
  echo "all processes stopped"; rm -rf "${RUN:?}"; [ ! -e "$RUN" ] && echo "scratch removed"
  CHECKED= APP=; ls "$EVIDENCE"; echo "evidence: $EVIDENCE"; git -C "$REPO" --no-optional-locks status --short
}
cleanup
```

Expect `all processes stopped` and `scratch removed`. This also works after a crash or Ctrl-C. Keep `$EVIDENCE`. The checkout must show only your own changes.

## Report

Give each `want` line, the pictures you opened, console errors and the evidence path. Say that map tiles were drawn locally and that live forecasts, the deployed site and browsers other than Chrome were not covered. If the build or start failed, quote the error from the logs.
