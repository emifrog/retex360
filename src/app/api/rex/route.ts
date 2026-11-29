import { createClient, createAdminClient } from '@/lib/supabase/server';
import { isUuid } from '@/lib/supabase/filters';
import { paginationSchema } from '@/lib/validators/api';
import { NextResponse, after } from 'next/server';
import { rateLimiters, limitByUser } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { rexAuthorStatusSchema, validateRexByType } from '@/lib/validators/rex';
import { sanitizeRexHtmlFields } from '@/lib/sanitize-server';
import { getSubscriptionState } from '@/lib/subscription';
import { isSubmission } from '@/lib/rex-submission';
import { notifyValidatorsOfSubmission } from '@/lib/notifications';

// POST - Create new REX
export async function POST(request: Request) {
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

    // Get user profile for sdis_id
    const { data: profile } = await supabase
      .from('profiles')
      .select('sdis_id, role')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ message: 'Profil non trouvé' }, { status: 404 });
    }

    // Enforcement abonnement (7B) : lecture seule + quota mensuel de REX par plan.
    // Le super_admin n'est pas soumis aux limites de SDIS.
    if (profile.role !== 'super_admin') {
      const sub = await getSubscriptionState(profile.sdis_id);
      if (!sub.canWrite) {
        return NextResponse.json(
          { message: 'Abonnement inactif — création de REX désactivée (lecture seule).' },
          { status: 403 }
        );
      }
      if (sub.maxRexPerMonth !== null) {
        const admin = createAdminClient();
        const now = new Date();
        const monthStart = new Date(
          Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
        ).toISOString();
        const { count } = await admin
          .from('rex')
          .select('*', { count: 'exact', head: true })
          .eq('sdis_id', profile.sdis_id)
          .gte('created_at', monthStart);
        if ((count ?? 0) >= sub.maxRexPerMonth) {
          return NextResponse.json(
            {
              message: `Limite mensuelle de REX atteinte pour votre abonnement (max ${sub.maxRexPerMonth}/mois).`,
            },
            { status: 403 }
          );
        }
      }
    }

    const body = await request.json();

    // Le statut est validé à part : il ne figure dans aucun schéma de REX, et
    // il était donc recopié du corps de la requête sans contrôle — c'est ce qui
    // permettait de créer un REX directement `validated`.
    const status = rexAuthorStatusSchema.safeParse(body.status ?? 'draft');
    if (!status.success) {
      return NextResponse.json(
        { message: 'Statut de création invalide', errors: { status: ['draft ou pending'] } },
        { status: 400 }
      );
    }

    // Validate input with Zod
    const isDraft = status.data === 'draft';
    const validation = validateRexByType(body, isDraft);
    if (!validation.success) {
      return NextResponse.json(
        { message: 'Données invalides', errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    // Sanitize HTML rich-text fields server-side before storage (defense in
    // depth: the Tiptap HTML is client-controlled and could be posted directly).
    const clean = sanitizeRexHtmlFields(body);

    const { data: rex, error } = await supabase
      .from('rex')
      .insert({
        title: clean.title,
        intervention_date: clean.intervention_date,
        type: clean.type,
        severity: clean.severity,
        visibility: clean.visibility || 'sdis',
        description: clean.description,
        context: clean.context,
        means_deployed: clean.means_deployed,
        difficulties: clean.difficulties,
        lessons_learned: clean.lessons_learned,
        tags: clean.tags || [],
        status: status.data,
        author_id: user.id,
        sdis_id: profile.sdis_id,
        // DGSCGC fields
        type_production: clean.type_production || 'retex',
        message_ambiance: clean.message_ambiance || null,
        sitac: clean.sitac || null,
        elements_favorables: clean.elements_favorables || null,
        elements_defavorables: clean.elements_defavorables || null,
        documentation_operationnelle: clean.documentation_operationnelle || null,
        // Plans types DGSCGC — annexes D et E (migration 023)
        intervention_heure: clean.intervention_heure || null,
        localisation: clean.localisation || null,
        commune: clean.commune || null,
        objectifs: clean.objectifs || null,
        donnees_sources: clean.donnees_sources || null,
        methode_argumentation: clean.methode_argumentation || null,
        focus_thematiques: clean.focus_thematiques || [],
        key_figures: clean.key_figures || {},
        chronologie: clean.chronologie || [],
        prescriptions: clean.prescriptions || [],
        temoignages: clean.temoignages || [],
        description_site: clean.description_site || null,
        ressources_complementaires: clean.ressources_complementaires || [],
      })
      .select()
      .single();

    if (error) {
      logger.error('Error creating REX:', error);
      return NextResponse.json({ message: 'Erreur lors de la création du REX' }, { status: 500 });
    }

    // Link attachments to the new REX. Ids come from the client and land in a
    // PostgREST `in.(...)` list, so keep UUIDs only.
    const attachmentIds: string[] = Array.isArray(body.attachmentIds)
      ? body.attachmentIds.filter(isUuid)
      : [];

    if (attachmentIds.length > 0) {
      // `.select()` matters: an RLS-blocked update returns 0 rows and NO error,
      // which is how attachments used to end up orphaned without a trace.
      const { data: linked, error: attachError } = await supabase
        .from('rex_attachments')
        .update({ rex_id: rex.id })
        .in('id', attachmentIds)
        .eq('uploaded_by', user.id)
        .select('id');

      if (attachError) {
        logger.error('Error linking attachments:', attachError);
      } else if ((linked?.length ?? 0) !== attachmentIds.length) {
        logger.warn('Some attachments were not linked to the new REX', {
          rexId: rex.id,
          requested: attachmentIds.length,
          linked: linked?.length ?? 0,
        });
      }
    }

    // REX créé directement « en attente » : les validateurs du SDIS sont
    // avertis, après l'envoi de la réponse.
    if (isSubmission(null, status.data)) {
      after(() =>
        notifyValidatorsOfSubmission({
          rexId: rex.id,
          title: rex.title,
          sdisId: profile.sdis_id,
          authorId: user.id,
        })
      );
    }

    return NextResponse.json(rex, { status: 201 });
  } catch (error) {
    logger.error('Error:', error);
    return NextResponse.json({ message: 'Erreur serveur' }, { status: 500 });
  }
}

// GET - List REX
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ message: 'Non autorisé' }, { status: 401 });
    }

    const limited = await limitByUser(rateLimiters.api, user.id);
    if (limited) return limited;

    // `?limit=999999` scannait toute la table ; `?page=abc` donnait NaN, donc un
    // `range(NaN, NaN)`. Le schéma coerce, borne à 100 et rejette le reste.
    // `?? undefined` : la coercion Zod transformerait `null` en 0, qui échoue sur
    // `.positive()` au lieu de retomber sur la valeur par défaut.
    const pagination = paginationSchema.safeParse({
      page: searchParams.get('page') ?? undefined,
      limit: searchParams.get('limit') ?? undefined,
    });
    if (!pagination.success) {
      return NextResponse.json({ message: 'Paramètres de pagination invalides' }, { status: 400 });
    }
    const { page, limit } = pagination.data;

    const status = searchParams.get('status');
    const type = searchParams.get('type');
    const severity = searchParams.get('severity');
    const typeProduction = searchParams.get('type_production');
    const search = searchParams.get('search');

    // Avec un terme, la liste part de `search_rex` (migration 028) : plein
    // texte indexé, sans accents, sur le titre comme sur le contenu. Elle ne
    // cherchait que dans le titre, en `ilike '%…%'`.
    const columns = '*, author:profiles!author_id(full_name, avatar_url), sdis:sdis_id(code, name)';
    let query = search?.trim()
      ? supabase.rpc('search_rex', { q: search }, { count: 'exact' }).select(columns)
      : supabase.from('rex').select(columns, { count: 'exact' });

    // Filters
    if (status) query = query.eq('status', status);
    if (type) query = query.eq('type', type);
    if (severity) query = query.eq('severity', severity);
    if (typeProduction) query = query.eq('type_production', typeProduction);

    // Pagination
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const {
      data: rexList,
      error,
      count,
    } = await query.order('created_at', { ascending: false }).range(from, to);

    if (error) {
      logger.error('Error fetching REX:', error);
      return NextResponse.json({ message: 'Erreur lors du chargement des REX' }, { status: 500 });
    }

    return NextResponse.json({
      data: rexList,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    });
  } catch (error) {
    logger.error('Error:', error);
    return NextResponse.json({ message: 'Erreur serveur' }, { status: 500 });
  }
}
