"""data.ts 의 장소마다 Places API(New) 로 좌표를 찾아 lat/lng 를 채운다.
사용: python3 scripts/geocode.py  (VITE_GOOGLE_MAPS_API_KEY 는 .env.local 에서 읽음)"""
import json, re, sys, urllib.request

key = next(l.split('=', 1)[1].strip() for l in open('.env.local') if l.startswith('VITE_GOOGLE_MAPS_API_KEY='))
src = open('src/seed.ts', encoding='utf-8').read()
pat = re.compile(r"\{ id: '([^']+)', name: '([^']+)'(?:, kind: '([^']+)')?(?:, area: '([^']+)')?(?:, query: '([^']+)')?(?:, lat: [\d.]+, lng: [\d.]+)? \}")

def search(q):
    req = urllib.request.Request(
        'https://places.googleapis.com/v1/places:searchText',
        data=json.dumps({'textQuery': q, 'languageCode': 'ko', 'regionCode': 'JP', 'maxResultCount': 1}).encode(),
        headers={'Content-Type': 'application/json', 'X-Goog-Api-Key': key,
                 'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.location',
                 'Referer': 'http://127.0.0.1:5173/'})
    return json.load(urllib.request.urlopen(req))['places'][0]

def fill(m):
    pid, name, kind, area, query = m.groups()
    q = query or ' '.join(x for x in [name, area, '일본'] if x)
    p = search(q)
    lat, lng = p['location']['latitude'], p['location']['longitude']
    print(f"{pid:18} {name[:20]:22} -> {p['displayName']['text'][:24]:26} {p['formattedAddress'][:50]}", file=sys.stderr)
    out = f"{{ id: '{pid}', name: '{name}'"
    if kind: out += f", kind: '{kind}'"
    if area: out += f", area: '{area}'"
    if query: out += f", query: '{query}'"
    return out + f", lat: {lat:.6f}, lng: {lng:.6f} }}"

open('src/seed.ts', 'w', encoding='utf-8').write(pat.sub(fill, src))
