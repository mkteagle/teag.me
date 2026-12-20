"""Run from apps/web with Natural Earth ne_50m_admin_0_countries.geojson
GeoNames cities1000.zip and ne_50m_admin_1_states_provinces_lines.geojson as arguments. See lib/geo/README.md."""
import json, sys, zipfile, collections

def rounded(value):
    return [rounded(x) for x in value] if isinstance(value, list) else round(value, 3)

world = json.load(open(sys.argv[1]))
for feature in world['features']:
    feature['properties'] = {'name': feature['properties']['NAME']}
    feature['geometry']['coordinates'] = rounded(feature['geometry']['coordinates'])
for line in json.load(open(sys.argv[3]))['features']:
    line['properties'] = {}
    line['geometry']['coordinates'] = rounded(line['geometry']['coordinates'])
    world['features'].append(line)
json.dump(world, open('public/countries-50m.json', 'w'), separators=(',', ':'))

cities = collections.defaultdict(list)
with zipfile.ZipFile(sys.argv[2]).open('cities1000.txt') as source:
    for row in source:
        fields = row.decode().split('\t')
        country, region = fields[8], fields[10]
        name = fields[1]
        alias = fields[2] if fields[2] != name else ''
        cities[country].append('|'.join([name, alias, region, *(str(round(float(x), 3)) for x in fields[4:6])]))
json.dump({c: '\n'.join(rows) for c, rows in cities.items()}, open('lib/geo/cities.json', 'w'), ensure_ascii=False)
