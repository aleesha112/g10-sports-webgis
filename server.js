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

// TEMPORARY: check database connectivity; remove after the issue is fixed.
app.get('/api/health', async (req, res) => {
  const hasDatabaseUrl = !!process.env.DATABASE_URL;
  try {
    const result = await pool.query('SELECT COUNT(*) FROM sports_facilities');
    res.json({ ok: true, count: result.rows[0].count, hasDatabaseUrl });
  } catch (e) {
    console.error('Database health check failed:', e);
    res.status(500).json({ ok: false, hasDatabaseUrl, error: 'Database query failed' });
  }
});

// 1) All facilities (optional filters: ?type=&access=&lighting=true)
app.get('/api/facilities', async (req, res) => {
  try {
    const { type, access, lighting } = req.query;
    const where = [];
    const vals = [];
    if (type)     { vals.push(type);   where.push(`facility_type = $${vals.length}`); }
    if (access)   { vals.push(access); where.push(`access = $${vals.length}`); }
    if (lighting === 'true') where.push('lighting = TRUE');
    const sql = `SELECT id, name, facility_type, sector, sports, surface, access,
                        lighting, open_hours, description,
                        ST_AsGeoJSON(geom) AS geom
                 FROM sports_facilities
                 ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
                 ORDER BY name`;
    const { rows } = await pool.query(sql, vals);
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

// 4) Add a new facility (dynamic: data goes straight into PostGIS)
app.post('/api/facilities', async (req, res) => {
  try {
    const f = req.body;
    if (!f.name || f.lat == null || f.lng == null)
      return res.status(400).json({ error: 'name, lat and lng needed' });
    const { rows } = await pool.query(
      `INSERT INTO sports_facilities
       (name, facility_type, sports, surface, access, lighting, open_hours, description, geom)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8, ST_SetSRID(ST_MakePoint($10,$9),4326))
       RETURNING id`,
      [f.name, f.facility_type, f.sports, f.surface, f.access,
       !!f.lighting, f.open_hours, f.description, f.lat, f.lng]);
    res.status(201).json({ id: rows[0].id });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Database error' }); }
});

// 5) Delete a facility
app.delete('/api/facilities/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM sports_facilities WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Database error' }); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
