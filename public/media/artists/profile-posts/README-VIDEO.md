# Artist profile media (production)

## Carousel posts (multi-image, one grid tile)

A single gallery post can be a **swipeable carousel** (same full-screen / dialog layout as other posts):

- Set `mediaType: "carousel"` and `carouselUrls: ["/path/a.png", "/path/b.png", ...]` in the post model.
- `mediaUrl` should be the **first** image (used as the grid thumbnail).
- Assets live under `public/media/artists/profile-posts/` (e.g. `public/media/artists/profile-posts/Anyma/…` → URL `/media/artists/profile-posts/Anyma/…`).
- **Carousel + video slide**: optional `carouselSlideMeta` array (same length as `carouselUrls`) with `{ srcLow?: string; poster?: string }` on video-only indices. `srcLow` is a small progressive MP4 (e.g. 360p); `poster` is a WebP still for `<video poster>`. The player starts on `srcLow`, then upgrades to the main slide URL (see **Hugel** example in `ArtistProfile.tsx`).

### Hugel (`public/media/artists/profile-posts/hugel/`)

- Still assets are **WebP** (quality 82, ImageMagick `convert`).
- **`hugel (3-2).mp4`**: main clip re-encoded to **720p** short-side, H.264 + AAC, **`+faststart`** (~9.5 MB vs ~74 MB source).
- **`hugel (3-2)-low.mp4`**: 360p ladder for progressive start.
- **`hugel (3-2)-poster.webp`**: first frame for instant poster.

## Video posts

Posts support three ways to deliver video:

1. **`mediaUrl` (mp4)** — Single file. Autoplays muted inline; no automatic quality ladder (browser downloads one file).

2. **`hlsUrl` (recommended)** — Master **`.m3u8`** with multiple renditions (e.g. 240p → 360p → 720p).  
   - **Safari / iOS**: native HLS (system ABR; typically starts on a low rung).  
   - **Chrome, Firefox, Edge**: `hls.js` **locks the lowest bitrate** until `canplaythrough` (sustainably buffered for the current quality), then **enables ABR** so quality can climb. Initial bandwidth estimate is very conservative so the first seconds stay on the smallest rung.

3. **`mediaUrlLow` + `mediaUrl`** — Two progressive mp4s: the **low** file plays first; after it reaches **`canplaythrough`**, the app switches to **full** `mediaUrl`, and prefers **`canplaythrough`** on the high file before resuming (with timeouts as fallback). Encode `mediaUrlLow` as a tiny file (e.g. 240p / low bitrate) for a clear “blur-up” effect.

## Example HLS encoding (FFmpeg)

```bash
# Produce a master playlist + segments (adjust bitrates to taste)
ffmpeg -i input.mp4 \
  -filter_complex "[0:v]split=3[v1][v2][v3]; \
    [v1]scale=-2:360[v360]; \
    [v2]scale=-2:540[v540]; \
    [v3]scale=-2:720[v720]" \
  -map "[v360]" -c:v:0 libx264 -b:v:0 800k -maxrate:v:0 900k -bufsize:v:0 1200k \
  -map "[v540]" -c:v:1 libx264 -b:v:1 1400k -maxrate:v:1 1600k -bufsize:v:1 2100k \
  -map "[v720]" -c:v:2 libx264 -b:v:2 2800k -maxrate:v:2 3200k -bufsize:v:2 4200k \
  -map a:0 -map a:0 -map a:0 -c:a aac -b:a:0 96k -b:a:1 96k -b:a:2 96k \
  -f hls -hls_time 4 -hls_playlist_type vod \
  -hls_flags independent_segments \
  -hls_segment_filename "v%v/segment%03d.ts" \
  -master_pl_name master.m3u8 \
  -var_stream_map "v:0,a:0 v:1,a:1 v:2,a:2" \
  v%v/playlist.m3u8
```

Place `master.m3u8` and segment folders under `public/media/artists/profile-posts/` and set `hlsUrl: "/media/artists/profile-posts/artistName/master.m3u8"` on the post.

## UI performance (recommended)

- **`posterUrl`**: Optional JPEG/WebP (first frame or branded still). Mapped to `<video poster>` so the tile shows instantly while `mediaUrl` / HLS buffers; much cheaper than decoding video for the first paint.
- **Lazy media**: Gallery thumbnails and mobile feed players **do not attach** `src` / HLS until the tile or post is **near the viewport** (IntersectionObserver + generous `rootMargin`), so opening a profile with many clips does not start N parallel demuxers.
- **Feed HLS**: When loading is deferred, the player uses slightly **smaller HLS buffers** than the desktop dialog player to keep memory and main-thread work predictable during scroll.

## Autoplay & playback

Grid previews stay **muted**. In the full post player, playback starts **with sound** when the browser allows it (often after a tap, e.g. opening the post). If autoplay-with-sound is blocked, the app **falls back to muted** playback until the user taps the **speaker button** (bottom-right) to unmute. Videos **loop** with **no native controls**; **tap the video** to pause or resume; **mute/unmute only** via the corner button (after a policy fallback, that button also turns sound back on).
