# Orion Auth - interface web (Ente Auth web, sem alteracao do nucleo criptografico).
# Build a partir da RAIZ do repositorio:
#   docker build -f deploy/web/Dockerfile -t orion-auth-web:local .
# Estagio 1: compila os modulos wasm (Rust) e o app Next.js (export estatico).
# Estagio 2: Caddy fixado por digest, usuario nao-root, somente leitura.

ARG RUST_IMAGE=rust@sha256:47145dcd375f5f2a29b245a79009b5a341c6001cf42e9bff5f5e5ab9f4abf16a
ARG NODE_IMAGE=node@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e
ARG CADDY_IMAGE=caddy@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0

FROM ${NODE_IMAGE} AS node

# Simple Icons na mesma revisão usada pelo aplicativo Android.
FROM ${RUST_IMAGE} AS simple-icons
ARG SIMPLE_ICONS_SHA=6dcfdc2f58f6150d7b097b5cab158d27413f6366
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git \
 && git init -q /si && cd /si \
 && git fetch -q --depth 1 https://github.com/simple-icons/simple-icons.git ${SIMPLE_ICONS_SHA} \
 && git checkout -q FETCH_HEAD

FROM ${RUST_IMAGE} AS build
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
 && rustup target add wasm32-unknown-unknown \
 && apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY rust ./rust
COPY web ./web
WORKDIR /src/web

# Placeholder substituido em tempo de execucao (entrypoint) por ORION_API_ENDPOINT.
ARG ORION_API_PLACEHOLDER=https://orion-api-placeholder.invalid
ENV NEXT_PUBLIC_ENTE_ENDPOINT=${ORION_API_PLACEHOLDER} \
    NEXT_PUBLIC_ORION_DEFAULT_LOCALE=pt-BR \
    NEXT_PUBLIC_ORION_AUTOLOCK_MINUTES=5 \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=simple-icons /si /icons/simple
COPY mobile/apps/auth/assets/custom-icons /icons/custom
RUN node apps/auth/scripts/build-icon-catalog.mjs /icons/simple /icons/custom

RUN npm ci && npm run build:auth

FROM ${CADDY_IMAGE}
COPY --from=build /src/web/apps/auth/out /srv-src
COPY deploy/web/Caddyfile /etc/caddy/Caddyfile
COPY deploy/web/entrypoint.sh /entrypoint.sh
ENV ORION_API_PLACEHOLDER=https://orion-api-placeholder.invalid \
    XDG_DATA_HOME=/tmp/caddy-data XDG_CONFIG_HOME=/tmp/caddy-config
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["/bin/sh", "/entrypoint.sh"]
