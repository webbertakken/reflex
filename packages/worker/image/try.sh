#!/usr/bin/env bash
# Tries the image as Unraid runs it, with the flags and the folder of its template: `try.sh <image>`.
# It needs Docker, and root for a folder that belongs to nobody (99:100), as Unraid makes it.
set -euo pipefail
image=${1:?which image}
template="$(dirname "$0")/unraid.xml"
name=reflex-try
address=https://localhost:8443
key=$(openssl rand -hex 32)
data=$(mktemp -d)
sudo chown 99:100 "$data"

read -ra flags <<<"$(sed -nE 's|.*<ExtraParams>(.*)</ExtraParams>.*|\1|p' "$template")"
port=$(sed -nE 's|.*Target="([0-9]+)".*Type="Port".*|\1|p' "$template")
folder=$(sed -nE 's|.*Target="([^"]+)".*Type="Path".*|\1|p' "$template")
variables=()
while read -r variable; do
  case $variable in
    REFLEX_ADDRESS) variables+=(--env "$variable=$address") ;;
    REFLEX_KEY) variables+=(--env "$variable=$key") ;;
    # A field that is left empty in Unraid comes as an empty variable.
    *) variables+=(--env "$variable=") ;;
  esac
done < <(sed -nE 's|.*Target="([A-Z_]+)".*Type="Variable".*|\1|p' "$template")

end() {
  local code=$?
  [ "$code" = 0 ] || { echo '--- what it said'; docker logs "$name" 2>&1 | tail -40; }
  docker rm --force --volumes "$name" >/dev/null 2>&1 || true
  sudo rm -rf "$data"
  exit "$code"
}
trap end EXIT

ask() { sudo curl --silent --show-error --fail-with-body --cacert "$data/https/certificate.pem" "$@"; }

healthy() {
  for _ in $(seq 60); do
    [ "$(docker inspect --format '{{.State.Health.Status}}' "$name")" != healthy ] || return 0
    sleep 0.5
  done
  echo 'it never became healthy'
  return 1
}

must() {
  grep -q -- "$2" <<<"$1" || { echo "expected '$2' in: $1"; return 1; }
}

echo '1. It starts with the flags of the template, and becomes healthy.'
docker run --detach --name "$name" "${flags[@]}" --publish "8443:$port" --volume "$data:$folder" \
  "${variables[@]}" "$image" >/dev/null
healthy

echo '2. It opens to nobody without a key, and answers over HTTPS alone.'
[ "$(ask --output /dev/null --write-out '%{http_code}' "$address/" || true)" = 401 ]
if curl --silent --max-time 5 http://localhost:8443/; then echo 'it answered over HTTP'; exit 1; fi

echo '3. It keeps a line.'
makers=$(ask --request PUT --header "authorization: Bearer $key" "$address/mona" | jq -r .makers)
echo "::add-mask::$makers"
as_maker=(--header "authorization: Bearer $makers")
ask --request PUT "${as_maker[@]}" --data '{"users":"visits"}' "$address/mona/harbour"
ask --request PUT "${as_maker[@]}" --data '{"lasting":["api"]}' "$address/mona/harbour/sources"
tell() {
  ask --request POST "${as_maker[@]}" "$address/mona/harbour" --data \
    "{\"place\":\"server\",\"version\":\"1.0.4\",\"by\":\"person\",\"runs\":1,\"logs\":[{\"at\":$(date +%s)000,\"level\":\"error\",\"from\":\"api\",\"line\":\"$1\"}]}"
}
tell 'no room for the Ada'

echo '4. It still has that line after it was cut off.'
docker kill --signal KILL "$name" >/dev/null
docker start "$name" >/dev/null
healthy
must "$(ask "${as_maker[@]}" "$address/mona/harbour/logs")" 'no room for the Ada'

echo '5. It stops when it is asked to, also while somebody holds a connection open.'
tell 'the crane stands still'
sleep 60 | openssl s_client -quiet -connect localhost:8443 >/dev/null 2>&1 &
held=$!
sleep 1
before=$(date +%s)
docker stop "$name" >/dev/null
took=$(($(date +%s) - before))
kill "$held" 2>/dev/null || true
echo "   It took $took seconds, and ended with $(docker inspect --format '{{.State.ExitCode}}' "$name")."
[ "$took" -lt 10 ]
docker start "$name" >/dev/null
healthy
must "$(ask "${as_maker[@]}" "$address/mona/harbour/logs")" 'the crane stands still'

echo '6. It reaches others over HTTPS, so it can ask GitHub who somebody is.'
docker exec "$name" sh -c 'openssl s_client -verify_return_error -connect github.com:443 </dev/null >/dev/null 2>&1'

echo 'All of it holds.'
