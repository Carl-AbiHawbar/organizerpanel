-- One-time: legacy rows used /artist-listV2/... while static files live at /media/artists/list/...
-- Run on production MySQL if you still have old image_url values (optional after frontend normalize).
UPDATE artists
SET image_url = CONCAT('/media/artists/list/', SUBSTRING(image_url, 16))
WHERE image_url LIKE '/artist-listV2/%';
