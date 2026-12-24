import { NextRequest, NextResponse } from 'next/server';
import { isAuthed } from '@/lib/guard';
import { saveLeads } from '@/lib/prospects/search';
import { saveSchema } from '@/lib/prospects/schemas';

export const dynamic = 'force-dynamic';

// "Salvar todos": grava o resultado inteiro da busca, não só o que está na tela.
export async function POST(req: NextRequest) {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parsed = saveSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 422 });
  }
  const { area, ...filters } = parsed.data;
  return NextResponse.json({ saved: await saveLeads(area, filters) });
}
