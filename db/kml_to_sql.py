# Reads G-10.kml and writes db/data.sql (INSERT lines).  Run:  python db/kml_to_sql.py
import re
t = open('db/G-10.kml', encoding='utf8').read()
SKIP_WORDS = ['judicial', 'family court', 'high court station']   # law courts, not sports
OUTSIDE = ['g-11', 'g11']                                         # other sector
def kind(n):
    l = n.lower()
    if any(w in l for w in ['gym', 'fitness', 'muscle']): return ('Gym / fitness club', 'Fitness, weight training')
    if 'basketball' in l: return ('Sports court', 'Basketball')
    if 'football' in l:   return ('Football ground', 'Football')
    if 'cricket' in l:    return ('Cricket ground', 'Cricket')
    if 'park' in l:       return ('Park', None)
    if 'ground' in l:     return ('Open ground', None)
    return ('Other (check)', None)
seen, rows, dropped = set(), [], []
for m in re.finditer(r'<Placemark>.*?<name>(.*?)</name>.*?<coordinates>\s*([\d\.\-]+),([\d\.\-]+)', t, re.S):
    name, lng, lat = m.group(1).strip(), m.group(2), m.group(3)
    l = name.lower()
    if any(w in l for w in SKIP_WORDS) or any(w in l for w in OUTSIDE) or (name, lng, lat) in seen:
        dropped.append(name); continue
    seen.add((name, lng, lat))
    ft, sp = kind(name)
    q = lambda s: 'NULL' if s is None else "'" + s.replace("'", "''") + "'"
    rows.append(f"({q(name)}, {q(ft)}, {q(sp)}, ST_SetSRID(ST_MakePoint({lng}, {lat}), 4326))")
sql = ("INSERT INTO sports_facilities (name, facility_type, sports, geom) VALUES\n"
       + ",\n".join(rows) + ";\n")
open('db/data.sql', 'w', encoding='utf8').write(sql)
print(len(rows), 'rows written. Dropped:', dropped)
