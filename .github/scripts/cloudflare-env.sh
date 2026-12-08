#!/usr/bin/env bash
# Retrouve, avec le jeton d'API, le compte Cloudflare et son sous-domaine workers.dev, puis en déduit
# les adresses du staging et de la production. Rien de tout cela n'est écrit dans le dépôt, qui est public.
#
# Entrées : CLOUDFLARE_API_TOKEN ; ACCOUNT_ID si le jeton voit plusieurs comptes ; MASK=1 pour masquer (***)
# ces valeurs dans les journaux. Exporte pour les étapes suivantes du job : CLOUDFLARE_ACCOUNT_ID,
# WORKERS_DOMAIN, STAGING_URL, STAGING_WEB_URL, STAGING_API_URL, PRODUCTION_API_URL, PRODUCTION_WEB_URL.
#
# Avec ACCESS=1 : lit aussi de quoi passer Cloudflare Access, qui protège le staging et les aperçus de PR.
# Ces valeurs sont rangées dans l'espace KV « jewish-sbh-ci » du compte (voir docs/CI.md) et exportées sous
# CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET (jeton de service, toujours masqué), ACCESS_TEAM_DOMAIN et
# ACCESS_AUD (que le Worker du staging utilise pour vérifier les requêtes).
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
  # Staging : l'app web et l'API à la même adresse, l'API sous /api.
  echo "STAGING_URL=https://jewish-sbh-staging.$subdomain.workers.dev"
  echo "STAGING_WEB_URL=https://jewish-sbh-staging.$subdomain.workers.dev"
  echo "STAGING_API_URL=https://jewish-sbh-staging.$subdomain.workers.dev/api"
  echo "PRODUCTION_API_URL=https://jewish-sbh-api.$subdomain.workers.dev"
  echo "PRODUCTION_WEB_URL=https://jewish-sbh-web.$subdomain.workers.dev"
} >> "${GITHUB_ENV:-/dev/stdout}"

if [ "${ACCESS:-0}" = "1" ]; then
  # L'identifiant d'un espace KV n'est pas un secret : sans jeton d'API, il ne donne accès à rien.
  values="/accounts/$account/storage/kv/namespaces/${CI_KV_NAMESPACE:-4a8a3df60c5244c88b0f91f80407018e}/values"
  read_kv() {
    cf "$values/$1" || {
      echo "::error::Lecture de « $1 » impossible dans l'espace KV jewish-sbh-ci : le jeton CLOUDFLARE_API_TOKEN doit avoir la permission Workers KV Storage, et l'espace doit exister. Voir docs/CI.md." >&2
      exit 1
    }
  }
  client_id=$(read_kv staging-access-client-id)
  client_secret=$(read_kv staging-access-client-secret)
  team_domain=$(read_kv staging-access-team-domain)
  aud=$(read_kv staging-access-aud)
  echo "::add-mask::$client_secret"
  echo "::add-mask::$client_id"
  if [ "${MASK:-0}" = "1" ]; then
    echo "::add-mask::${team_domain#https://}"
    echo "::add-mask::$aud"
  fi
  {
    echo "CF_ACCESS_CLIENT_ID=$client_id"
    echo "CF_ACCESS_CLIENT_SECRET=$client_secret"
    echo "ACCESS_TEAM_DOMAIN=$team_domain"
    echo "ACCESS_AUD=$aud"
  } >> "${GITHUB_ENV:-/dev/stdout}"
fi
