## Tazaker – Event Ticketing Platform

Tazaker is a modern web app for discovering events and buying tickets. The UI is inspired by contemporary music and streaming apps, with a bright hero banner, clean typography, and mobile-friendly layouts.

This project is built with **React + TypeScript**, **Vite**, **Tailwind CSS**, and **React Router**.

---

## Features

- **Home page**
  - Hero banner and/or featured carousel showcasing top events.
  - Sections that promote the mobile app experience.
  - Organizer-focused section encouraging vendors to publish their events.
  - Footer with links and legal information.
- **Event discovery**
  - Events listing page with cards showing event name, date, location, and pricing.
  - Event detail page with hero banner, description, ticket options, and a “Get tickets” style CTA.
- **Vendor / Organizer portal**
  - Vendor dashboard with an overview of events and key metrics.
  - Create event page for organizers to publish new events.
  - Vendor events list, orders list, and analytics views.
  - Individual vendor event detail view.
- **Support & info pages**
  - Help / FAQ page.
  - “How it works” page explaining the Tazaker flow for attendees and organizers.
- **Layout**
  - Main navigation header and footer.
  - Global hero sections and promotional sections reused across pages.

---

## Tech Stack

- **Framework**: React + TypeScript
- **Build tool**: Vite
- **Routing**: React Router (`react-router-dom`)
- **Styling**: Tailwind CSS + custom utility classes in `index.css`
- **State / context**:
  - `LanguageContext` for managing the current language where needed.
- **UI components**:
  - Local, project-specific components under `src/components`
  - Reusable UI primitives under `src/components/ui` (e.g. `Button`)

---

## Project Structure

High-level structure:

- `index.html` – Base HTML template for Vite.
- `src/main.tsx` – React entry point, mounts the app.
- `src/App.tsx` (or router file) – Top-level application component and route definitions.
- `src/index.css` – Tailwind base styles and global CSS.

### Components (`src/components`)

Some important components:

- `Navigation.tsx` – Top navigation bar; appears on main pages.
- `HeroBanner.tsx` – Anghami-style yellow hero with image, “Get tickets now” top CTA, main heading, and stripes at the bottom.
- `HeroBowtieCarousel.tsx` – Home desktop hero (bow-tie clip + 3-card carousel); see `.cursor/rules/home-desktop-hero-lock.mdc`.
- `FeaturedCarousel.tsx` – Carousel of featured events used at the top of `Home`.
- `FeaturedArtists.tsx` – Section that highlights artists or events under the hero.
- `AppPromoSection.tsx` – **Disabled** (returns `null`). Previously contained:
  - “LOOKING TO GO OUT? ALL THE EVENTS YOU LOVE ARE RIGHT THERE!”
  - “DISCOVER THE BEST EVENTS IN TOWN”
  - “RESELL YOUR TICKET IF YOU CAN'T MAKE IT”
  These blocks were removed as per current design.
- `OrganizerSection.tsx` – Explains benefits and flow for organizers/vendors.
- `Footer.tsx` – Site-wide footer with links and branding.
- `ScrollReveal.tsx` – Wrapper that animates sections as they come into view.
- `components/ui/Button.tsx` and others – Reusable UI primitives.

### Pages (`src/pages`)

Route-level pages:

- `Home.tsx`
  - Uses `Navigation`, `FeaturedCarousel`, `FeaturedArtists`, `AppPromoSection`, `OrganizerSection`, and `Footer`.
  - Background gradients and gloss effects for the hero area.
- `EventDetail.tsx`
  - Shows the full details for a single event.
  - Contains ticket, description, and related information.
- `Help.tsx`
  - Support / FAQ style content.
- `HowItWorks.tsx`
  - Explains how Tazaker works for attendees and organizers.

#### Vendor pages (`src/pages/vendor`)

- `VendorDashboardContent.tsx`
  - Main vendor dashboard layout and key stats.
- `VendorEvents.tsx`
  - Vendor list of events with management actions.
- `VendorEventDetail.tsx`
  - Detailed view for a single vendor event.
- `VendorCreateEvent.tsx`
  - Form for creating or editing an event.
- `VendorOrders.tsx`
  - Table or list of ticket orders.
- `VendorAnalytics.tsx`
  - Metrics and charts related to performance.
- `VendorPR.tsx`
  - PR/marketing-oriented page for vendors.

