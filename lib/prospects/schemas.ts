import { z } from 'zod';
import { CATEGORY_KEYS, DEFAULT_RADIUS_KM, MAX_PER_SEND, MAX_RADIUS_KM, STATUS_KEYS } from './types';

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
  page: z.number().int().min(0).max(10_000).default(0),
  ...filters,
});

// O salvar repete a mesma busca no servidor, a partir do ponto já localizado.
export const saveSchema = z.object({
  area: z.object({
    label: z.string().trim().min(1).max(300),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  // Leads marcados na tela. Sem isso, salva o resultado inteiro.
  sourceKeys: z.array(z.string().max(200)).min(1).max(5000).optional(),
  ...filters,
});

export const listSchema = z.object({
  q: z.string().trim().max(200).default(''),
  status: z.enum(STATUS_KEYS).optional(),
  page: z.coerce.number().int().min(0).max(10_000).default(0),
});

export const sendSchema = z.object({
  ids: z
    .array(z.string().max(100))
    .min(1, 'Selecione ao menos um lead.')
    .max(MAX_PER_SEND, `Selecione no máximo ${MAX_PER_SEND} por envio.`)
    .transform((ids) => [...new Set(ids)]),
  message: z.enum(['A', 'B']),
  mode: z.enum(['preview', 'test', 'real']),
});

export type SearchFilters = Omit<z.infer<typeof saveSchema>, 'area' | 'sourceKeys'>;
