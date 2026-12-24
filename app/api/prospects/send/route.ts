import { NextRequest, NextResponse } from 'next/server';
import { isAuthed } from '@/lib/guard';
import { sendSchema } from '@/lib/prospects/schemas';
import { previewSend, SendError, sendSelection } from '@/lib/prospects/send';

export const dynamic = 'force-dynamic';

// Prévia, teste (só para o dono) ou envio real, sempre para os leads marcados.
export async function POST(req: NextRequest) {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parsed = sendSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 422 });
  }
  const { ids, message, mode } = parsed.data;
  if (mode === 'preview') return NextResponse.json(await previewSend(ids, message));
  try {
    return NextResponse.json(await sendSelection(ids, message, mode === 'test'));
  } catch (e) {
    if (e instanceof SendError) return NextResponse.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
