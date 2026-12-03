#!/usr/bin/env bash
# Verification de bout en bout de l'API MIHINANA (developpement local).
set -u
BASE="http://127.0.0.1:8787/api/v1"
COOKIE="/tmp/mi-cookies.txt"
PY="/c/Program Files/Python314/python"
rm -f "$COOKIE"

pass() { echo "OK   $1"; }
fail() { echo "FAIL $1"; }

json_get() { "$PY" -c "import json,sys;d=json.load(sys.stdin);print($1)" 2>/dev/null; }

curl -s -m 10 -c "$COOKIE" -H "Content-Type: application/json" -d '{"email":"aina@mihinana.mg","password":"demo1234"}' "$BASE/auth/login" > /tmp/me.json
NAME=$(json_get "d['user']['name']" < /tmp/me.json)
if [ "$NAME" = "Aina Rakotomalala" ]; then pass "connexion client"; else fail "connexion client ($(cat /tmp/me.json))"; fi

curl -s -m 10 -b "$COOKIE" "$BASE/restaurants/le-tsiky-grill" > /tmp/detail.json
ITEM1=$(json_get "d['menu'][0]['items'][0]['id']" < /tmp/detail.json)
ITEM2=$(json_get "d['menu'][1]['items'][0]['id']" < /tmp/detail.json)
RESTID=$(json_get "d['restaurant']['id']" < /tmp/detail.json)
[ -n "$ITEM1" ] && pass "fiche restaurant + menu" || fail "fiche restaurant"

curl -s -m 10 -b "$COOKIE" -H "Content-Type: application/json" \
  -d "{\"restaurantSlug\":\"le-tsiky-grill\",\"address\":\"Lot II B 45, Ambohipo\",\"lat\":-18.9252,\"lng\":47.5091,\"items\":[{\"itemId\":$ITEM1,\"qty\":2,\"choices\":[1]},{\"itemId\":$ITEM2,\"qty\":1,\"choices\":[]}],\"promo\":\"TSIKY10\",\"paymentMethod\":\"livraison\",\"notes\":\"Test automatique\"}" \
  "$BASE/orders" > /tmp/order.json
CODE=$(json_get "d['order']['code']" < /tmp/order.json)
TOTAL=$(json_get "d['order']['total']" < /tmp/order.json)
if [ -n "$CODE" ] && [ -n "$TOTAL" ]; then pass "creation commande $CODE ($TOTAL Ar)"; else fail "creation commande ($(cat /tmp/order.json))"; fi

curl -s -m 10 -b "$COOKIE" "$BASE/orders/$CODE" > /tmp/order-read.json
STATUS=$(json_get "d['order']['status']" < /tmp/order-read.json)
[ "$STATUS" = "en_attente" ] && pass "lecture commande" || fail "lecture commande ($STATUS)"

curl -s -m 10 -c "$COOKIE" -H "Content-Type: application/json" -d '{"email":"resto@mihinana.mg","password":"demo1234"}' "$BASE/auth/login" > /dev/null
curl -s -m 10 -b "$COOKIE" "$BASE/console" > /tmp/console.json
RNAME=$(json_get "d['restaurant']['name']" < /tmp/console.json)
ORDERID=$(json_get "d['orders'][0]['id']" < /tmp/console.json)
[ "$RNAME" = "Le Tsiky Grill" ] && pass "console restaurateur" || fail "console restaurateur ($(head -c 200 /tmp/console.json))"

curl -s -m 10 -b "$COOKIE" -X PATCH -H "Content-Type: application/json" \
  -d '{"status":"acceptee"}' "$BASE/orders/$ORDERID/status" > /tmp/status.json
NEWSTATUS=$(json_get "d['order']['status']" < /tmp/status.json)
[ "$NEWSTATUS" = "acceptee" ] && pass "acceptation commande" || fail "acceptation commande ($(head -c 200 /tmp/status.json))"

curl -s -m 10 -b "$COOKIE" -H "Content-Type: application/json" -d '{"code":"SMOKE10","percent":10,"label":"Smoke test"}' "$BASE/console/promotions" > /tmp/promo.json
PROMO=$(json_get "d['code']" < /tmp/promo.json)
[ "$PROMO" = "SMOKE10" ] && pass "creation promotion" || fail "creation promotion ($(head -c 200 /tmp/promo.json))"

curl -s -m 10 -c "$COOKIE" -H "Content-Type: application/json" -d '{"email":"admin@mihinana.mg","password":"demo1234"}' "$BASE/auth/login" > /dev/null
curl -s -m 10 -b "$COOKIE" "$BASE/admin/overview" > /tmp/admin.json
USERS=$(json_get "d['stats']['users']" < /tmp/admin.json)
[ -n "$USERS" ] && pass "vue administration ($USERS utilisateurs)" || fail "vue administration ($(head -c 200 /tmp/admin.json))"

curl -s -m 10 -b "$COOKIE" "$BASE/feed" > /tmp/feed.json
POSTS=$(json_get "len(d['posts'])" < /tmp/feed.json)
[ "${POSTS:-0}" -gt 0 ] && pass "fil communaute ($POSTS publications)" || fail "fil communaute"

curl -s -m 10 -b "$COOKIE" -H "Content-Type: application/json" -d '{"text":"Publication de test smoke","photo":"/images/food-2.jpg"}' "$BASE/posts" > /tmp/post.json
POSTID=$(json_get "d['post']['id']" < /tmp/post.json)
[ -n "$POSTID" ] && pass "publication" || fail "publication ($(head -c 200 /tmp/post.json))"

curl -s -m 10 -b "$COOKIE" -H "Content-Type: application/json" -d '{"text":"Commentaire de test"}' "$BASE/posts/$POSTID/comments" > /tmp/comment.json
COMMENTS=$(json_get "len(d['post']['comments'])" < /tmp/comment.json)
[ "${COMMENTS:-0}" -eq 1 ] && pass "commentaire" || fail "commentaire"

curl -s -m 10 -b "$COOKIE" -H "Content-Type: application/json" -d '{"rating":5,"text":"Avis de test smoke sur la fiche"}' "$BASE/restaurants/le-tsiky-grill/reviews" > /tmp/review.json
REVIEW=$(json_get "d.get('reviewId')" < /tmp/review.json)
[ -n "$REVIEW" ] && pass "ajout avis" || fail "ajout avis ($(head -c 200 /tmp/review.json))"

curl -s -m 10 -b "$COOKIE" -H "Content-Type: application/json" -d '{"label":"Test","line":"Analakely, Antananarivo","lat":-18.907,"lng":47.526}' "$BASE/addresses" > /tmp/address.json
OKADDR=$(json_get "d.get('ok')" < /tmp/address.json)
[ "$OKADDR" = "True" ] && pass "adresse" || fail "adresse"

echo "--- terminé ---"
