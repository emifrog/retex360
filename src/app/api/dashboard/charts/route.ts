import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { rateLimiters, limitByUser } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { requireUser } from '@/lib/api-auth';
import { shapeCharts } from '@/lib/dashboard';

export async function GET() {
  try {
    const supabase = await createClient();

    const auth = await requireUser(supabase);
    if ('response' in auth) return auth.response;
    const { user } = auth;

    const limited = await limitByUser(rateLimiters.api, user.id);
    if (limited) return limited;

    // Chronologie et répartitions calculées en base par `dashboard_charts()`
    // (migration 028), sous l'identité de l'appelant. Elles l'étaient ici, en
    // parcourant quatre listes que l'API plafonne à 1 000 lignes : au-delà, les
    // répartitions devenaient fausses sans erreur.
    const { data, error } = await supabase.rpc('dashboard_charts');
    const charts = error ? null : shapeCharts(data);

    if (!charts) {
      logger.error('Charts data error:', error ?? 'forme inattendue');
      return NextResponse.json({ error: 'Graphiques indisponibles' }, { status: 500 });
    }

    return NextResponse.json(charts, {
      headers: {
        'Cache-Control': 'private, max-age=300, stale-while-revalidate=60',
      },
    });
  } catch (error) {
    logger.error('Charts error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
