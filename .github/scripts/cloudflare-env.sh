#!/usr/bin/env bash
# Retrouve, avec le jeton d'API, le compte Cloudflare et son sous-domaine workers.dev, puis en déduit
# les adresses du staging et de la production. Rien de tout cela n'est écrit dans le dépôt, qui est public.
#
# Entrées : CLOUDFLARE_API_TOKEN ; ACCOUNT_ID si le jeton voit plusieurs comptes ; MASK=1 pour masquer (***)
# ces valeurs dans les journaux. Exporte pour les étapes suivantes du job : CLOUDFLARE_ACCOUNT_ID,
# WORKERS_DOMAIN, STAGING_API_URL, STAGING_WEB_URL, PRODUCTION_API_URL, PRODUCTION_WEB_URL.
set -euo pipefail

: "${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN est requis}"
api="https://api.cloudflare.com/client/v4"
cf() { curl --fail --silent --show-error --header "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "$api$1"; }

accounts=$(cf "/accounts")
if [ -n "${ACCOUNT_ID:-}" ]; then
  account="$ACCOUNT_ID"
elif [ "$(jq '.result | length' <<<"$accounts")" = "1" ]; then
  account=$(jq -r '.result[0].id' <<<"$accounts")
else
  echo "::error::Le jeton donne accès à plusieurs comptes Cloudflare (ou à aucun) : ajoute le secret CLOUDFLARE_ACCOUNT_ID."
  exit 1
fi
subdomain=$(cf "/accounts/$account/workers/subdomain" | jq -r '.result.subdomain')
if [ -z "$subdomain" ] || [ "$subdomain" = "null" ]; then
  echo "::error::Le compte Cloudflare n'a pas de sous-domaine workers.dev."
  exit 1
fi

if [ "${MASK:-0}" = "1" ]; then
  echo "::add-mask::$account"
  echo "::add-mask::$subdomain"
  jq -r --arg id "$account" '.result[] | select(.id == $id) | .name' <<<"$accounts" | while read -r name; do
    [ -n "$name" ] && echo "::add-mask::$name"
  done
fi

{
  echo "CLOUDFLARE_ACCOUNT_ID=$account"
  echo "WORKERS_DOMAIN=$subdomain.workers.dev"
  echo "STAGING_API_URL=https://jewish-sbh-api-staging.$subdomain.workers.dev"
  echo "STAGING_WEB_URL=https://jewish-sbh-web-staging.$subdomain.workers.dev"
  echo "PRODUCTION_API_URL=https://jewish-sbh-api.$subdomain.workers.dev"
  echo "PRODUCTION_WEB_URL=https://jewish-sbh-web.$subdomain.workers.dev"
} >> "${GITHUB_ENV:-/dev/stdout}"
