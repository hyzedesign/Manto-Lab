import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ExternalLink,
  Film,
  Grid3X3,
  Heart,
  Link2,
  Loader2,
  Minus,
  Play,
  RefreshCw,
} from 'lucide-react';

export interface SocialVideoItem {
  id: string;
  title: string;
  thumbnail: string | null;
  views: number | null;
  likes: number | null;
  url: string;
  publishedAt?: string;
}

export interface SocialProfileMetrics {
  platform: 'youtube' | 'instagram' | 'facebook';
  connected: boolean;
  name: string;
  handle?: string;
  bio?: string;
  avatar?: string;
  profileUrl?: string;
  videosCount: number | null;
  followersCount: number | null;
  viewsCount: number | null;
  videos: SocialVideoItem[];
  error?: string;
  insightsNotice?: string;
}

export interface DailyMetricSnapshot {
  date: string;
  firstRecordedAt?: number;
  updatedAt: number;
  followersCount: number | null;
  viewsCount: number | null;
  videosCount: number | null;
  openingFollowersCount?: number | null;
  openingViewsCount?: number | null;
  openingVideosCount?: number | null;
}

export interface DailyHistoryPoint extends DailyMetricSnapshot {
  followersDelta: number | null;
  viewsDelta: number | null;
  videosDelta: number | null;
}

export interface DailyPlatformEvolution {
  platform: 'youtube' | 'instagram' | 'facebook';
  connected: boolean;
  today: DailyMetricSnapshot | null;
  previous: DailyMetricSnapshot | null;
  comparedToYesterday: boolean;
  daysTracked: number;
  deltas: {
    followers: number | null;
    views: number | null;
    videos: number | null;
    followersPct: number | null;
    viewsPct: number | null;
  };
  intradayDeltas?: {
    followers: number | null;
    views: number | null;
    videos: number | null;
  };
  history: DailyHistoryPoint[];
}

interface SocialMetricsResponse {
  updatedAt: number;
  profiles: {
    youtube: SocialProfileMetrics;
    instagram: SocialProfileMetrics;
    facebook: SocialProfileMetrics;
  };
  dailyEvolution?: {
    todayDate: string;
    yesterdayDate: string;
    currentBrazilTime?: string;
    dayWindowLabel?: string;
    youtube: DailyPlatformEvolution;
    instagram: DailyPlatformEvolution;
    facebook: DailyPlatformEvolution;
  };
}

const LOCAL_METRICS_BACKUP_KEY = 'manto-lab-metrics-daily-v1';

type LocalMetricsBackup = Partial<Record<'youtube' | 'instagram' | 'facebook', DailyMetricSnapshot[]>>;

