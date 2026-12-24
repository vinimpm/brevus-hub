import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isAuthed } from '@/lib/guard';
import { PAGE_SIZE } from '@/lib/prospects/types';

export const dynamic = 'force-dynamic';

// Leads já salvos: totais e os mais recentes.
export async function GET() {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const [total, withEmail, prospects] = await Promise.all([
    prisma.prospect.count(),
    prisma.prospect.count({ where: { email: { not: null } } }),
    prisma.prospect.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: PAGE_SIZE,
      select: {
        id: true, sources: true, name: true, category: true, email: true, phone: true,
        neighborhood: true, city: true, searchLabel: true, status: true, createdAt: true,
      },
    }),
  ]);
  return NextResponse.json({ total, withEmail, prospects });
}
