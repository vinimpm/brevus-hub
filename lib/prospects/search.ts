import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { PAGE_SIZE, type LeadDTO, type SearchArea, type SearchResult } from './types';
import type { SearchFilters } from './schemas';

// Negócios do índice dentro do raio, com distância e se já estão na base.
// O retângulo usa o índice (lat, lng); a distância exata corta os cantos.
function matches(area: SearchArea, f: SearchFilters) {
  const dLat = f.radiusKm / 111.2;
  const dLng = dLat / Math.cos((area.lat * Math.PI) / 180);
  return Prisma.sql`
    SELECT * FROM (
      SELECT p.*,
        6371 * 2 * asin(least(1, sqrt(
          pow(sin(radians(p.lat - ${area.lat}::float8) / 2), 2) +
          cos(radians(${area.lat}::float8)) * cos(radians(p.lat)) *
          pow(sin(radians(p.lng - ${area.lng}::float8) / 2), 2)))) AS "distanceKm",
        EXISTS (SELECT 1 FROM prospects s
          WHERE s."sourceKey" = p."sourceKey" OR s.email = p.email OR s.phone = p.phone) AS saved
      FROM place_index p
      WHERE p.lat BETWEEN ${area.lat - dLat}::float8 AND ${area.lat + dLat}::float8
        AND p.lng BETWEEN ${area.lng - dLng}::float8 AND ${area.lng + dLng}::float8
        AND p.category = ANY(${f.categories}::text[])
        AND (NOT ${f.onlyWithEmail}::boolean OR p.email IS NOT NULL)
    ) m WHERE m."distanceKm" <= ${f.radiusKm}::float8`;
}

export async function searchLeads(area: SearchArea, f: SearchFilters, page = 0): Promise<SearchResult> {
  const [totals, leads] = await Promise.all([
    prisma.$queryRaw<{ total: number; withEmail: number; alreadySaved: number }[]>`
      SELECT count(*)::int AS total, count(email)::int AS "withEmail",
             (count(*) FILTER (WHERE saved))::int AS "alreadySaved"
      FROM (${matches(area, f)}) t`,
    // CPF fica fora da listagem de propósito.
    prisma.$queryRaw<LeadDTO[]>`
      SELECT "sourceKey", sources, name, cnpj, category, email, phone, social, website, address,
             neighborhood, city, confidence, "distanceKm", saved
      FROM (${matches(area, f)}) t
      ORDER BY confidence DESC NULLS LAST, "distanceKm", "sourceKey"
      LIMIT ${PAGE_SIZE} OFFSET ${page * PAGE_SIZE}`,
  ]);
  return { area, ...totals[0], leads };
}

/** Salva os leads marcados ou, sem marcação, tudo o que a busca encontra. Devolve quantos eram novos. */
export async function saveLeads(area: SearchArea, f: SearchFilters, sourceKeys?: string[]): Promise<number> {
  return prisma.$executeRaw`
    INSERT INTO prospects (id, "sourceKey", sources, name, cnpj, cpf, category, email, phone, social, website,
      address, neighborhood, city, lat, lng, confidence, "searchLabel")
    SELECT gen_random_uuid()::text, "sourceKey", sources, name, cnpj, cpf, category, email, phone, social, website,
      address, neighborhood, city, lat, lng, confidence, ${area.label}
    FROM (${matches(area, f)}) t
    WHERE NOT saved AND (${!sourceKeys}::boolean OR "sourceKey" = ANY(${sourceKeys ?? []}::text[]))
    ON CONFLICT DO NOTHING`;
}

/** A região tem algum negócio carregado? Diferencia "sem resultado" de "fora da área". */
export async function isCovered(area: SearchArea): Promise<boolean> {
  const near = await prisma.placeIndex.findFirst({
    where: {
      lat: { gte: area.lat - 0.05, lte: area.lat + 0.05 },
      lng: { gte: area.lng - 0.05, lte: area.lng + 0.05 },
    },
    select: { sourceKey: true },
  });
  return !!near;
}
