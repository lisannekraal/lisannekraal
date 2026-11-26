# Hi, I'm Lisan

**Full-stack platform developer**

I build platforms that help people organise around what they share, like a marketplace for families or a booking system for a community.

## Stack

- **Languages:** TypeScript, JavaScript
- **Frontend:** React, Next.js, Astro, Tailwind CSS
- **Backend:** Node.js, GraphQL (Apollo)
- **Databases:** MariaDB, MongoDB
- **Maps:** MapLibre, Protomaps, Mapbox

## Projects

- **[The Family Table](https://the-familytable.com)** (live, pilot in Amsterdam): a marketplace for paid, home-cooked meals at other families' homes. Next.js, TypeScript, MariaDB, Stripe.
- **[Buurtsauna Löyly](https://buurtsaunaloyly.nl)** (in development): a booking and membership system for a community sauna in Amsterdam Noord. Next.js, TypeScript, MariaDB, Mollie.
- **[Catcalls of Amsterdam](https://github.com/lisannekraal/catcall)** (past, 2021): report, manage and visualise instances of street harassment. React, GraphQL, MongoDB, Mapbox.


## Contact

Open to new projects. Find me at [lisannekraal.com](https://lisannekraal.com).

---

## About this repo

This is the source of my personal site: a MapLibre globe on self-hosted Protomaps tiles, built with Astro, with my projects as pins on the map.

Needs Node 22+ and the `pmtiles` CLI (`brew install pmtiles`).

```sh
npm install
npm run tiles   # downloads the two tile files into public/tiles/ (about 85 MB, not in git)
npm run dev     # http://localhost:4321
```

Map data © OpenStreetMap contributors, tiles by Protomaps.
