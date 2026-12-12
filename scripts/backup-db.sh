#!/usr/bin/env bash
# Database backup: roles, schema and data (auth users included), packed into one
# encrypted file. Runs nightly from .github/workflows/backup.yml; can also run by hand.
#
# Needs the Supabase CLI and Docker (the CLI runs pg_dump in a container).
#   SUPABASE_DB_URL     session pooler URL (Dashboard → Connect → Session pooler)
#   BACKUP_PASSPHRASE   encrypts the file; without it the backup can't be opened
# Where the file goes, one of:
#   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET  → private Cloudflare R2 bucket
#   BACKUP_DIR                                                        → a local folder
#
# Restore: see "Backups" in docs/environment.md.
set -euo pipefail
: "${SUPABASE_DB_URL:?SUPABASE_DB_URL is not set}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is not set}"

stamp=$(date -u +%Y-%m-%dT%H%MZ)
name="kahera-$stamp"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/$name"

supabase db dump --remote "$SUPABASE_DB_URL" --role-only -f "$work/$name/roles.sql"
supabase db dump --remote "$SUPABASE_DB_URL" -f "$work/$name/schema.sql"
# Two Supabase-internal storage tables that Kahera doesn't use can't be written on restore; leave them out.
supabase db dump --remote "$SUPABASE_DB_URL" --data-only --use-copy \
  -x storage.buckets_vectors -x storage.vector_indexes -f "$work/$name/data.sql"

# A dump that came out empty means something went wrong; don't store it as a good backup.
for f in roles schema data; do
  [ -s "$work/$name/$f.sql" ] || { echo "$f.sql is empty" >&2; exit 1; }
done

out="$work/$name.tar.gz.enc"
tar -C "$work" -czf - "$name" |
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE -out "$out"
echo "Backup $name.tar.gz.enc: $(du -h "$out" | cut -f1)"

if [ -n "${R2_BUCKET:-}" ]; then
  : "${R2_ACCOUNT_ID:?}" "${R2_ACCESS_KEY_ID:?}" "${R2_SECRET_ACCESS_KEY:?}"
  AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" \
  AWS_DEFAULT_REGION=auto AWS_REQUEST_CHECKSUM_CALCULATION=when_required \
    aws s3 cp "$out" "s3://$R2_BUCKET/$name.tar.gz.enc" \
      --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com" --only-show-errors
  echo "Uploaded to R2 bucket $R2_BUCKET"
elif [ -n "${BACKUP_DIR:-}" ]; then
  mkdir -p "$BACKUP_DIR"
  cp "$out" "$BACKUP_DIR/"
  echo "Saved to $BACKUP_DIR"
else
  echo "Set R2_BUCKET (and the other R2_ variables) or BACKUP_DIR" >&2
  exit 1
fi