### Context (`src/contexts`)

- `LanguageContext.tsx`
  - Provides language state and a way to switch languages.
  - Components can consume this to show translated copy (current implementation still uses a lot of English hard-coded text, which can be migrated later).

---

## Routing

Routing is handled by React Router. Typical routes include:

- `/` – Home page.
- `/events` – Events listing / discovery.
- `/events/:id` – Single event detail.
- `/help` – Help & FAQ.
- `/how-it-works` – Explainer.
- `/vendor` – Vendor dashboard root.
- `/vendor/events` – Vendor events list.
- `/vendor/events/:id` – Vendor event detail.
- `/vendor/create` – Create event.
- `/vendor/orders` – Orders.
- `/vendor/analytics` – Analytics dashboard.

Check the router definition (commonly in `App.tsx`) for the exact routing configuration in this codebase.

---

## Styling & Design System

- Tailwind classes handle most layout, spacing, and typography.
- Brand identity is expressed via:
  - Bright yellow hero (`HeroBanner`) using color `#D4F700`.
  - Accent stripes with cyan, magenta, green, and yellow at the bottom of the hero banner.
  - Dark background (`#0a0a0a`) for main content areas.
- Fonts:
  - `font-heading` for display headings.
  - `font-sans` for regular text.

---

## Development

### Prerequisites

- Node.js (LTS)
- npm or yarn

### Install dependencies

```bash
npm install
```

### Run the dev server

```bash
npm run dev
```

Open the URL from the terminal (usually `http://localhost:5173`).

### Build for production

```bash
npm run build
```

### Preview the production build

```bash
npm run preview
```

**Important:** The built site still loads events, artists, festivals, and organizers from the **API server**. If you see "Failed to fetch" or "0 artists":

1. **Start the API** (in a separate terminal):
   ```bash
   cd server && npm run dev
   ```
   The API must be running on `http://localhost:3001` when you open the site.

2. **If you open the site from another machine** (e.g. from Windows while the app runs on a server), the built bundle uses `localhost:3001`, which points to the viewer’s machine. Create a `.env` in the project root with the API URL of the machine that runs the server, then rebuild:
   ```bash
   # .env (then run npm run build again)
   VITE_API_BASE_URL=http://YOUR_SERVER_IP:3001
   ```

### Deploying on Ubuntu (stage007.tazaker.co) – nginx + API + images

The production build sets **`VITE_API_BASE_URL=/api`** (see `.env.production`). Nginx must proxy **`/api/`** to Node on port 3001 (see `server/nginx-https.conf`). The browser then calls `https://your-domain/api/events`, etc.—same host, no separate `api.*` subdomain required.

If you still see **Failed to fetch**, check: (1) nginx includes the `location /api/` block, (2) Node is listening on 3001, (3) you rebuilt after changing `.env.production`.

1. **Build** (from project root):
   ```bash
   npm run build
   ```

2. **Run the server** (serves `dist/` + API on port 3001):
   ```bash
   npm run serve
   ```
   Or: `cd server && npm run dev` (with watch). Keep this running (e.g. with pm2).

3. **Open from any PC:**  
   **http://stage007.tazaker.co:3001** (or your server IP:3001).  
   You get the site, event data from MySQL, and images (e.g. `/images/events/placeholder.svg`, hero banners, logos).

4. **Firewall:** Allow **TCP 3001** on the server / security group so the port is reachable.

---

## Linting & Quality

If lint scripts are configured in `package.json`, you can run:

```bash
npm run lint
```

Resolve any reported issues before committing changes.

---

## Extending the App

- **Add a new page**
  1. Create a component in `src/pages`.
  2. Register it as a route in the router.
  3. Optionally add navigation links in `Navigation` or `Footer`.
- **Add a shared component**
  1. Create it in `src/components`.
  2. Import and use it where needed.
- **Customize branding**
  - Update Tailwind config and/or `index.css` colors.
  - Adjust hero and key components (`HeroBanner`, `Navigation`, `Footer`, etc.).

---

## Design Notes

- The promo copy blocks:
  - “Looking to go out? All the events you love are right there!”
  - “Discover the best events in town”
  - “Resell your ticket if you can't make it”
  have been explicitly **removed** from the UI by disabling `AppPromoSection`. Reintroduce them only if required by future design updates.

