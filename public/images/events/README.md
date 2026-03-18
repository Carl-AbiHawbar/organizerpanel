# Event media (public)

**placeholder.svg** – A generic gray “no image” SVG (picture-frame icon). The app uses it when the database has no image path or the image fails to load.

**Section images** – The app uses images from **`/explore-drop-down/`** for each explore section (Artists, Organizers, Festivals, Concerts). The database references:
- **Artists** → `/explore-drop-down/artist.jpg`
- **Organizers** → `/explore-drop-down/exploreDD-org(orange).jpg`
- **Festivals** → `/explore-drop-down/festival.jpg`
- **Concerts** → `/explore-drop-down/concert.jpg`

To use your own images: put files in `public/explore-drop-down/` or `public/images/events/`, then set the path in the DB (`events.image`, `artists.image_url`, `organizers.logo_url`) and rebuild.
