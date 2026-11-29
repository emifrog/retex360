import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { semanticMatches } from '@/lib/semantic';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Eye, Calendar, Building2, ChevronLeft, ChevronRight, FileText, Users } from 'lucide-react';
import { logger } from '@/lib/logger';
import { cn } from '@/lib/utils';
import { SEVERITY_CONFIG, STATUS_CONFIG } from '@/lib/constants';

interface SearchResultsProps {
  searchParams: {
    q?: string;
    type?: string;
    sdis?: string;
    severity?: string;
    status?: string;
    interSdis?: string;
    dateFrom?: string;
    dateTo?: string;
    tags?: string;
    page?: string;
    semantic?: string;
  };
}

const ITEMS_PER_PAGE = 10;

type Related<T> = T | T[] | null;

/** Un résultat, tel que le rendent `from('rex')` et `search_rex`. */
interface SearchRow {
  id: string;
  title: string;
  description: string | null;
  intervention_date: string;
  type: string;
  severity: string;
  status: string;
  views_count: number | null;
  tags: string[] | null;
  key_figures: unknown;
  created_at: string;
  sdis: Related<{ id: string; code: string; name: string }>;
  author: Related<{ id: string; full_name: string; grade: string | null }>;
}
// Aligné sur `searchSchema` (validators/api) pour l'API de recherche.
const MAX_QUERY_LENGTH = 500;

