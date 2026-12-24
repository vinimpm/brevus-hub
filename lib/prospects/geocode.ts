import type { SearchArea } from './types';

// Centro da capital: desempata nomes repetidos (ex.: "Centro").
const PROXIMITY = '-46.6333,-23.5505';

export class GeocodeError extends Error {}

/** Transforma o texto digitado em um ponto no mapa (Mapbox). null = não achou. */
export async function geocode(query: string): Promise<SearchArea | null> {
  const token = process.env.MAPBOX_TOKEN;
  if (!token) throw new GeocodeError('MAPBOX_TOKEN não configurado no hub.');

  const params = new URLSearchParams({
    access_token: token,
    country: 'BR',
    language: 'pt',
    limit: '1',
    types: 'address,postcode,neighborhood,locality,place',
    proximity: PROXIMITY,
  });
  const res = await fetch(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?${params}`,
    { cache: 'no-store', signal: AbortSignal.timeout(10_000) },
  ).catch(() => {
    throw new GeocodeError('O serviço de mapas não respondeu. Tente de novo.');
  });
  if (!res.ok) throw new GeocodeError(`O serviço de mapas recusou a busca (HTTP ${res.status}).`);

  const data = (await res.json()) as { features?: { place_name: string; center: [number, number] }[] };
  const hit = data.features?.[0];
  return hit ? { label: hit.place_name, lng: hit.center[0], lat: hit.center[1] } : null;
}
