"""장소마다 가까운 역 2곳과 도보 시간을 받아 src/stations.ts 로 저장한다.
Places API(New) searchNearby + Routes API(WALK). 키는 .env.local 에서 읽는다.
사용: python3 scripts/stations.py"""
import json, re, sys, urllib.request

key = next(l.split('=', 1)[1].strip() for l in open('.env.local') if l.startswith('VITE_GOOGLE_MAPS_API_KEY='))
src = open('src/seed.ts', encoding='utf-8').read()
places = re.findall(r"\{ id: '([^']+)', name: '([^']+)'.*?lat: ([\d.]+), lng: ([\d.]+)", src)

def post(url, body, mask):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={
        'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': mask,
        'Referer': 'http://127.0.0.1:5173/'})
    return json.load(urllib.request.urlopen(req))

def walk_minutes(a, b):
    r = post('https://routes.googleapis.com/directions/v2:computeRoutes', {
        'origin': {'location': {'latLng': {'latitude': a[0], 'longitude': a[1]}}},
        'destination': {'location': {'latLng': {'latitude': b[0], 'longitude': b[1]}}},
        'travelMode': 'WALK', 'languageCode': 'ko'}, 'routes.duration')
    secs = int(r['routes'][0]['duration'].rstrip('s'))
    return max(1, round(secs / 60))

out = {}
for pid, name, lat, lng in places:
    lat, lng = float(lat), float(lng)
    near = post('https://places.googleapis.com/v1/places:searchNearby', {
        'includedTypes': ['subway_station', 'train_station', 'light_rail_station'],
        'maxResultCount': 5, 'rankPreference': 'DISTANCE', 'languageCode': 'ko',
        'locationRestriction': {'circle': {'center': {'latitude': lat, 'longitude': lng}, 'radius': 2000}}},
        'places.displayName,places.location').get('places', [])
    found = []
    for s in near:
        loc = (s['location']['latitude'], s['location']['longitude'])
        raw = s['displayName']['text'].strip()
        if not re.search('[가-힣]', raw): continue  # 영어로만 온 이름은 건너뛴다
        nm = raw.replace(' ', '')
        if not nm.endswith('역'): nm += '역'
        if any(f['name'] == nm for f in found): continue
        found.append({'name': nm, 'minutes': walk_minutes((lat, lng), loc)})
    found.sort(key=lambda f: f['minutes'])
    out[pid] = found[:2]
    print(f"{name[:18]:20}", ' / '.join(f"{f['name']} {f['minutes']}분" for f in out[pid]), file=sys.stderr)

body = "// 장소별 가까운 역. scripts/stations.py 가 만든다. (직접 고치지 마세요)\nimport type { Station } from './data'\n\nexport const stations: Record<string, Station[]> = {\n"
for pid, st in out.items():
    items = ', '.join("{ name: '%s', minutes: %d }" % (f['name'].replace("'", "\\'"), f['minutes']) for f in st)
    body += f"  '{pid}': [{items}],\n"
body += "}\n"
open('src/stations.ts', 'w', encoding='utf-8').write(body)
