# Event media (public)

**placeholder.svg** – A generic gray “no image” SVG (picture-frame icon). The app uses it when the database has no image path or the image fails to load.

**Section images** – The app uses images from **`/media/navigation/explore-dropdown/`** for each explore section (Artists, Organizers, Festivals, Concerts). The database references:
- **Artists** → `/media/navigation/explore-dropdown/artist.jpg`
- **Organizers** → `/media/navigation/explore-dropdown/exploreDD-org(orange).jpg`
- **Festivals** → `/media/navigation/explore-dropdown/festival.jpg`
- **Concerts** → `/media/navigation/explore-dropdown/concert.jpg`

To use your own images: put files in `public/media/navigation/explore-dropdown/` or `public/media/images/events/`, then set the path in the DB (`events.image`, `artists.image_url`, `organizers.logo_url`) and rebuild.
