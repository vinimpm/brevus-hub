import { PAGE_SIZE } from '@/lib/prospects/types';
import { n, secondaryButton } from './prospects-ui';

export function ProspectsPager({ page, total, disabled, onPage }: {
  page: number;
  total: number;
  disabled: boolean;
  onPage: (page: number) => void;
}) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  return (
    <nav className="flex items-center justify-center gap-3 text-xs text-white/60" aria-label="Páginas">
      <button className={secondaryButton} disabled={disabled || page === 0} onClick={() => onPage(page - 1)}>Anterior</button>
      Página {n(page + 1)} de {n(pages)}
      <button className={secondaryButton} disabled={disabled || page + 1 >= pages} onClick={() => onPage(page + 1)}>Próxima</button>
    </nav>
  );
}
