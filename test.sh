#!/bin/bash
BASE_URL="${1:-http://localhost:3000}"
PASS=0
FAIL=0

check_status() {
  local description="$1" url="$2" expected="$3"
  local actual=$(curl -s -o /dev/null -w "%{http_code}" "$url")
  if [ "$actual" == "$expected" ]; then
    echo "OK   [$actual] $description"; PASS=$((PASS + 1))
  else
    echo "FAIL [$actual, erwartet $expected] $description"; FAIL=$((FAIL + 1))
  fi
}

echo "Waiting for server..."
for i in $(seq 1 20); do
  curl -s -o /dev/null "$BASE_URL/api" && break
  sleep 0.5
done

check_status "GET /api throws 200" "$BASE_URL/api" "200"
check_status "GET /api/complexes/1 throws 200" "$BASE_URL/api/complexes/1" "200"
check_status "GET /api/complexes/999999 throws 404" "$BASE_URL/api/complexes/999999" "404"

echo "Results: $PASS passed, $FAIL failed"
[ "$FAIL" -gt 0 ] && exit 1
exit 0
