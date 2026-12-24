// Tipos e opções da ferramenta de prospects (server e client).

export const CATEGORIES = {
  barbearia: 'Barbearia',
  manicure: 'Manicure',
  cabelo: 'Cabelo',
  salao: 'Salão de beleza',
  estetica: 'Estética',
  indefinido: 'Não identificado',
} as const;

export type Category = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as [Category, ...Category[]];

export const SOURCE_LABEL: Record<string, string> = { overture: 'Overture', receita: 'Receita' };

export const DEFAULT_RADIUS_KM = 3;
export const MAX_RADIUS_KM = 15;
export const PAGE_SIZE = 100;

export interface LeadDTO {
  sourceKey: string;
  sources: string[];
  name: string;
  cnpj: string | null;
  category: string;
  email: string | null;
  phone: string | null;
  social: string | null;
  website: string | null;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  confidence: number | null;
  distanceKm: number;
  saved: boolean;
}

export interface SearchArea {
  label: string;
  lat: number;
  lng: number;
}

export interface SearchResult {
  area: SearchArea;
  total: number;
  withEmail: number;
  alreadySaved: number;
  leads: LeadDTO[];
}

export interface ProspectDTO {
  id: string;
  sources: string[];
  name: string;
  category: string;
  email: string | null;
  phone: string | null;
  neighborhood: string | null;
  city: string | null;
  searchLabel: string;
  status: string;
  createdAt: string;
}
