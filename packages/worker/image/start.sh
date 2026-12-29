#!/bin/sh
# Starts Reflex at home with keys, as the image does: docs/instructions/run-the-image.md.
# It sees that there is a key and a certificate, and then it is `workerd` itself, which hears when it has to stop.
set -eu
umask 077
cd "$(dirname "$0")"

https=data/https
key=$https/key.pem
certificate=$https/certificate.pem
maker='made by Reflex itself'

stop() {
  echo "Reflex did not start: $1" >&2
  exit 1
}

# The part of REFLEX_ADDRESS that a certificate names, without the scheme, the port and a path.
host_of() {
  rest=${1#https://}
  rest=${rest%%/*}
  case $rest in
    \[*) rest=${rest#\[} && echo "${rest%%\]*}" ;;
    *) echo "${rest%%:*}" ;;
  esac
}

# Whether this host is an IP address. A certificate and openssl take that by another name than they take a domain.
is_ip() {
  case $1 in
    *:*) true ;;
    *[!0-9.]*) false ;;
    *) true ;;
  esac
}

names() {
  if is_ip "$1"; then check=-checkip; else check=-checkhost; fi
  openssl x509 -in "$certificate" -noout "$check" "$1" | grep -q 'does match'
}

# Somebody else's certificate is theirs to renew. One of our own is made again once it no longer does.
needs_certificate() {
  [ -s "$certificate" ] || return 0
  openssl x509 -in "$certificate" -noout -subject | grep -q "$maker" || return 1
  ! openssl x509 -in "$certificate" -noout -checkend 2592000 >/dev/null || ! names "$host"
}

make_certificate() {
  if [ ! -s "$key" ]; then
    openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out "$key.new" 2>/dev/null
    mv "$key.new" "$key"
  fi
  if is_ip "$host"; then name=IP:$host; else name=DNS:$host; fi
  openssl req -x509 -key "$key" -out "$certificate.new" -days 3650 -subj "/CN=$maker" \
    -addext "subjectAltName=$name,DNS:localhost,IP:127.0.0.1" -addext 'extendedKeyUsage=serverAuth'
  mv "$certificate.new" "$certificate"
  echo "Reflex made a certificate for $host."
}

key_given=${REFLEX_KEY:-}
[ "${#key_given}" -ge 32 ] || stop 'REFLEX_KEY needs 32 characters or more, for it opens everything.'
case ${REFLEX_ADDRESS:-} in
  '') host=localhost ;;
  https://?*) host=$(host_of "$REFLEX_ADDRESS") ;;
  *) stop 'REFLEX_ADDRESS has to begin with https://, for Reflex answers over nothing else.' ;;
esac
mkdir -p "$https" 2>/dev/null && [ -w data ] && [ -w "$https" ] ||
  stop "user $(id -u) of group $(id -g) may not write to the folder of its data."

if needs_certificate; then make_certificate; fi
echo "The certificate has the $(openssl x509 -in "$certificate" -noout -fingerprint -sha256)"

exec ./workerd serve reflex.capnp --directory-path "data=$PWD/data" "$@"
