-- Run in psql:  CREATE DATABASE g10_sports;  then connect to it and run this file.
CREATE EXTENSION IF NOT EXISTS postgis;

DROP TABLE IF EXISTS sports_facilities;
DROP TABLE IF EXISTS study_area;

CREATE TABLE study_area (
  id    SERIAL PRIMARY KEY,
  name  VARCHAR(50),
  geom  GEOMETRY(Polygon, 4326)
);

CREATE TABLE sports_facilities (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(150) NOT NULL,
  facility_type VARCHAR(60),
  sector        VARCHAR(10) DEFAULT 'G-10',
  sports        VARCHAR(150),
  surface       VARCHAR(50),
  access        VARCHAR(30),
  lighting      BOOLEAN,          -- NULL = not surveyed
  open_hours    VARCHAR(60),
  description   TEXT,
  geom          GEOMETRY(Point, 4326) NOT NULL
);

CREATE INDEX sports_geom_idx ON sports_facilities USING GIST (geom);
CREATE INDEX study_geom_idx  ON study_area USING GIST (geom);

-- Rough G-10 box that covers all points. Replace with the real sector boundary.
INSERT INTO study_area (name, geom) VALUES (
  'G-10',
  ST_GeomFromText('POLYGON((73.0090 33.6670, 73.0265 33.6670, 73.0265 33.6885, 73.0090 33.6885, 73.0090 33.6670))', 4326)
);

-- Data collected from G-10.kml (made by db/kml_to_sql.py)
INSERT INTO sports_facilities (name, facility_type, sports, geom) VALUES
('Fit Zone Gym', 'Gym / fitness club', 'Fitness, weight training', ST_SetSRID(ST_MakePoint(73.0134562, 33.6691185), 4326)),
('Muscle Mania Gym Islamabad', 'Gym / fitness club', 'Fitness, weight training', ST_SetSRID(ST_MakePoint(73.0155944, 33.6751403), 4326)),
('Muscle UP Fitness Club', 'Gym / fitness club', 'Fitness, weight training', ST_SetSRID(ST_MakePoint(73.0125259, 33.6686255), 4326)),
('Power Pumpers Gym', 'Gym / fitness club', 'Fitness, weight training', ST_SetSRID(ST_MakePoint(73.0198852, 33.6736298), 4326)),
('Warriors fitness club', 'Gym / fitness club', 'Fitness, weight training', ST_SetSRID(ST_MakePoint(73.0161326, 33.6763288), 4326)),
('Red Iron Gym', 'Gym / fitness club', 'Fitness, weight training', ST_SetSRID(ST_MakePoint(73.0250534, 33.6754077), 4326)),
('Fitnessbreak studio', 'Gym / fitness club', 'Fitness, weight training', ST_SetSRID(ST_MakePoint(73.0193377, 33.6765262), 4326)),
('G-10 Cricket Ground', 'Cricket ground', 'Cricket', ST_SetSRID(ST_MakePoint(73.018574, 33.672797), 4326)),
('Bhatti Market Ground G-10/3', 'Open ground', NULL, ST_SetSRID(ST_MakePoint(73.0164145, 33.6817072), 4326)),
('Cricket Ground', 'Cricket ground', 'Cricket', ST_SetSRID(ST_MakePoint(73.01393, 33.68668), 4326)),
('Milad Ground', 'Open ground', NULL, ST_SetSRID(ST_MakePoint(73.0104304, 33.6848572), 4326)),
('Bajri Ground', 'Open ground', NULL, ST_SetSRID(ST_MakePoint(73.0152993, 33.6831618), 4326)),
('Hawks Cricket Ground', 'Cricket ground', 'Cricket', ST_SetSRID(ST_MakePoint(73.0105743, 33.6849769), 4326)),
('G -10 Markaz Park', 'Park', NULL, ST_SetSRID(ST_MakePoint(73.0154867, 33.6759), 4326)),
('IMCB G-10/4 College Cricket Ground', 'Cricket ground', 'Cricket', ST_SetSRID(ST_MakePoint(73.0216153, 33.675366), 4326)),
('IMCB G-10/4 Football Ground', 'Football ground', 'Football', ST_SetSRID(ST_MakePoint(73.0211117, 33.6759413), 4326)),
('CFC', 'Other (check)', NULL, ST_SetSRID(ST_MakePoint(73.0148916, 33.6834366), 4326)),
('G-10/4 Basketball Court', 'Sports court', 'Basketball', ST_SetSRID(ST_MakePoint(73.0176054, 33.6725333), 4326)),
('Dabba Park', 'Park', NULL, ST_SetSRID(ST_MakePoint(73.0235582, 33.6791808), 4326)),
('Sukh Chain Park G10/2', 'Park', NULL, ST_SetSRID(ST_MakePoint(73.0129863, 33.6819934), 4326)),
('Street 4 Park', 'Park', NULL, ST_SetSRID(ST_MakePoint(73.0172026, 33.6825331), 4326)),
('Family Park- Khan Market', 'Park', NULL, ST_SetSRID(ST_MakePoint(73.0195848, 33.683296), 4326)),
('Triangle Park', 'Park', NULL, ST_SetSRID(ST_MakePoint(73.0220156, 33.6796164), 4326)),
('Hill Park', 'Park', NULL, ST_SetSRID(ST_MakePoint(73.0171447, 33.6747705), 4326)),
('Gul Meena Green Park - Islamabad', 'Park', NULL, ST_SetSRID(ST_MakePoint(73.0104669, 33.6730671), 4326)),
('Children Park', 'Park', NULL, ST_SetSRID(ST_MakePoint(73.0137771, 33.6707638), 4326));
