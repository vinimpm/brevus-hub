import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { isAuthed } from '@/lib/guard';
import { listSchema } from '@/lib/prospects/schemas';
import { PAGE_SIZE } from '@/lib/prospects/types';

export const dynamic = 'force-dynamic';

// Leads já salvos, com filtro por texto e status.
export async function GET(req: NextRequest) {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parsed = listSchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: 'Filtro inválido.' }, { status: 422 });
  const { q, status, page } = parsed.data;
  const contains = { contains: q, mode: 'insensitive' as const };
  const where: Prisma.ProspectWhereInput = {
    status,
    ...(q && { OR: [{ name: contains }, { email: contains }, { neighborhood: contains }, { searchLabel: contains }] }),
  };
  const [total, matching, prospects] = await Promise.all([
    prisma.prospect.count(),
    prisma.prospect.count({ where }),
    prisma.prospect.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: page * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, sources: true, name: true, category: true, email: true, phone: true, social: true,
        neighborhood: true, city: true, searchLabel: true, status: true, createdAt: true,
      },
    }),
  ]);
  return NextResponse.json({ total, matching, prospects });
}
