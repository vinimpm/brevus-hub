// Tipos e opções da ferramenta de prospects (server e client).

export const CATEGORIES = {
  barbearia: 'Barbearia',
  manicure: 'Manicure',
  cabelo: 'Cabelo',
  salao: 'Salão de beleza',
  estetica: 'Estética',
  indefinido: 'Não identificado',
  pedreiro: 'Pedreiro',
  pintura: 'Pintura',
  eletrica: 'Elétrica e hidráulica',
  chaveiro: 'Chaveiro',
  arquiteto: 'Arquitetura e interiores',
  engenheiro: 'Engenharia',
  reformas: 'Reformas em geral',
  diarista: 'Diarista e limpeza',
  baba: 'Babá',
  cozinheiro: 'Cozinheiro',
  fisioterapia: 'Fisioterapia',
  nutricao: 'Nutrição',
  psicologia: 'Psicologia',
  psiquiatria: 'Psiquiatria',
} as const;

export type Category = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as [Category, ...Category[]];

// Mesmos nomes das categorias do site.
export const SEGMENTS: { label: string; categories: Category[] }[] = [
  { label: 'Beleza', categories: ['barbearia', 'manicure', 'cabelo', 'salao', 'estetica', 'indefinido'] },
  {
    label: 'Reformas e Reparos',
    categories: ['pedreiro', 'pintura', 'eletrica', 'chaveiro', 'arquiteto', 'engenheiro', 'reformas'],
  },
  { label: 'Serviços Domésticos', categories: ['diarista', 'baba', 'cozinheiro'] },
  { label: 'Saúde', categories: ['fisioterapia', 'nutricao', 'psicologia', 'psiquiatria'] },
];

export const SOURCE_LABEL: Record<string, string> = { overture: 'Overture', receita: 'Receita' };

export const DEFAULT_RADIUS_KM = 3;
export const MAX_RADIUS_KM = 15;
export const PAGE_SIZE = 100;
export const MAX_PER_SEND = 20;

export const STATUS_LABEL = {
  NEW: 'Novo', QUEUED: 'Envio em andamento', SENT: 'Enviado', REPLIED: 'Respondeu',
  CONVERTED: 'Cadastrou', BOUNCED: 'E-mail inválido', UNSUBSCRIBED: 'Descadastrado',
} as const;
export type Status = keyof typeof STATUS_LABEL;
export const STATUS_KEYS = Object.keys(STATUS_LABEL) as [Status, ...Status[]];

export type Message = 'A' | 'B';
export type SendMode = 'preview' | 'test' | 'real';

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
  social: string | null;
  searchLabel: string;
  status: string;
  createdAt: string;
}

export interface PreviewItem {
  id: string;
  name: string;
  email: string | null;
  /** Motivo para não receber; null quando está liberado. */
  blocked: string | null;
  subject: string;
  html: string;
}

export interface PreviewResult {
  items: PreviewItem[];
  testTo: string | null;
  /** Motivos que impedem cada tipo de envio; null quando liberado. */
  testBlocked: string | null;
  realBlocked: string | null;
}

export interface SendResult {
  sent: number;
  failed: { name: string; error: string }[];
  skipped: number;
}
