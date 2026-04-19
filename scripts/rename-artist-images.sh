#!/usr/bin/env bash
# Replace every space in filenames with a dash (-) in public/media/artists/list
# Run from repo root: bash scripts/rename-artist-images.sh

set -e
DIR="public/media/artists/list"
[ -d "$DIR" ] || { echo "Directory $DIR not found."; exit 1; }

cd "$DIR"
renamed=0
for f in *; do
  [ -f "$f" ] || continue
  newname=$(echo "$f" | sed 's/ /-/g')
  if [ "$f" != "$newname" ]; then
    mv -v "$f" "$newname"
    ((renamed++)) || true
  fi
done
echo "Done. Renamed $renamed file(s)."
