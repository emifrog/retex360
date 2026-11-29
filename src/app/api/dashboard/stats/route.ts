import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { rateLimiters, limitByUser } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { shapeStats } from '@/lib/dashboard';

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ message: 'Non autorisé' }, { status: 401 });
    }

    const limited = await limitByUser(rateLimiters.api, user.id);
    if (limited) return limited;

    // Un seul appel : `dashboard_stats()` (migration 028) compte en base, sous
    // l'identité de l'appelant. Neuf requêtes partaient auparavant, dont deux
    // rapportaient des listes entières pour en compter les valeurs distinctes
    // en JavaScript — listes que l'API plafonne à 1 000 lignes.
    const { data, error } = await supabase.rpc('dashboard_stats');
    const stats = error ? null : shapeStats(data);

    if (!stats) {
      logger.error('Dashboard stats error:', error ?? 'forme inattendue');
      return NextResponse.json({ message: 'Statistiques indisponibles' }, { status: 500 });
    }

    return NextResponse.json(stats, {
      headers: {
        'Cache-Control': 'private, max-age=300, stale-while-revalidate=60',
      },
    });
  } catch (error) {
    logger.error('Dashboard stats error:', error);
    return NextResponse.json({ message: 'Erreur serveur' }, { status: 500 });
  }
}
