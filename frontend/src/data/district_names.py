import json

with open('frontend\src\data\hksar_18_district_boundary.json', 'r', encoding='utf-8') as f:
    geojson_data = json.load(f)

for feature in geojson_data['features']:
    district_en = feature['properties'].get('District')    
    print(f"{district_en}")