export async function SearchResults({ searchParams }: SearchResultsProps) {
  const supabase = await createClient();
  const term = searchParams.q?.slice(0, MAX_QUERY_LENGTH);

  // Recherche sémantique : on récupère d'abord les REX proches du sens de la
  // requête, puis on laisse les filtres habituels s'appliquer dessus. C'est ce
  // que l'ancienne route `/api/search` ne faisait pas — elle ignorait type,
  // SDIS, gravité, dates et tags.
  //
  // `null` = voie indisponible ou aucun résultat : on retombe sur le plein
  // texte plutôt que d'afficher une page vide.
  let semanticIds: string[] | null = null;
  if (searchParams.semantic === 'true' && term) {
    const matches = await semanticMatches(supabase, term);
    semanticIds = matches && matches.length > 0 ? matches : null;
  }
  const semanticActive = semanticIds !== null;
  // `?page=abc` donnait NaN, `?page=-5` un offset négatif : dans les deux cas
  // Postgres rejette la requête et la page part en erreur. Ce paramètre vient de
  // l'URL, donc de n'importe qui.
  const parsedPage = Number.parseInt(searchParams.page ?? '', 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const offset = (page - 1) * ITEMS_PER_PAGE;

  const columns = `
      id,
      title,
      description,
      intervention_date,
      type,
      severity,
      status,
      views_count,
      tags,
      key_figures,
      created_at,
      sdis:sdis_id(id, code, name),
      author:author_id(id, full_name, grade)
    `;

  // Plein texte : `search_rex` (migration 028) rend les REX lisibles par
  // l'appelant qui contiennent tous les mots saisis, d'après un index — sans
  // accents, à partir du début des mots, sur le titre, les tags, le lieu et
  // toutes les rubriques. Elle rend des lignes de `rex` : les filtres, le tri
  // et la pagination ci-dessous s'y appliquent comme sur la table.
  //
  // La recherche se faisait en `ilike '%…%'` sur quatre colonnes : aucun index
  // ne peut servir cette forme, et « electrique » ne trouvait pas « électrique ».
  // `term` est passé en PARAMÈTRE : la fonction n'y lit que des mots.
  const fullText = !semanticIds && Boolean(term?.trim());
  let query = fullText
    ? supabase.rpc('search_rex', { q: term }, { count: 'exact' }).select(columns)
    : supabase.from('rex').select(columns, { count: 'exact' });

  // Apply filters
  if (semanticIds) {
    query = query.in('id', semanticIds);
  }

  if (searchParams.type) {
    query = query.eq('type', searchParams.type);
  }

  if (searchParams.sdis) {
    query = query.eq('sdis_id', searchParams.sdis);
  }

  if (searchParams.severity) {
    query = query.eq('severity', searchParams.severity);
  }

  if (searchParams.status) {
    query = query.eq('status', searchParams.status);
  } else {
    // By default, only show validated and pending
    query = query.in('status', ['validated', 'pending']);
  }

  if (searchParams.interSdis === 'true') {
    // Filter REX with sdis_impliques in key_figures (JSONB array not empty)
    query = query
      .not('key_figures->sdis_impliques', 'is', null)
      .neq('key_figures->sdis_impliques', '[]');
  }

  if (searchParams.dateFrom) {
    query = query.gte('intervention_date', searchParams.dateFrom);
  }

  if (searchParams.dateTo) {
    query = query.lte('intervention_date', searchParams.dateTo);
  }

  if (searchParams.tags) {
    const tags = searchParams.tags.split(',');
    query = query.overlaps('tags', tags);
  }

  // En mode sémantique, l'ordre qui compte est celui de la pertinence — que la
  // base ne connaît pas, puisqu'il vient du classement rendu par la RPC. On
  // récupère donc l'ensemble (déjà borné à SEMANTIC_MATCH_LIMIT côté RPC) et
  // on trie puis pagine ici. Trier par date écraserait le classement.
  if (!semanticActive) {
    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + ITEMS_PER_PAGE - 1);
  }

  const { data, count: rowCount, error } = await query;
  // Les deux voies rendent la même forme, mais `rpc()` ne sait pas que
  // `search_rex` rend plusieurs lignes : le type est posé ici.
  const rows = data as SearchRow[] | null;

  let results = rows;
  let count = rowCount;

  if (semanticActive && rows) {
    const rank = new Map(semanticIds!.map((id, index) => [id, index]));
    const ordered = [...rows].sort(
      (a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity)
    );
    count = ordered.length;
    results = ordered.slice(offset, offset + ITEMS_PER_PAGE);
  }

  if (error) {
    logger.error('Search error:', error);
    return (
      <div className="bg-card border border-border rounded-xl p-8 text-center">
        <p className="text-destructive">Erreur lors de la recherche</p>
      </div>
    );
  }

  const totalPages = Math.ceil((count || 0) / ITEMS_PER_PAGE);
  const hasFilters = Object.values(searchParams).some((v) => v);

  if (!results || results.length === 0) {
    return (
      <div className="bg-card border border-border rounded-xl p-8 text-center">
        <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-muted-foreground">
          {hasFilters
            ? 'Aucun REX ne correspond à vos critères'
            : 'Utilisez les filtres ci-dessus pour rechercher des REX'}
        </p>
      </div>
    );
  }

  // Build pagination URL
  const buildPageUrl = (newPage: number) => {
    const params = new URLSearchParams();
    Object.entries(searchParams).forEach(([key, value]) => {
      if (value && key !== 'page') params.set(key, value);
    });
    params.set('page', newPage.toString());
    return `/search?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground flex items-center gap-2 flex-wrap">
          <span>
            <span className="font-semibold text-foreground">{count}</span> résultat
            {count !== 1 ? 's' : ''} trouvé{count !== 1 ? 's' : ''}
          </span>
          {/* Le repli doit se voir : demander la recherche sémantique et
              recevoir du plein texte sans le savoir laisserait croire que le
              classement par pertinence a joué. */}
          {semanticActive ? (
            <Badge variant="outline" className="text-[10px] font-normal">
              par pertinence
            </Badge>
          ) : (
            searchParams.semantic === 'true' &&
            term && (
              <Badge variant="outline" className="text-[10px] font-normal text-muted-foreground">
                recherche par mots-clés (sémantique indisponible)
              </Badge>
            )
          )}
        </p>
        {totalPages > 1 && (
          <p className="text-sm text-muted-foreground">
            Page {page} sur {totalPages}
          </p>
        )}
      </div>

      {/* Results list */}
      <div className="space-y-3">
        {results.map((rex) => {
          const severity = SEVERITY_CONFIG[rex.severity as keyof typeof SEVERITY_CONFIG];
          const status = STATUS_CONFIG[rex.status as keyof typeof STATUS_CONFIG];
          const sdisData = Array.isArray(rex.sdis) ? rex.sdis[0] : rex.sdis;
          const authorData = Array.isArray(rex.author) ? rex.author[0] : rex.author;
          const kf = (rex.key_figures as { sdis_impliques?: string[] }) || {};
          const isInterSdis = (kf.sdis_impliques?.length ?? 0) > 0;

          return (
            <Link
              key={rex.id}
              href={`/rex/${rex.id}`}
              className="block bg-card border border-border hover:border-primary/40 rounded-xl p-5 transition-all"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  {/* Header */}
                  <div className="flex items-center gap-3 mb-2">
                    <div
                      aria-hidden="true"
                      className={cn('w-2.5 h-2.5 rounded-full shrink-0', severity?.color)}
                      style={{
                        boxShadow: `0 0 8px ${severity?.hex || '#eab308'}50`,
                      }}
                    />
                    {/* La gravité en toutes lettres, pas seulement en couleur. */}
                    {severity && (
                      <span className={cn('text-xs font-medium shrink-0', severity.textColor)}>
                        {severity.label}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground uppercase font-medium">
                      {rex.type}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-xs',
                        rex.status === 'validated' &&
                          'bg-green-500/10 text-green-800 dark:text-green-400 border-green-500/30',
                        rex.status === 'pending' &&
                          'bg-orange-500/10 text-orange-800 dark:text-orange-400 border-orange-500/30'
                      )}
                    >
                      {status?.label}
                    </Badge>
                    {isInterSdis && (
                      <Badge
                        variant="outline"
                        className="text-xs border-blue-500/30 text-blue-800 dark:text-blue-400 bg-blue-500/10"
                      >
                        <Users className="w-3 h-3 mr-1" aria-hidden="true" />
                        Plusieurs SDIS engagés
                      </Badge>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className="text-base font-semibold text-foreground mb-2 line-clamp-2">
                    {rex.title}
                  </h3>

                  {/* Description excerpt */}
                  {rex.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                      {rex.description}
                    </p>
                  )}

                  {/* Meta info */}
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Building2 className="w-3 h-3" />
                      SDIS {sdisData?.code}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(rex.intervention_date).toLocaleDateString('fr-FR')}
                    </span>
                    <span className="flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {rex.views_count || 0}
                    </span>
                    {authorData && (
                      <span className="hidden sm:inline">
                        par {authorData.grade} {authorData.full_name}
                      </span>
                    )}
                  </div>

                  {/* Tags */}
                  {rex.tags && rex.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {rex.tags.slice(0, 4).map((tag: string) => (
                        <span key={tag} className="px-2 py-0.5 bg-muted rounded text-xs">
                          {tag}
                        </span>
                      ))}
                      {rex.tags.length > 4 && (
                        <span className="px-2 py-0.5 text-muted-foreground text-xs">
                          +{rex.tags.length - 4}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <Button variant="outline" size="sm" disabled={page <= 1} asChild={page > 1}>
            {page > 1 ? (
              <Link href={buildPageUrl(page - 1)}>
                <ChevronLeft className="w-4 h-4 mr-1" />
                Précédent
              </Link>
            ) : (
              <>
                <ChevronLeft className="w-4 h-4 mr-1" />
                Précédent
              </>
            )}
          </Button>

          <div className="flex items-center gap-1">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum: number;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (page <= 3) {
                pageNum = i + 1;
              } else if (page >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = page - 2 + i;
              }

              return (
                <Button
                  key={pageNum}
                  variant={pageNum === page ? 'default' : 'outline'}
                  size="sm"
                  className="w-8 h-8 p-0"
                  asChild={pageNum !== page}
                >
                  {pageNum !== page ? (
                    <Link href={buildPageUrl(pageNum)}>{pageNum}</Link>
                  ) : (
                    <span>{pageNum}</span>
                  )}
                </Button>
              );
            })}
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            asChild={page < totalPages}
          >
            {page < totalPages ? (
              <Link href={buildPageUrl(page + 1)}>
                Suivant
                <ChevronRight className="w-4 h-4 ml-1" />
              </Link>
            ) : (
              <>
                Suivant
                <ChevronRight className="w-4 h-4 ml-1" />
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
