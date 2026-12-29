# Reflex at home with keys: docs/instructions/run-the-image.md. `yarn workspace @reflex/worker image` builds it.
FROM debian:trixie-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979

LABEL org.opencontainers.image.title="Reflex at home" \
  org.opencontainers.image.description="Keeps whole log lines and errors on a machine of your own, over HTTPS and with keys." \
  org.opencontainers.image.source="https://github.com/webbertakken/reflex" \
  org.opencontainers.image.licenses="MIT AND Apache-2.0"

RUN apt-get update \
  && apt-get install --yes --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/* \
  && install -d -o 99 -g 100 /reflex/data

WORKDIR /reflex
COPY --from=workerd workerd ./
COPY dist/worker.js image/reflex.capnp image/start.sh ./

# Nobody, as Unraid numbers it, so that its files belong to whom those of other containers do.
USER 99:100
VOLUME /reflex/data
EXPOSE 8443
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --start-interval=1s \
  CMD printf 'GET /_/ready HTTP/1.0\r\nHost: localhost\r\n\r\n' \
    | openssl s_client -quiet -connect 127.0.0.1:8443 2>/dev/null | grep -q '^HTTP/1'
CMD ["./start.sh"]
