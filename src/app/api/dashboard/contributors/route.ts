import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { rateLimiters, limitByUser } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { requireUser } from '@/lib/api-auth';
import { shapeContributors } from '@/lib/dashboard';

export async function GET() {
  try {
    const supabase = await createClient();

    const auth = await requireUser(supabase);
    if ('response' in auth) return auth.response;
    const { user } = auth;

    const limited = await limitByUser(rateLimiters.api, user.id);
    if (limited) return limited;

    // Classement établi en base par `dashboard_top_contributors()` (migration
    // 028). Il l'était ici, en comptant les auteurs d'une liste que l'API
    // plafonne à 1 000 lignes : au-delà, le classement portait sur un
    // échantillon.
    const { data, error } = await supabase.rpc('dashboard_top_contributors', { p_limit: 5 });

    if (error) {
      logger.error('Contributors query error:', error);
      return NextResponse.json({ error: 'Classement indisponible' }, { status: 500 });
    }

    return NextResponse.json({ contributors: shapeContributors(data) });
  } catch (error) {
    logger.error('Contributors error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
