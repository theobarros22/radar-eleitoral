import urllib.request

url = "https://a.basemaps.cartocdn.com/dark_all/12/2443/1660.png"
try:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0"}
    )
    with urllib.request.urlopen(req, timeout=5) as response:
        code = response.getcode()
        print("SUCCESS fetching Carto basemap tile:", code)
except Exception as e:
    print("ERROR fetching Carto basemap tile:", e)
