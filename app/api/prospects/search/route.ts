import { NextRequest, NextResponse } from 'next/server';
import { isAuthed } from '@/lib/guard';
import { geocode, GeocodeError } from '@/lib/prospects/geocode';
import { isCovered, searchLeads } from '@/lib/prospects/search';
import { searchSchema } from '@/lib/prospects/schemas';

export const dynamic = 'force-dynamic';

// Localiza a região digitada e lista os negócios do índice dentro do raio.
export async function POST(req: NextRequest) {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parsed = searchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 422 });
  }
  const { query, page, ...filters } = parsed.data;

  try {
    const area = await geocode(query);
    if (!area) {
      return NextResponse.json({ error: 'Não achei esse lugar. Tente incluir o bairro ou a cidade.' }, { status: 404 });
    }
    if (!(await isCovered(area))) {
      return NextResponse.json(
        { error: `Ainda não há dados carregados para ${area.label}. Hoje a base cobre a Grande São Paulo.` },
        { status: 404 },
      );
    }
    return NextResponse.json(await searchLeads(area, filters, page));
  } catch (e) {
    if (e instanceof GeocodeError) return NextResponse.json({ error: e.message }, { status: 502 });
    throw e;
  }
}
