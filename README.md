# BLEMENU

BLEMENU is a React-based digital menu experience for venue, restaurant, and hospitality brands that want a stronger mobile-first menu than a plain PDF or static image.

The current build ships a Klincher-themed pilot menu with bold branding, responsive layout, category filtering, and live search.

## Current App

This version includes:

- A branded hero section built around the Klincher pilot
- Responsive menu browsing for phone and desktop
- Category filters for fast scanning
- Live search across dishes and tags
- Structured menu content stored in a single data file

## Tech Stack

- React 18
- react-scripts 5
- CSS

## Project Structure

```text
BLEMENU/
├── public/
│   └── index.html
├── src/
│   ├── App.js
│   ├── index.css
│   ├── index.js
│   └── menuData.js
├── package.json
└── README.md
```

## Getting Started

1. Clone the repository.
2. Install dependencies:

```bash
npm install
```

3. Start the development server:

```bash
npm start
```

4. Open the app at `http://localhost:3000`.

## Production Build

```bash
npm run build
```

This creates the production bundle in the `build/` directory.

## Content Updates

Menu content lives in `src/menuData.js`.

Update that file when you want to:

- change dish names
- update descriptions
- adjust pricing
- add or remove categories
- tune the searchable tags

## Styling Updates

Visual styling lives in `src/index.css`.

That file controls:

- the dark Klincher-inspired palette
- hero layout
- responsive spacing
- menu section styling
- filter and search presentation

## Next Product Steps

Natural next upgrades for BLEMENU:

- QR-code entry flow
- admin-managed menu editing
- Supabase-backed menu storage
- venue-level theming per client
- ordering or reservation integration

## License

Copyright © 2026 Black Label Branding. All rights reserved.


## Black Label VIP dynamic menu setup

This repo is now the public menu app for:

```txt
https://menu.blacklabelvip.app/{slug}
```

It reads live hospitality event/menu data from the Hub Supabase tables:

- `hospitality_events`
- `hospitality_menu_sources`
- `hospitality_menu_items`
- `hospitality_event_menu_items`
- `venues`
- `artists`
- `hospitality_order_requests`

### Required Vercel environment variables

Set these in the BLEMENU Vercel project:

```txt
REACT_APP_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
REACT_APP_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

### Domain routing

`vercel.json` rewrites `/:slug` to the React app, so this works:

```txt
https://menu.blacklabelvip.app/klincher-afterparty-demo
```

### Hub link generator

In the Hub, event `public_base_url` should be:

```txt
https://menu.blacklabelvip.app
```

The final public link should be:

```txt
https://menu.blacklabelvip.app/{slug}
```

### Supabase support SQL

Run:

```txt
supabase_blemenu_public_support.sql
```

It updates old Vercel base URLs to the new domain and includes optional RLS policies if public reads/inserts are blocked.
