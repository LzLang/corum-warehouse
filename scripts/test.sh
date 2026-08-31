#!/bin/bash
# test.sh
# Tests the REST routes of the CORUM server against a running server instance.
# Prerequisite: server must already be running (see README: npm start), default port 3000.
#
# Usage: ./test.sh [BASE_URL]
#   BASE_URL optional, default: http://localhost:3000

BASE_URL="${1:-http://localhost:3000}"
PASS=0
FAIL=0

# Checks whether a route returns the expected HTTP status code.
# Optional 4th parameter: Accept header (default: application/json).
check_status() {
  local description="$1"
  local url="$2"
  local expected_status="$3"
  local accept_header="${4:-application/json}"

  actual_status=$(curl -s -o /tmp/test_response.json -w "%{http_code}" -H "Accept: $accept_header" -G "$url")

  if [ "$actual_status" == "$expected_status" ]; then
    echo "OK   [$actual_status] $description"
    PASS=$((PASS + 1))
  else
    echo "FAIL [$actual_status, expected $expected_status] $description"
    echo "     Response: $(cat /tmp/test_response.json)"
    FAIL=$((FAIL + 1))
  fi
}

# Additionally checks whether a given string appears in the response.
check_contains() {
  local description="$1"
  local url="$2"
  local expected_substring="$3"
  local accept_header="${4:-application/json}"

  body=$(curl -s -H "Accept: $accept_header" -G "$url")
  if echo "$body" | grep -q "$expected_substring"; then
    echo "OK   [contains \"$expected_substring\"] $description"
    PASS=$((PASS + 1))
  else
    echo "FAIL [does NOT contain \"$expected_substring\"] $description"
    echo "     Response: $body"
    FAIL=$((FAIL + 1))
  fi
}

# Checks a route with a JSON body on GET (course convention: search_arg),
# analogous to calls.sh from the lecture's reference repository.
check_search_arg() {
  local description="$1"
  local url="$2"
  local json_body="$3"
  local expected_status="$4"
  local accept_header="${5:-application/json}"

  actual_status=$(curl -s -o /tmp/test_response.json -w "%{http_code}" \
    -XGET --header "Content-Type: application/json" --header "Accept: $accept_header" \
    --data "$json_body" "$url")

  if [ "$actual_status" == "$expected_status" ]; then
    echo "OK   [$actual_status] $description"
    PASS=$((PASS + 1))
  else
    echo "FAIL [$actual_status, expected $expected_status] $description"
    echo "     Response: $(cat /tmp/test_response.json)"
    FAIL=$((FAIL + 1))
  fi
}

echo "Testing CORUM Warehouse API at $BASE_URL"
echo "=========================================="

# Wait until the server is reachable (max. 10 seconds) instead of testing
# immediately.
echo -n "Waiting for server..."
for i in $(seq 1 20); do
  if curl -s -o /dev/null "$BASE_URL/api"; then
    echo " ready."
    break
  fi
  if [ "$i" -eq 20 ]; then
    echo ""
    echo "ERROR: server not reachable at $BASE_URL (10s timeout)."
    echo "Is the server running? (e.g. 'npm start' in a separate terminal)"
    exit 1
  fi
  sleep 0.5
  echo -n "."
done

# --- API overview ---
check_status "GET /api returns 200" "$BASE_URL/api" "200"

# --- Complexes: getById ---
check_status "GET /api/complexes/1 returns 200" "$BASE_URL/api/complexes/1" "200"
check_status "GET /api/complexes/999999 returns 404 (does not exist)" "$BASE_URL/api/complexes/999999" "404"
check_status "GET /api/complexes/abc returns 400 (invalid ID)" "$BASE_URL/api/complexes/abc" "400"
check_contains "GET /api/complexes/1 contains BCL6" "$BASE_URL/api/complexes/1" "BCL6"

# --- Complexes: search (pagination, sorting, filter) ---
check_status "GET /api/complexes returns 200 (no filter)" "$BASE_URL/api/complexes" "200"
check_status "GET /api/complexes with pagination returns 200" \
  "$BASE_URL/api/complexes?page=2&limit=5" "200"
