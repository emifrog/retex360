'use client';

import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useDashboardCharts } from '@/lib/hooks/use-dashboard-data';

function ChartSkeleton() {
  return (
    <Card className="border-border/50 bg-card/80">
      <CardContent className="flex items-center justify-center h-[200px] sm:h-[280px] lg:h-80">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </CardContent>
    </Card>
  );
}

// Lazy-load chart components (recharts ~200KB)
const RexTimelineChart = dynamic(
  () => import('./rex-timeline-chart').then((m) => m.RexTimelineChart),
  { loading: () => <ChartSkeleton />, ssr: false }
);

const SeverityChart = dynamic(() => import('./severity-chart').then((m) => m.SeverityChart), {
  loading: () => <ChartSkeleton />,
  ssr: false,
});

const RexByTypeChart = dynamic(() => import('./rex-by-type-chart').then((m) => m.RexByTypeChart), {
  loading: () => <ChartSkeleton />,
  ssr: false,
});

/**
 * Ce qui s'affiche à la place d'un graphique sans données.
 *
 * Les trois graphiques avaient des valeurs par défaut fictives (156 critiques,
 * 423 majeurs, 1 247 REX…), montrées pendant le chargement et à chaque erreur :
 * un tableau de bord en panne affichait des chiffres plausibles et faux.
 */
function ChartMessage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="border-border/50 bg-card/80">
      <CardContent className="flex h-[200px] flex-col items-center justify-center gap-1 text-center sm:h-[280px]">
        <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </p>
        <p className="text-sm text-foreground">{children}</p>
      </CardContent>
    </Card>
  );
}

const UNAVAILABLE = 'Données indisponibles pour le moment.';
const EMPTY = 'Aucun REX à représenter pour le moment.';

export function ChartsContainer() {
  const { data, isLoading } = useDashboardCharts();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ChartSkeleton />
        </div>
        <div>
          <ChartSkeleton />
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        {data ? (
          <RexTimelineChart data={data.timeline} />
        ) : (
          <div role="alert">
            <ChartMessage title="Évolution des REX">{UNAVAILABLE}</ChartMessage>
          </div>
        )}
      </div>
      <div>
        {!data ? (
          <ChartMessage title="Répartition par gravité">{UNAVAILABLE}</ChartMessage>
        ) : data.bySeverity.length === 0 ? (
          <ChartMessage title="Répartition par gravité">{EMPTY}</ChartMessage>
        ) : (
          <SeverityChart data={data.bySeverity} />
        )}
      </div>
    </div>
  );
}

export function RexByTypeChartContainer() {
  const { data, isLoading } = useDashboardCharts();

  if (isLoading) return <ChartSkeleton />;
  if (!data) {
    return <ChartMessage title="REX par type d'intervention">{UNAVAILABLE}</ChartMessage>;
  }
  if (data.byType.length === 0) {
    return <ChartMessage title="REX par type d'intervention">{EMPTY}</ChartMessage>;
  }
  return <RexByTypeChart data={data.byType} />;
}
