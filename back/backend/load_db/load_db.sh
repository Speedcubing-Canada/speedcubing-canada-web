#!/usr/bin/env bash
set -euo pipefail

export PYTHONPATH=$(pwd)

if [ "$SCC_ENV" != "COMPUTE_ENGINE" ]
then
  echo "Emulating datastore."
  #$(gcloud beta emulators datastore env-init)
fi

echo "Deleting old exports"
python3 backend/load_db/delete_old_exports.py \
    --export_base=exports/
echo "Done deleting old exports"

SAVED_EXPORT=$(python3 backend/load_db/get_latest_export.py)
# This link redirects to a zip file named after the latest export. The WCA limits how
# often the link can be requested, so the download below uses the redirect target.
EXPORT_URL=$(curl -fsSIL -o /dev/null -w '%{url_effective}' https://www.worldcubeassociation.org/export/results/v2/tsv)
LATEST_EXPORT=$(grep -o 'WCA_export[0-9A-Za-z_]*' <<< "$EXPORT_URL") || {
  echo "No export name found in $EXPORT_URL" >&2
  exit 1
}

if [ "$SAVED_EXPORT" == "$LATEST_EXPORT" ]
then
  echo "Already have latest export $LATEST_EXPORT; nothing to download."
  # Avatars and delegates can change without a new export; refresh nightly.
  python3 backend/load_db/load_db.py --only_update_delegates --only_update_org_avatars
fi

if [ "$SAVED_EXPORT" != "$LATEST_EXPORT" ]
then
  echo "Downloading $LATEST_EXPORT"
  EXPORT_DIR="exports/$LATEST_EXPORT"
  mkdir -p exports/
  rm -rf ./$EXPORT_DIR
  mkdir $EXPORT_DIR
  ZIP_FILE="$EXPORT_DIR/$LATEST_EXPORT.tsv.zip"

  curl -f "$EXPORT_URL" > $ZIP_FILE
  unzip $ZIP_FILE -d $EXPORT_DIR
  rm $ZIP_FILE

  python3 backend/load_db/load_db.py \
      --old_export_id="$SAVED_EXPORT" \
      --new_export_id="$LATEST_EXPORT" \
      --export_base=exports/
fi

/usr/sbin/shutdown -h now