check_status "GET /api/complexes with sorting returns 200" \
  "$BASE_URL/api/complexes?sortBy=complex_name&sortOrder=asc" "200"
check_status "GET /api/complexes with simple filter returns 200" \
  "$BASE_URL/api/complexes?filter=organism%3DHuman" "200"
check_status "GET /api/complexes with AND/OR filter returns 200" \
  "$BASE_URL/api/complexes?filter=organism%3DHuman%20AND%20cell_line~HeLa" "200"
check_status "GET /api/complexes with invalid filter field returns 400" \
  "$BASE_URL/api/complexes?filter=not_a_real_field%3D1" "400"
check_contains "GET /api/complexes with invalid filter field names the field" \
  "$BASE_URL/api/complexes?filter=not_a_real_field%3D1" "not_a_real_field"

# --- Proteins: getById ---
check_status "GET /api/proteins/P41182 returns 200" "$BASE_URL/api/proteins/P41182" "200"
check_contains "GET /api/proteins/P41182 contains BCL6" "$BASE_URL/api/proteins/P41182" "BCL6"
check_status "GET /api/proteins/DOES_NOT_EXIST returns 404" "$BASE_URL/api/proteins/DOES_NOT_EXIST" "404"

# --- Proteins: search ---
check_status "GET /api/proteins with substring filter returns 200" \
  "$BASE_URL/api/proteins?filter=gene_name~NUP" "200"

# --- Content negotiation (Accept header controls JSON vs. server-rendered HTML) ---
check_status "GET /api/complexes/1 with Accept: text/html returns 200" \
  "$BASE_URL/api/complexes/1" "200" "text/html"
check_contains "GET /api/complexes/1 with Accept: text/html returns real HTML" \
  "$BASE_URL/api/complexes/1" "<!DOCTYPE html>" "text/html"
check_status "GET /api/complexes with Accept: text/html returns 200 (list view)" \
  "$BASE_URL/api/complexes?limit=5" "200" "text/html"
check_status "GET /api/proteins/P41182 with Accept: text/html returns 200" \
  "$BASE_URL/api/proteins/P41182" "200" "text/html"
check_status "GET /api/complexes/999999 with Accept: text/html still returns 404" \
  "$BASE_URL/api/complexes/999999" "404" "text/html"

# --- search_arg (course format, see SDAM_06_and_07_Data_Model_and_Server_Programming/calls.sh) ---
check_search_arg "search_arg with AND/like returns 200" \
  "$BASE_URL/api/complexes" \
  '{"search_arg": {"descendants":[{"field":"organism","op":"=","val":"Human"},{"field":"cell_line","op":"like","val":"%HeLa%"}],"op":"AND"}}' \
  "200"
check_search_arg "search_arg with AND/like returns 200 as HTML" \
  "$BASE_URL/api/complexes" \
  '{"search_arg": {"descendants":[{"field":"organism","op":"=","val":"Human"},{"field":"cell_line","op":"like","val":"%HeLa%"}],"op":"AND"}}' \
  "200" "text/html"
check_search_arg "search_arg with invalid field returns 400" \
  "$BASE_URL/api/complexes" \
  '{"search_arg": {"field":"not_a_real_field","op":"=","val":"x"}}' \
  "400"
check_search_arg "GET without search_arg still returns 200 (as in the course example)" \
  "$BASE_URL/api/complexes" '{}' "200"

# --- Simple field parameters (classic HTML <form method="get">, no JS) ---
check_status "GET /api/complexes?organism=Human (classic form field) returns 200" \
  "$BASE_URL/api/complexes?organism=Human" "200"
check_status "GET /api/complexes?organism=Human&cell_line=HeLa (multiple fields, implicit AND) returns 200" \
  "$BASE_URL/api/complexes?organism=Human&cell_line=HeLa" "200"
check_contains "Server-rendered HTML view contains the <form> element" \
  "$BASE_URL/api/complexes" "<form action=\"/api/complexes\"" "text/html"
check_contains "Form values are retained in the field after search (sticky form)" \
  "$BASE_URL/api/complexes?organism=Human" 'name="organism" value="Human"' "text/html"

echo "=========================================="
echo "Result: $PASS passed, $FAIL failed"

if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
exit 0