function readLocalMetricsBackup(): LocalMetricsBackup {
  try {
    const raw = localStorage.getItem(LOCAL_METRICS_BACKUP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as LocalMetricsBackup;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalMetricsBackup(data: LocalMetricsBackup): void {
  try {
    localStorage.setItem(LOCAL_METRICS_BACKUP_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

function calcDelta(cur: number | null | undefined, prev: number | null | undefined): number | null {
  if (typeof cur !== 'number' || !Number.isFinite(cur)) return null;
  if (typeof prev !== 'number' || !Number.isFinite(prev)) return null;
  return cur - prev;
}

function calcPct(cur: number | null | undefined, prev: number | null | undefined): number | null {
  const d = calcDelta(cur, prev);
  if (d === null || typeof prev !== 'number' || prev <= 0) return null;
  return Math.round((d / prev) * 1000) / 10;
}

function mergeDailyEvolutionWithLocalBackup(
  resp: SocialMetricsResponse
): { merged: SocialMetricsResponse; missingOnServer: LocalMetricsBackup; hasMissing: boolean } {
  if (!resp.dailyEvolution) {
    return { merged: resp, missingOnServer: {}, hasMissing: false };
  }

  const backup = readLocalMetricsBackup();
  const nextBackup: LocalMetricsBackup = { ...backup };
  const missingOnServer: LocalMetricsBackup = {};
  let hasMissing = false;
  const { todayDate, yesterdayDate } = resp.dailyEvolution;
  const nextDaily = { ...resp.dailyEvolution };

  for (const platform of ['youtube', 'instagram', 'facebook'] as const) {
    const serverEvo = resp.dailyEvolution[platform];
    if (!serverEvo.connected) continue;

    const serverHistory = serverEvo.history ?? [];
    const serverDateSet = new Set(serverHistory.map((h) => h.date));
    const localList = Array.isArray(backup[platform]) ? backup[platform]! : [];

    const missingForPlatform = localList.filter(
      (item) => item && item.date && item.date <= todayDate && !serverDateSet.has(item.date)
    );
    if (missingForPlatform.length > 0) {
      missingOnServer[platform] = missingForPlatform;
      hasMissing = true;
    }

    const byDate = new Map<string, DailyMetricSnapshot>();
    for (const item of localList) {
      if (item?.date && item.date <= todayDate) byDate.set(item.date, item);
    }
    for (const item of serverHistory) {
      if (item?.date) {
        const existing = byDate.get(item.date);
        byDate.set(item.date, {
          date: item.date,
          firstRecordedAt: item.firstRecordedAt ?? existing?.firstRecordedAt ?? item.updatedAt,
          updatedAt: item.updatedAt,
          followersCount: item.followersCount,
          viewsCount: item.viewsCount,
          videosCount: item.videosCount,
          openingFollowersCount: item.openingFollowersCount ?? existing?.openingFollowersCount ?? item.followersCount,
          openingViewsCount: item.openingViewsCount ?? existing?.openingViewsCount ?? item.viewsCount,
          openingVideosCount: item.openingVideosCount ?? existing?.openingVideosCount ?? item.videosCount,
        });
      }
    }

    const unified = Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-90);
    nextBackup[platform] = unified;

    const todaySnap =
      unified.find((s) => s.date === todayDate) ??
      (unified.length > 0 ? unified[unified.length - 1] : null);
    const prior = todaySnap ? unified.filter((s) => s.date < todaySnap.date) : [];
    const prevSnap =
      prior.find((s) => s.date === yesterdayDate) ??
      (prior.length > 0 ? prior[prior.length - 1] : null);

    const recent14 = unified.slice(-14);
    const historyPoints: DailyHistoryPoint[] = recent14.map((snap, idx) => {
      const prev = idx > 0 ? recent14[idx - 1] : null;
      return {
        ...snap,
        followersDelta: prev ? calcDelta(snap.followersCount, prev.followersCount) : null,
        viewsDelta: prev ? calcDelta(snap.viewsCount, prev.viewsCount) : null,
        videosDelta: prev ? calcDelta(snap.videosCount, prev.videosCount) : null,
      };
    });

    nextDaily[platform] = {
      ...serverEvo,
      today: todaySnap,
      previous: prevSnap,
      comparedToYesterday: Boolean(prevSnap && prevSnap.date === yesterdayDate),
      daysTracked: unified.length,
      deltas: {
        followers: todaySnap && prevSnap ? calcDelta(todaySnap.followersCount, prevSnap.followersCount) : null,
        views: todaySnap && prevSnap ? calcDelta(todaySnap.viewsCount, prevSnap.viewsCount) : null,
        videos: todaySnap && prevSnap ? calcDelta(todaySnap.videosCount, prevSnap.videosCount) : null,
        followersPct: todaySnap && prevSnap ? calcPct(todaySnap.followersCount, prevSnap.followersCount) : null,
        viewsPct: todaySnap && prevSnap ? calcPct(todaySnap.viewsCount, prevSnap.viewsCount) : null,
      },
      intradayDeltas: todaySnap
        ? {
            followers: calcDelta(todaySnap.followersCount, todaySnap.openingFollowersCount),
            views: calcDelta(todaySnap.viewsCount, todaySnap.openingViewsCount),
            videos: calcDelta(todaySnap.videosCount, todaySnap.openingVideosCount),
          }
        : { followers: null, views: null, videos: null },
      history: historyPoints,
    };
  }

  saveLocalMetricsBackup(nextBackup);
  return {
    merged: { ...resp, dailyEvolution: nextDaily },
    missingOnServer,
    hasMissing,
  };
}

type EvolutionMetricKey = 'views' | 'followers' | 'videos';
type PlatformId = 'youtube' | 'instagram' | 'facebook';

interface MetricsDashboardProps {
  onGoToPublish: () => void;
}

function formatCompactCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace('.0', '').replace('.', ',')} mi`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(1).replace('.0', '').replace('.', ',')} mil`;
  }
  return value.toLocaleString('pt-BR');
}

function formatSignedDelta(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatCompactCount(value)}`;
}

function formatOverlayCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace('.0', '')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace('.0', '')}K`;
  }
  return String(value);
}

function formatShortBrDate(isoDate: string | null | undefined): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '—';
  const [, month, day] = isoDate.split('-');
  return `${day}/${month}`;
}

const PLATFORM_META: Record<
  PlatformId,
  {
    label: string;
    followersLabel: string;
    ringClass: string;
    initialBg: string;
    initialLetter: string;
    accentHex: string;
  }
> = {
  youtube: {
    label: 'YouTube',
    followersLabel: 'Inscritos',
    ringClass: 'ring-[#DC2626]/70',
    initialBg: 'bg-[#DC2626]',
    initialLetter: 'YT',
    accentHex: '#DC2626',
  },
  instagram: {
    label: 'Instagram',
    followersLabel: 'Seguidores',
    ringClass: 'ring-[#E1306C]/70',
    initialBg: 'bg-[#E1306C]',
    initialLetter: 'IG',
    accentHex: '#E1306C',
  },
  facebook: {
    label: 'Facebook',
    followersLabel: 'Seguidores',
    ringClass: 'ring-[#2563EB]/70',
    initialBg: 'bg-[#2563EB]',
    initialLetter: 'FB',
    accentHex: '#2563EB',
  },
};

const METRIC_LABELS: Record<EvolutionMetricKey, string> = {
  views: 'Visualizações',
  followers: 'Seguidores',
  videos: 'Vídeos',
};

function getMetricValueFromPoint(
  point: DailyMetricSnapshot | null | undefined,
  metric: EvolutionMetricKey
): number | null {
  if (!point) return null;
  if (metric === 'views') return point.viewsCount;
  if (metric === 'followers') return point.followersCount;
  return point.videosCount;
}

function getMetricDeltaFromPoint(
  point: DailyHistoryPoint | null | undefined,
  metric: EvolutionMetricKey
): number | null {
  if (!point) return null;
  if (metric === 'views') return point.viewsDelta;
  if (metric === 'followers') return point.followersDelta;
  return point.videosDelta;
}

