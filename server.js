require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { Pool } = require('pg');

const app = express();

// Online: use the DATABASE_URL from Vercel. Local: use the PG* values from .env
const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } }
    : undefined
);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper: turn rows into a GeoJSON FeatureCollection
function toGeoJSON(rows) {
  return {
    type: 'FeatureCollection',
    features: rows.map(r => {
      const { geom, ...props } = r;
      return { type: 'Feature', geometry: JSON.parse(geom), properties: props };
    })
  };
}

// TEMPORARY: shows why the database connection fails. Delete after the problem is fixed.
app.get('/api/health', async (req, res) => {
  const hasDatabaseUrl = !!process.env.DATABASE_URL;
  try {
    const result = await pool.query('SELECT COUNT(*) FROM sports_facilities');
    res.json({ ok: true, count: result.rows[0].count, hasDatabaseUrl });
  } catch (e) {
    res.status(500).json({ ok: false, hasDatabaseUrl, error: e.message });
  }
});

// 1) All facilities
app.get('/api/facilities', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, facility_type, sector, sports, surface, access,
              lighting, open_hours, description,
              ST_AsGeoJSON(geom) AS geom
       FROM sports_facilities
       ORDER BY name`);
    res.json(toGeoJSON(rows));
  } catch (e) { console.error(e); res.status(500).json({ error: 'Database error' }); }
});

// 2) Study area boundary
app.get('/api/boundary', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, ST_AsGeoJSON(geom) AS geom FROM study_area');
    res.json(toGeoJSON(rows));
  } catch (e) { console.error(e); res.status(500).json({ error: 'Database error' }); }
});

// 3) Facilities near a point: /api/nearby?lat=33.67&lng=73.01&radius=500  (metres)
app.get('/api/nearby', async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const radius = parseFloat(req.query.radius) || 500;
    if (isNaN(lat) || isNaN(lng)) return res.status(400).json({ error: 'lat and lng needed' });
    const sql = `SELECT id, name, facility_type, sector, sports, surface, access,
                        lighting, open_hours, description,
                        ROUND(ST_Distance(geom::geography,
                              ST_SetSRID(ST_MakePoint($2,$1),4326)::geography)) AS distance_m,
                        ST_AsGeoJSON(geom) AS geom
                 FROM sports_facilities
                 WHERE ST_DWithin(geom::geography,
                       ST_SetSRID(ST_MakePoint($2,$1),4326)::geography, $3)
                 ORDER BY distance_m`;
    const { rows } = await pool.query(sql, [lat, lng, radius]);
    res.json(toGeoJSON(rows));
  } catch (e) { console.error(e); res.status(500).json({ error: 'Database error' }); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));