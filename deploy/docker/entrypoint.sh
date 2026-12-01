#!/bin/sh
# Entrypoint of the atlas-infra image for the api (`node dist/main.js`) and the migrate Job.
# Secrets are mounted files (deploy/k8s): each NAME_FILE becomes NAME, and DATABASE_URL is built
# from DB_HOST/DB_PORT/DB_NAME/DB_USER, the bare password in DB_PASSWORD_FILE and the CNPG CA
# (node-postgres: sslmode=verify-full + sslrootcert). Passwords from gen-db-role.sh are
# alphanumeric, so they need no URL encoding. Nothing is printed.
set -eu
for name in JWT_ACCESS_SECRET JWT_REFRESH_SECRET OAUTH_STATE_SECRET GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET; do
  eval "file=\${${name}_FILE:-}"
  if [ -n "$file" ]; then
    value=$(cat "$file")
    export "$name=$value"
  fi
done
if [ -n "${DB_PASSWORD_FILE:-}" ]; then
  password=$(cat "$DB_PASSWORD_FILE")
  DATABASE_URL="postgresql://${DB_USER:?}:${password}@${DB_HOST:?}:${DB_PORT:-5432}/${DB_NAME:?}?sslmode=verify-full&sslrootcert=${DB_SSL_CA_FILE:?}"
  export DATABASE_URL
  unset password
fi
exec "$@"