function getDeltaColorClass(delta: number | null | undefined): string {
  if (delta === null || delta === undefined || !Number.isFinite(delta) || delta === 0) {
    return 'text-[#8E95A3]';
  }
  return delta > 0 ? 'text-[#4ADE80]' : 'text-[#F87171]';
}

const DailyEvolutionPanel: React.FC<{
  dailyEvolution: NonNullable<SocialMetricsResponse['dailyEvolution']>;
  profiles: SocialMetricsResponse['profiles'];
}> = ({ dailyEvolution, profiles }) => {
  const [selectedMetric, setSelectedMetric] = useState<EvolutionMetricKey>('views');
  const platforms: PlatformId[] = ['youtube', 'instagram', 'facebook'];

  const connectedCount = platforms.filter((p) => profiles[p].connected).length;

  // Union of all recorded dates across all connected platforms (sorted ascending, last 10 days)
  const timelineDates = useMemo(() => {
    const dateSet = new Set<string>();
    for (const p of platforms) {
      for (const point of dailyEvolution[p].history) {
        dateSet.add(point.date);
      }
    }
    return Array.from(dateSet).sort((a, b) => a.localeCompare(b)).slice(-10);
  }, [dailyEvolution]);

  const hasMultiDayComparison = useMemo(
    () => platforms.some((p) => dailyEvolution[p].previous !== null),
    [dailyEvolution]
  );

  // Build lookup map per platform & date for chart & table
  const historyMap = useMemo(() => {
    const map: Record<PlatformId, Record<string, DailyHistoryPoint>> = {
      youtube: {},
      instagram: {},
      facebook: {},
    };
    for (const p of platforms) {
      for (const point of dailyEvolution[p].history) {
        map[p][point.date] = point;
      }
    }
    return map;
  }, [dailyEvolution]);

  // Compute max scale for SVG daily delta bar chart
  const chartData = useMemo(() => {
    const datesToPlot = timelineDates.slice(-7);
    const useDeltas = hasMultiDayComparison;
    let maxAbs = 1;
    const rows = datesToPlot.map((date) => {
      const vals: Record<PlatformId, number | null> = {
        youtube: null,
        instagram: null,
        facebook: null,
      };
      for (const p of platforms) {
        const pt = historyMap[p][date];
        const raw = useDeltas
          ? getMetricDeltaFromPoint(pt, selectedMetric)
          : getMetricValueFromPoint(pt, selectedMetric);
        vals[p] = raw;
        if (typeof raw === 'number' && Math.abs(raw) > maxAbs) {
          maxAbs = Math.abs(raw);
        }
      }
      return { date, vals };
    });
    return { rows, maxAbs, useDeltas };
  }, [hasMultiDayComparison, historyMap, selectedMetric, timelineDates]);

  if (connectedCount === 0) return null;

  return (
    <section
      aria-label="Evolução diária das redes sociais"
      className="mb-6 bg-[#14161B] border border-[#262A33] rounded-2xl overflow-hidden"
    >
      {/* Top Bar */}
      <div className="px-4 sm:px-5 py-4 border-b border-[#1F232B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#F4F5F7] shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#F4F5F7]">
              Comparativo Diário vs. Dia Anterior
            </h2>
            <span className="text-[11px] font-mono text-[#93C5FD] bg-[#1E3A8A]/30 border border-[#1D4ED8]/45 px-2 py-0.5 rounded-md tabular-nums">
              Ciclo: 00:00 às 23:59 (BRT)
            </span>
          </div>
          <p className="text-xs text-[#8E95A3] mt-1 tabular-nums">
            {hasMultiDayComparison
              ? `Ontem (${formatShortBrDate(dailyEvolution.yesterdayDate)} · 00:00–23:59) vs. Hoje (${formatShortBrDate(dailyEvolution.todayDate)}${dailyEvolution.currentBrazilTime ? ` · até ${dailyEvolution.currentBrazilTime}` : ''})`
              : `Dia atual (${formatShortBrDate(dailyEvolution.todayDate)} · 00:00–23:59) em monitoramento — o fechamento das 23:59 fica salvo automaticamente para comparar com o dia seguinte`}
          </p>
        </div>

        {/* Functional Metric Switcher */}
        <div
          role="tablist"
          aria-label="Métrica de evolução diária"
          className="inline-grid grid-cols-3 gap-1 p-1 bg-[#101217] border border-[#222630] rounded-xl self-start sm:self-auto"
        >
          {(['views', 'followers', 'videos'] as EvolutionMetricKey[]).map((metricKey) => {
            const active = selectedMetric === metricKey;
            return (
              <button
                key={metricKey}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedMetric(metricKey)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#232732] text-[#F4F5F7]'
                    : 'text-[#8E95A3] hover:text-[#F4F5F7]'
                }`}
              >
                {METRIC_LABELS[metricKey]}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Column Network Daily Delta Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#1F232B]">
        {platforms.map((platform) => {
          const meta = PLATFORM_META[platform];
          const evo = dailyEvolution[platform];
          const profile = profiles[platform];
          const currentTotal = getMetricValueFromPoint(evo.today, selectedMetric);
          const prevTotal = getMetricValueFromPoint(evo.previous, selectedMetric);
          const activeDelta =
            selectedMetric === 'views'
              ? evo.deltas.views
              : selectedMetric === 'followers'
                ? evo.deltas.followers
                : evo.deltas.videos;
          const activePct =
            selectedMetric === 'views'
              ? evo.deltas.viewsPct
              : selectedMetric === 'followers'
                ? evo.deltas.followersPct
                : null;

          const comparisonLabel = evo.previous
            ? evo.comparedToYesterday
              ? `vs. ontem (${formatShortBrDate(evo.previous.date)})`
              : `vs. ${formatShortBrDate(evo.previous.date)}`
            : evo.connected
              ? '1º dia salvo'
              : 'Desconectado';

          return (
            <div key={platform} className="p-4 sm:p-5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: meta.accentHex }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold text-[#F4F5F7] truncate">
                    {meta.label}
                  </span>
                  {profile.connected && profile.handle && (
                    <span className="text-[11px] text-[#8E95A3] truncate">
                      {profile.handle}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-[#8E95A3] tabular-nums whitespace-nowrap shrink-0">
                  {comparisonLabel}
                </span>
              </div>

              {!evo.connected ? (
                <p className="text-xs text-[#8E95A3] py-2">
                  Conta não conectada — conecte na aba Publicar para acompanhar a evolução diária.
                </p>
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-2 pt-0.5">
                    <div className="flex items-baseline gap-2 min-w-0">
                      {activeDelta !== null ? (
                        <span
                          className={`font-display text-2xl font-bold tracking-tight tabular-nums inline-flex items-center gap-0.5 ${getDeltaColorClass(activeDelta)}`}
                        >
                          {activeDelta > 0 ? (
                            <ArrowUpRight className="w-4 h-4 shrink-0" />
                          ) : activeDelta < 0 ? (
                            <ArrowDownRight className="w-4 h-4 shrink-0" />
                          ) : (
                            <Minus className="w-3.5 h-3.5 shrink-0" />
                          )}
                          {formatSignedDelta(activeDelta)}
                        </span>
                      ) : (
                        <span className="font-display text-2xl font-bold tracking-tight text-[#F4F5F7] tabular-nums">
                          {formatCompactCount(currentTotal)}
                        </span>
                      )}

                      {activePct !== null && (
                        <span
                          className={`text-xs font-mono font-semibold tabular-nums ${getDeltaColorClass(activeDelta)}`}
                        >
                          {activePct > 0 ? '+' : ''}
                          {activePct.toFixed(1).replace('.', ',')}%
                        </span>
                      )}
                    </div>

                    <div className="text-right text-[11px] text-[#A1A7B4] tabular-nums shrink-0">
                      <div>
                        Hoje ({formatShortBrDate(dailyEvolution.todayDate)}):{' '}
                        <span className="font-semibold text-[#F4F5F7]">
                          {formatCompactCount(currentTotal)}
                        </span>
                      </div>
                      <div className="text-[#8E95A3]">
                        {evo.previous
                          ? `Ontem (${formatShortBrDate(evo.previous.date)}): ${formatCompactCount(prevTotal)}`
                          : 'Ontem: aguardando virada 00:00'}
                      </div>
                    </div>
                  </div>

                  {/* Side-by-Side Ontem vs Hoje Comparison Bar */}
                  <div className="grid grid-cols-3 gap-1.5 bg-[#101217] border border-[#222630] rounded-lg px-2.5 py-2 text-[11px] tabular-nums">
                    <div className="flex flex-col">
                      <span className="text-[10px] text-[#788090]">
                        Ontem {evo.previous ? formatShortBrDate(evo.previous.date) : formatShortBrDate(dailyEvolution.yesterdayDate)}
                      </span>
                      <span className="font-semibold text-[#C8CDD8]">
                        {prevTotal !== null ? formatCompactCount(prevTotal) : '—'}
                      </span>
                    </div>
                    <div className="flex flex-col border-x border-[#1F232B] px-2">
                      <span className="text-[10px] text-[#788090]">
                        Hoje {formatShortBrDate(dailyEvolution.todayDate)}
                      </span>
                      <span className="font-semibold text-[#F4F5F7]">
                        {formatCompactCount(currentTotal)}
                      </span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-[10px] text-[#788090]">
                        {activeDelta !== null ? 'Diferença' : 'Desde 00:00'}
                      </span>
                      {activeDelta !== null ? (
                        <span className={`font-mono font-bold ${getDeltaColorClass(activeDelta)}`}>
                          {formatSignedDelta(activeDelta)}
                        </span>
                      ) : (
                        <span
                          className={`font-mono font-semibold ${getDeltaColorClass(
                            selectedMetric === 'views'
                              ? evo.intradayDeltas?.views
                              : selectedMetric === 'followers'
                                ? evo.intradayDeltas?.followers
                                : evo.intradayDeltas?.videos
                          )}`}
                        >
                          {formatSignedDelta(
                            selectedMetric === 'views'
                              ? evo.intradayDeltas?.views ?? 0
                              : selectedMetric === 'followers'
                                ? evo.intradayDeltas?.followers ?? 0
                                : evo.intradayDeltas?.videos ?? 0
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Compact cross-metric daily deltas */}
                  <div className="pt-2 mt-0.5 border-t border-[#1F232B] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-[#A1A7B4]">
                    <span>
                      {meta.followersLabel}:{' '}
                      <strong className={getDeltaColorClass(evo.deltas.followers)}>
                        {evo.deltas.followers !== null
                          ? formatSignedDelta(evo.deltas.followers)
                          : formatCompactCount(evo.today?.followersCount)}
                      </strong>
                    </span>
                    <span>
                      Views:{' '}
                      <strong className={getDeltaColorClass(evo.deltas.views)}>
                        {evo.deltas.views !== null
                          ? formatSignedDelta(evo.deltas.views)
                          : formatCompactCount(evo.today?.viewsCount)}
                      </strong>
                    </span>
                    <span>
                      Vídeos:{' '}
                      <strong className={getDeltaColorClass(evo.deltas.videos)}>
                        {evo.deltas.videos !== null
                          ? formatSignedDelta(evo.deltas.videos)
                          : formatCompactCount(evo.today?.videosCount)}
                      </strong>
                    </span>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Daily Chart + Day-by-Day Table */}
      {timelineDates.length > 0 && (
        <div className="border-t border-[#1F232B] bg-[#101217] px-4 sm:px-5 py-4 flex flex-col gap-4">
          {/* Grouped Bar Visualization */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F4F5F7]">
                {chartData.useDeltas
                  ? `Ganho diário de ${METRIC_LABELS[selectedMetric].toLowerCase()} por rede (últimos ${chartData.rows.length} dias)`
                  : `Registro inicial de ${METRIC_LABELS[selectedMetric].toLowerCase()} por rede`}
              </span>
              <div className="flex items-center gap-3 text-[11px] text-[#A1A7B4]">
                {platforms.map((p) => (
                  <span key={p} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: PLATFORM_META[p].accentHex }}
                    />
                    {PLATFORM_META[p].label}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-[#14161B] border border-[#262A33] rounded-xl p-3 sm:p-4">
              <div className="grid gap-2 items-end h-[126px]" style={{ gridTemplateColumns: `repeat(${chartData.rows.length}, minmax(0, 1fr))` }}>
                {chartData.rows.map((row) => (
                  <div key={row.date} className="flex flex-col items-center justify-end h-full gap-1.5 min-w-0">
                    <div className="flex-1 w-full flex items-end justify-center gap-1 sm:gap-1.5 pt-2">
                      {platforms.map((p) => {
                        const val = row.vals[p];
                        if (val === null) {
                          return (
                            <div
                              key={p}
                              className="w-2.5 sm:w-3.5 h-[3px] rounded-full bg-[#262A33]"
                              title={`${PLATFORM_META[p].label} (${formatShortBrDate(row.date)}): sem registro`}
                            />
                          );
                        }
                        const heightPct =
                          val === 0
                            ? 4
                            : Math.max(10, Math.round((Math.abs(val) / chartData.maxAbs) * 100));
                        const isNegative = val < 0;
                        return (
                          <div
                            key={p}
                            className="w-2.5 sm:w-3.5 rounded-t-sm transition-all"
                            style={{
                              height: `${heightPct}%`,
                              backgroundColor: isNegative ? '#EF4444' : PLATFORM_META[p].accentHex,
                              opacity: val === 0 ? 0.3 : 0.92,
                            }}
                            title={`${PLATFORM_META[p].label} · ${formatShortBrDate(row.date)}: ${
                              chartData.useDeltas ? formatSignedDelta(val) : formatCompactCount(val)
                            }`}
                          />
                        );
                      })}
                    </div>
                    <span className="text-[10px] font-mono text-[#8E95A3] tabular-nums">
                      {formatShortBrDate(row.date)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Compact Day-by-Day Comparison Table */}
          <div className="overflow-x-auto bg-[#14161B] border border-[#262A33] rounded-xl">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#222630] text-[11px] text-[#8E95A3]">
                  <th className="py-2.5 px-3 font-semibold">Data</th>
                  <th className="py-2.5 px-3 font-semibold">YouTube</th>
                  <th className="py-2.5 px-3 font-semibold">Instagram</th>
                  <th className="py-2.5 px-3 font-semibold">Facebook</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Saldo do Dia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F232B]">
                {[...timelineDates]
                  .reverse()
                  .slice(0, 7)
                  .map((date) => {
                    let combinedDelta = 0;
                    let hasAnyDelta = false;
                    for (const p of platforms) {
                      const d = getMetricDeltaFromPoint(historyMap[p][date], selectedMetric);
                      if (d !== null) {
                        combinedDelta += d;
                        hasAnyDelta = true;
                      }
                    }

                    return (
                      <tr key={date} className="hover:bg-[#1A1D24] transition-colors">
                        <td className="py-2.5 px-3 font-mono text-[#F4F5F7] font-medium whitespace-nowrap">
                          {formatShortBrDate(date)}
                          {date === dailyEvolution.todayDate && (
                            <span className="ml-1.5 font-sans text-[10px] text-[#60A5FA] font-semibold">
                              Hoje
                            </span>
                          )}
                        </td>
                        {platforms.map((p) => {
                          const pt = historyMap[p][date];
                          const val = getMetricValueFromPoint(pt, selectedMetric);
                          const delta = getMetricDeltaFromPoint(pt, selectedMetric);
                          return (
                            <td key={p} className="py-2.5 px-3 whitespace-nowrap">
                              <span className="font-semibold text-[#F4F5F7]">
                                {formatCompactCount(val)}
                              </span>
                              {delta !== null && (
                                <span
                                  className={`ml-1.5 font-mono text-[11px] font-semibold ${getDeltaColorClass(delta)}`}
                                >
                                  ({formatSignedDelta(delta)})
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap">
                          {hasAnyDelta ? (
                            <span className={getDeltaColorClass(combinedDelta)}>
                              {formatSignedDelta(combinedDelta)}
                            </span>
                          ) : (
                            <span className="text-[#6B7280]">Base</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};

const VideoThumbnailTile: React.FC<{ video: SocialVideoItem }> = ({ video }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <a
      href={video.url}
      target="_blank"
      rel="noopener noreferrer"
      title={video.title}
      className="group relative aspect-[3/4] w-full overflow-hidden bg-[#18181B] block focus-visible:outline-2 focus-visible:outline-[#2563EB]"
    >
      {video.thumbnail && !imgFailed ? (
        <img
          src={video.thumbnail}
          alt={video.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-200"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center bg-[#18181B] text-white/75">
          <Film className="w-5 h-5 mb-1 opacity-70" />
          <span className="text-[10px] leading-tight line-clamp-2">{video.title}</span>
        </div>
      )}

      {/* Measured contrast scrim for legible views & likes overlay */}
      <div className="absolute inset-x-0 bottom-0 pt-7 pb-1.5 px-1.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex items-center justify-between gap-1 text-[10px] font-mono font-medium text-white tabular-nums">
        <span className="inline-flex items-center gap-0.5 truncate">
          <Play className="w-2.5 h-2.5 fill-white shrink-0" />
          {formatOverlayCount(video.views)}
        </span>
        <span className="inline-flex items-center gap-0.5 truncate">
          <Heart className="w-2.5 h-2.5 fill-white shrink-0" />
          {formatOverlayCount(video.likes)}
        </span>
      </div>
    </a>
  );
};

const InstagramStyleProfileCard: React.FC<{
  profile: SocialProfileMetrics;
  evolution?: DailyPlatformEvolution;
  isLoading: boolean;
  isReauthorizingMeta?: boolean;
  onRefresh: () => void;
  onGoToPublish: () => void;
  onReauthorizeMeta?: () => void;
}> = ({
  profile,
  evolution,
  isLoading,
  isReauthorizingMeta = false,
  onRefresh,
  onGoToPublish,
  onReauthorizeMeta,
}) => {
  const meta = PLATFORM_META[profile.platform];
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile.avatar]);

  const compareTitle = evolution?.previous
    ? `Evolução em relação a ${formatShortBrDate(evolution.previous.date)}`
    : undefined;

  return (
    <article className="bg-[#14161B] border border-[#262A33] rounded-2xl overflow-hidden flex flex-col">
      {/* Instagram Mobile Top Handle Bar */}
      <div className="px-4 py-3 border-b border-[#1F232B] flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2">
          <span className="font-display text-sm font-bold text-[#F4F5F7] truncate">
            {profile.handle || profile.name}
          </span>
          <span className="text-xs text-[#8E95A3] shrink-0">· {meta.label}</span>
        </div>
        {profile.connected && profile.profileUrl ? (
          <a
            href={profile.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[#A1A7B4] hover:text-[#F4F5F7] rounded-lg transition-colors shrink-0"
            aria-label={`Abrir perfil ${meta.label}`}
            title={`Abrir ${meta.label}`}
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        ) : (
          <span className="text-[11px] text-[#8E95A3] whitespace-nowrap shrink-0">
            Desconectado
          </span>
        )}
      </div>

      {/* Instagram Mobile Profile Header: Avatar + 3 Metric Columns */}
      <div className="px-4 pt-4 pb-3 flex flex-col gap-3">
        <div className="flex items-center gap-4">
          <div
            className={`w-[72px] h-[72px] rounded-full p-[2.5px] ring-2 ${meta.ringClass} shrink-0`}
          >
            {profile.avatar && !avatarFailed ? (
              <img
                src={profile.avatar}
                alt={profile.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-full h-full rounded-full object-cover bg-[#1C1F26]"
              />
            ) : (
              <div
                className={`w-full h-full rounded-full ${meta.initialBg} text-white font-display font-bold text-lg flex items-center justify-center`}
              >
                {meta.initialLetter}
              </div>
            )}
          </div>

          <div className="flex-1 grid grid-cols-3 gap-1 text-center min-w-0">
            <div className="flex flex-col items-center" title={compareTitle}>
              <span className="font-display text-base font-bold text-[#F4F5F7] tabular-nums leading-tight">
                {formatCompactCount(profile.videosCount)}
              </span>
              <span className="text-[11px] text-[#A1A7B4] leading-tight mt-0.5 truncate max-w-full">
                Vídeos
              </span>
              {evolution?.deltas.videos !== null && evolution?.deltas.videos !== undefined && (
                <span
                  className={`text-[10px] font-mono font-semibold tabular-nums mt-0.5 ${getDeltaColorClass(evolution.deltas.videos)}`}
                >
                  {formatSignedDelta(evolution.deltas.videos)}
                </span>
              )}
            </div>

            <div className="flex flex-col items-center" title={compareTitle}>
              <span className="font-display text-base font-bold text-[#F4F5F7] tabular-nums leading-tight">
                {formatCompactCount(profile.followersCount)}
              </span>
              <span className="text-[11px] text-[#A1A7B4] leading-tight mt-0.5 truncate max-w-full">
                {meta.followersLabel}
              </span>
              {evolution?.deltas.followers !== null && evolution?.deltas.followers !== undefined && (
                <span
                  className={`text-[10px] font-mono font-semibold tabular-nums mt-0.5 ${getDeltaColorClass(evolution.deltas.followers)}`}
                >
                  {formatSignedDelta(evolution.deltas.followers)}
                </span>
              )}
            </div>

            <div className="flex flex-col items-center" title={compareTitle}>
              <span className="font-display text-base font-bold text-[#F4F5F7] tabular-nums leading-tight">
                {formatCompactCount(profile.viewsCount)}
              </span>
              <span className="text-[11px] text-[#A1A7B4] leading-tight mt-0.5 truncate max-w-full">
                Visualizações
              </span>
              {evolution?.deltas.views !== null && evolution?.deltas.views !== undefined && (
                <span
                  className={`text-[10px] font-mono font-semibold tabular-nums mt-0.5 ${getDeltaColorClass(evolution.deltas.views)}`}
                >
                  {formatSignedDelta(evolution.deltas.views)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Direct Previous-Day Comparison Strip inside each network card */}
        {profile.connected && evolution && (
          <div className="bg-[#101217] border border-[#222630] rounded-xl px-3 py-2 flex flex-col gap-1 text-[11px] tabular-nums">
            <div className="flex items-center justify-between gap-2 text-[10px] text-[#8E95A3]">
              <span className="font-semibold text-[#C8CDD8]">
                {evolution.previous
                  ? `vs. dia anterior (${formatShortBrDate(evolution.previous.date)} · 00:00–23:59)`
                  : 'Ciclo hoje (00:00–23:59) · fechamento automático às 23:59'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-0.5">
              <div className="flex flex-col">
                <span className="text-[10px] text-[#788090]">Vídeos</span>
                <span className={`font-mono font-semibold ${getDeltaColorClass(evolution.deltas.videos)}`}>
                  {evolution.deltas.videos !== null
                    ? formatSignedDelta(evolution.deltas.videos)
                    : evolution.previous
                      ? '—'
                      : `${formatSignedDelta(evolution.intradayDeltas?.videos ?? 0)} hoje`}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-[#788090]">{meta.followersLabel}</span>
                <span className={`font-mono font-semibold ${getDeltaColorClass(evolution.deltas.followers)}`}>
                  {evolution.deltas.followers !== null
                    ? formatSignedDelta(evolution.deltas.followers)
                    : evolution.previous
                      ? '—'
                      : `${formatSignedDelta(evolution.intradayDeltas?.followers ?? 0)} hoje`}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-[#788090]">Views</span>
                <span className={`font-mono font-semibold ${getDeltaColorClass(evolution.deltas.views)}`}>
                  {evolution.deltas.views !== null
                    ? formatSignedDelta(evolution.deltas.views)
                    : evolution.previous
                      ? '—'
                      : `${formatSignedDelta(evolution.intradayDeltas?.views ?? 0)} hoje`}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Display Name & Bio */}
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#F4F5F7] truncate">{profile.name}</h3>
          <p className="text-xs text-[#8E95A3] line-clamp-2 mt-0.5">
            {profile.bio
              ? profile.bio
              : profile.connected
                ? `Conta ${meta.label} conectada ao painel Manto Lab`
                : `Conecte sua conta ${meta.label} na aba Publicar para ver métricas reais e grade de vídeos.`}
          </p>
        </div>

        {/* Instagram-Style Action Row */}
        {profile.connected ? (
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="min-h-[40px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
            <button
              type="button"
              onClick={onGoToPublish}
              className="min-h-[40px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              Postar Novo
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onGoToPublish}
            className="w-full min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0B0C0F] bg-[#F4F5F7] hover:bg-white active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            Conectar {meta.label}
          </button>
        )}

        {profile.error && (
          <p className="text-[11px] text-[#FCA5A5] bg-[#450A0A]/45 border border-[#991B1B]/60 rounded-lg px-2.5 py-2">
            {profile.error}
          </p>
        )}

        {profile.insightsNotice && !profile.error && (
          <div className="text-[11px] text-[#FCD34D] bg-[#451A03]/45 border border-[#92400E]/60 rounded-lg px-2.5 py-2 flex flex-col gap-2">
            <p className="leading-relaxed">{profile.insightsNotice}</p>
            {profile.platform === 'instagram' && onReauthorizeMeta ? (
              <button
                type="button"
                disabled={isReauthorizingMeta}
                onClick={onReauthorizeMeta}
                className="self-start inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#1877F2] hover:bg-[#2563EB] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {isReauthorizingMeta && <Loader2 className="w-3 h-3 animate-spin" />}
                Autorizar Visualizações Agora
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoToPublish}
                className="self-start font-semibold text-[#F4F5F7] underline underline-offset-2 hover:text-[#60A5FA] cursor-pointer"
              >
                Gerenciar em Publicar
              </button>
            )}
          </div>
        )}
      </div>

      {/* Instagram Grid Tab Divider */}
      <div className="border-t border-[#1F232B] grid grid-cols-1">
        <div className="py-2.5 flex items-center justify-center gap-1.5 text-[#F4F5F7] border-b-2 border-[#F4F5F7] mx-auto px-6">
          <Grid3X3 className="w-4 h-4" />
          <span className="text-[11px] font-semibold">Últimos vídeos</span>
        </div>
      </div>

      {/* 3x3 Posted Videos Thumbnail Grid */}
      <div className="flex-1 bg-[#101217]">
        {isLoading && profile.videos.length === 0 ? (
          <div className="grid grid-cols-3 gap-[2px] p-[2px]">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[3/4] bg-[#1C1F26] animate-pulse"
              />
            ))}
          </div>
        ) : profile.videos.length > 0 ? (
          <div className="grid grid-cols-3 gap-[2px] bg-[#1F232B]">
            {profile.videos.slice(0, 9).map((video) => (
              <VideoThumbnailTile key={video.id} video={video} />
            ))}
          </div>
        ) : (
          <div className="px-4 py-10 text-center flex flex-col items-center justify-center gap-2">
            <Film className="w-6 h-6 text-[#525866]" />
            <p className="text-xs font-medium text-[#A1A7B4]">
              {profile.connected
                ? 'Nenhum vídeo publicado ainda nesta conta'
                : `Conecte o ${meta.label} para exibir a grade 3×3`}
            </p>
            <p className="text-[11px] text-[#6B7280] max-w-[230px]">
              {profile.connected
                ? 'Assim que publicar seus primeiros Shorts ou Reels, as miniaturas com visualizações e curtidas aparecem aqui.'
                : 'A grade exibe automaticamente os últimos 9 vídeos postados com visualizações e curtidas.'}
            </p>
          </div>
        )}
      </div>
    </article>
  );
};

export const MetricsDashboard: React.FC<MetricsDashboardProps> = ({ onGoToPublish }) => {
  const [metrics, setMetrics] = useState<SocialMetricsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isReauthorizingMeta, setIsReauthorizingMeta] = useState(false);

  const fetchMetrics = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/social/metrics', { credentials: 'include' });
      const data = (await res.json()) as SocialMetricsResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao carregar métricas das redes sociais.');
      }
      const { merged, missingOnServer, hasMissing } = mergeDailyEvolutionWithLocalBackup(data);
      setMetrics(merged);
      if (hasMissing) {
        void fetch('/api/social/metrics/sync-history', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ snapshots: missingOnServer }),
        }).catch(() => {});
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro ao consultar métricas.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMetrics();
  }, [fetchMetrics]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      const allowedHost =
        origin === window.location.origin ||
        origin.endsWith('.run.app') ||
        origin.includes('localhost') ||
        origin.includes('127.0.0.1');
      if (!allowedHost) return;
      const data = event.data as
        | { type?: string; provider?: 'youtube' | 'meta'; message?: string }
        | undefined;
      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        setIsReauthorizingMeta(false);
        void fetchMetrics();
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        setIsReauthorizingMeta(false);
        if (data.message) setLoadError(data.message);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [fetchMetrics]);

  const handleReauthorizeMeta = useCallback(async () => {
    setIsReauthorizingMeta(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/auth/meta/url', { credentials: 'include' });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Não foi possível abrir a autorização da Meta.');
      }
      const popup = window.open(data.url, 'manto_oauth_meta_insights', 'width=620,height=740,noopener=no');
      if (!popup) {
        throw new Error('O navegador bloqueou o pop-up de autorização da Meta. Libere pop-ups e tente novamente.');
      }
    } catch (err) {
      setIsReauthorizingMeta(false);
      setLoadError(err instanceof Error ? err.message : 'Falha ao atualizar permissões da Meta.');
    }
  }, []);

  const fallbackProfile = (
    platform: PlatformId,
    name: string
  ): SocialProfileMetrics => ({
    platform,
    connected: false,
    name,
    videosCount: null,
    followersCount: null,
    viewsCount: null,
    videos: [],
  });

  const profiles = metrics?.profiles ?? {
    youtube: fallbackProfile('youtube', 'YouTube'),
    instagram: fallbackProfile('instagram', 'Instagram'),
    facebook: fallbackProfile('facebook', 'Facebook'),
  };

  return (
    <section id="metricas" className="flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 pb-4 border-b border-[#222630]">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F4F5F7]">
            Métricas dos Perfis
          </h1>
          <p className="text-xs text-[#8E95A3] mt-1">
            Evolução diária comparada ao dia anterior e grade 3×3 dos últimos vídeos no YouTube, Instagram e Facebook
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchMetrics()}
          disabled={isLoading}
          className="self-start sm:self-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] hover:bg-[#252A34] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          Atualizar Métricas
        </button>
      </div>

      {loadError && (
        <div className="mb-4 text-xs text-[#FCA5A5] bg-[#450A0A]/45 border border-[#991B1B]/60 rounded-xl px-4 py-3">
          {loadError}
        </div>
      )}

      {metrics?.dailyEvolution && (
        <DailyEvolutionPanel
          dailyEvolution={metrics.dailyEvolution}
          profiles={profiles}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
        <InstagramStyleProfileCard
          profile={profiles.youtube}
          evolution={metrics?.dailyEvolution?.youtube}
          isLoading={isLoading}
          onRefresh={() => void fetchMetrics()}
          onGoToPublish={onGoToPublish}
        />
        <InstagramStyleProfileCard
          profile={profiles.instagram}
          evolution={metrics?.dailyEvolution?.instagram}
          isLoading={isLoading}
          isReauthorizingMeta={isReauthorizingMeta}
          onRefresh={() => void fetchMetrics()}
          onGoToPublish={onGoToPublish}
          onReauthorizeMeta={() => void handleReauthorizeMeta()}
        />
        <InstagramStyleProfileCard
          profile={profiles.facebook}
          evolution={metrics?.dailyEvolution?.facebook}
          isLoading={isLoading}
          onRefresh={() => void fetchMetrics()}
          onGoToPublish={onGoToPublish}
        />
      </div>
    </section>
  );
};
