# Dynamic Web GIS - Sports Grounds and Facilities, G-10 Islamabad

## Setup (pgAdmin)
Database name: **g10_sports**
1. Install Node.js and PostgreSQL with PostGIS.
2. pgAdmin > right click Databases > Create > Database > name `g10_sports`  (or run `CREATE DATABASE g10_sports;` in a Query Tool on `postgres`).
3. Select `g10_sports` > Tools > Query Tool > open `db/schema.sql` > press F5.
   Check:  `SELECT COUNT(*) FROM sports_facilities;`  -> 26
4. Copy `.env.example` to `.env` and put your password.
5. `npm install`
6. `npm start`
7. Open http://localhost:3000

## API
| Method | URL | Use |
|---|---|---|
| GET | /api/facilities | All facilities (GeoJSON). Filters: type, access, lighting |
| GET | /api/boundary | G-10 boundary |
| GET | /api/nearby?lat=&lng=&radius= | Facilities inside a radius |
| POST | /api/facilities | Add a facility |
| DELETE | /api/facilities/:id | Delete a facility |
