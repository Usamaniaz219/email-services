#!/usr/bin/env bash
# Tests for send-guard.mjs. Run: bash .claude/hooks/test-send-guard.sh
H="${1:-$(dirname "$0")/send-guard.mjs}"; pass=0; fail=0
t() { # name, expected exit, MY_EMAIL, stdin
  out=$(printf '%s' "$4" | MY_EMAIL="$3" node "$H" 2>&1); code=$?
  if [ "$code" = "$2" ]; then pass=$((pass+1)); echo "PASS  $1"; else fail=$((fail+1)); echo "FAIL  $1 (got $code, want $2): $out"; fi
}
S='"tool_name":"mcp__resend__send-email"'
t "test address allowed"            0 me@example.com "{$S,\"tool_input\":{\"to\":\"delivered@resend.dev\"}}"
t "own address allowed"             0 me@example.com "{$S,\"tool_input\":{\"to\":[\"me@example.com\"]}}"
t "own address, other case"         0 me@example.com "{$S,\"tool_input\":{\"to\":\"Me@Example.com\"}}"
t "uppercase test domain"           0 me@example.com "{$S,\"tool_input\":{\"to\":\"Delivered@RESEND.DEV\"}}"
t "real address blocked"            2 me@example.com "{$S,\"tool_input\":{\"to\":\"real@gmail.com\"}}"
t "comma list smuggling"            2 me@example.com "{$S,\"tool_input\":{\"to\":\"real@gmail.com, test@resend.dev\"}}"
t "semicolon list smuggling"        2 me@example.com "{$S,\"tool_input\":{\"to\":\"real@gmail.com;test@resend.dev\"}}"
t "display name form"               2 me@example.com "{$S,\"tool_input\":{\"to\":\"Real <real@gmail.com>, a@resend.dev\"}}"
t "bcc real blocked"                2 me@example.com "{$S,\"tool_input\":{\"to\":\"a@resend.dev\",\"bcc\":[\"real@gmail.com\"]}}"
t "object recipient real"           2 me@example.com "{$S,\"tool_input\":{\"to\":[{\"email\":\"real@gmail.com\"}]}}"
t "no MY_EMAIL blocks"              2 ""             "{$S,\"tool_input\":{\"to\":\"a@resend.dev\"}}"
t "malformed JSON blocks"           2 me@example.com "not json"
t "missing tool_input blocks"       2 me@example.com "{$S}"
t "non-string recipient blocks"     2 me@example.com "{$S,\"tool_input\":{\"to\":[42]}}"
t "no recipients blocks"            2 me@example.com "{$S,\"tool_input\":{}}"
t "batch: one real blocks"          2 me@example.com '{"tool_name":"mcp__resend__send-batch-emails","tool_input":{"emails":[{"to":"a@resend.dev"},{"to":"real@gmail.com"}]}}'
t "batch: all test allowed"         0 me@example.com '{"tool_name":"mcp__resend__send-batch-emails","tool_input":{"emails":[{"to":"a@resend.dev"},{"to":["b@resend.dev"]}]}}'
t "broadcast always blocked"        2 me@example.com '{"tool_name":"mcp__resend__send-broadcast","tool_input":{}}'
t "read-only tool allowed"          0 me@example.com '{"tool_name":"mcp__resend__list-emails","tool_input":{}}'
echo "$pass passed, $fail failed"
exit $(( fail > 0 ))
