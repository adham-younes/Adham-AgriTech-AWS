
export function geoapifyAtlasTiles(publicKey: string | undefined) {
  const key = publicKey?.trim();
  return key ? `https://maps.geoapify.com/v1/tile/osm-bright-grey/{z}/{x}/{y}.png?apiKey=${encodeURIComponent(key)}` : null;
}

export const geoapifyAttribution = 'Powered by <a href="https://www.geoapify.com/">Geoapify</a> · <a href="https://openmaptiles.org/">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>';
