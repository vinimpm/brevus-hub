import { z } from 'zod';
import { CATEGORY_KEYS, DEFAULT_RADIUS_KM, MAX_RADIUS_KM } from './types';

const filters = {
  radiusKm: z
    .number()
    .min(0.5, `O raio vai de 0,5 a ${MAX_RADIUS_KM} km.`)
    .max(MAX_RADIUS_KM, `O raio vai de 0,5 a ${MAX_RADIUS_KM} km.`)
    .default(DEFAULT_RADIUS_KM),
  categories: z.array(z.enum(CATEGORY_KEYS)).min(1, 'Escolha ao menos uma categoria.'),
  onlyWithEmail: z.boolean().default(true),
};

export const searchSchema = z.object({
  query: z.string().trim().min(3, 'Digite uma região ou endereço.').max(200),
  ...filters,
});

// O salvar repete a mesma busca no servidor, a partir do ponto já localizado.
export const saveSchema = z.object({
  area: z.object({
    label: z.string().trim().min(1).max(300),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  ...filters,
});

export type SearchFilters = Omit<z.infer<typeof saveSchema>, 'area'>;
