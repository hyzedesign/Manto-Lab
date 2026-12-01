import React, { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  Film,
  Grid3X3,
  Heart,
  Link2,
  Loader2,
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

interface SocialMetricsResponse {
  updatedAt: number;
  profiles: {
    youtube: SocialProfileMetrics;
    instagram: SocialProfileMetrics;
    facebook: SocialProfileMetrics;
  };
}

interface MetricsDashboardProps {
  onGoToPublish: () => void;
}

function formatCompactCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace('.0', '').replace('.', ',')} mi`;
  }
  if (value >= 10_000) {
    return `${(value / 1_000).toFixed(1).replace('.0', '').replace('.', ',')} mil`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace('.0', '').replace('.', ',')} mil`;
  }
  return value.toLocaleString('pt-BR');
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

const PLATFORM_META: Record<
  'youtube' | 'instagram' | 'facebook',
  {
    label: string;
    followersLabel: string;
    ringClass: string;
    initialBg: string;
    initialLetter: string;
  }
> = {
  youtube: {
    label: 'YouTube',
    followersLabel: 'Inscritos',
    ringClass: 'ring-[#DC2626]/70',
    initialBg: 'bg-[#DC2626]',
    initialLetter: 'YT',
  },
  instagram: {
    label: 'Instagram',
    followersLabel: 'Seguidores',
    ringClass: 'ring-[#E1306C]/70',
    initialBg: 'bg-[#E1306C]',
    initialLetter: 'IG',
  },
  facebook: {
    label: 'Facebook',
    followersLabel: 'Seguidores',
    ringClass: 'ring-[#2563EB]/70',
    initialBg: 'bg-[#2563EB]',
    initialLetter: 'FB',
  },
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
  isLoading: boolean;
  isReauthorizingMeta?: boolean;
  onRefresh: () => void;
  onGoToPublish: () => void;
  onReauthorizeMeta?: () => void;
}> = ({
  profile,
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

  return (
    <article className="bg-white border border-[#E4E4E0] rounded-2xl overflow-hidden flex flex-col">
      {/* Instagram Mobile Top Handle Bar */}
      <div className="px-4 py-3 border-b border-[#ECECE7] flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2">
          <span className="font-display text-sm font-bold text-[#111113] truncate">
            {profile.handle || profile.name}
          </span>
          <span className="text-xs text-[#6B6B72] shrink-0">· {meta.label}</span>
        </div>
        {profile.connected && profile.profileUrl ? (
          <a
            href={profile.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[#52525B] hover:text-[#111113] rounded-lg transition-colors shrink-0"
            aria-label={`Abrir perfil ${meta.label}`}
            title={`Abrir ${meta.label}`}
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        ) : (
          <span className="text-[11px] text-[#6B6B72] whitespace-nowrap shrink-0">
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
                className="w-full h-full rounded-full object-cover bg-[#F4F4F0]"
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
            <div className="flex flex-col items-center">
              <span className="font-display text-base font-bold text-[#111113] tabular-nums leading-tight">
                {formatCompactCount(profile.videosCount)}
              </span>
              <span className="text-[11px] text-[#52525B] leading-tight mt-0.5 truncate max-w-full">
                Vídeos
              </span>
            </div>

            <div className="flex flex-col items-center">
              <span className="font-display text-base font-bold text-[#111113] tabular-nums leading-tight">
                {formatCompactCount(profile.followersCount)}
              </span>
              <span className="text-[11px] text-[#52525B] leading-tight mt-0.5 truncate max-w-full">
                {meta.followersLabel}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <span className="font-display text-base font-bold text-[#111113] tabular-nums leading-tight">
                {formatCompactCount(profile.viewsCount)}
              </span>
              <span className="text-[11px] text-[#52525B] leading-tight mt-0.5 truncate max-w-full">
                Visualizações
              </span>
            </div>
          </div>
        </div>

        {/* Display Name & Bio */}
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#111113] truncate">{profile.name}</h3>
          <p className="text-xs text-[#6B6B72] line-clamp-2 mt-0.5">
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
              className="min-h-[40px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#111113] bg-[#F4F4F0] hover:bg-[#EAEAE4] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
            <button
              type="button"
              onClick={onGoToPublish}
              className="min-h-[40px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#111113] bg-[#F4F4F0] hover:bg-[#EAEAE4] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              Postar Novo
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onGoToPublish}
            className="w-full min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            Conectar {meta.label}
          </button>
        )}

        {profile.error && (
          <p className="text-[11px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-2.5 py-2">
            {profile.error}
          </p>
        )}

        {profile.insightsNotice && !profile.error && (
          <div className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-2.5 py-2 flex flex-col gap-2">
            <p className="leading-relaxed">{profile.insightsNotice}</p>
            {profile.platform === 'instagram' && onReauthorizeMeta ? (
              <button
                type="button"
                disabled={isReauthorizingMeta}
                onClick={onReauthorizeMeta}
                className="self-start inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#1877F2] hover:bg-[#1664CC] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {isReauthorizingMeta && <Loader2 className="w-3 h-3 animate-spin" />}
                Autorizar Visualizações Agora
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoToPublish}
                className="self-start font-semibold text-[#111113] underline underline-offset-2 hover:text-[#2563EB] cursor-pointer"
              >
                Gerenciar em Publicar
              </button>
            )}
          </div>
        )}
      </div>

      {/* Instagram Grid Tab Divider */}
      <div className="border-t border-[#ECECE7] grid grid-cols-1">
        <div className="py-2.5 flex items-center justify-center gap-1.5 text-[#111113] border-b-2 border-[#111113] mx-auto px-6">
          <Grid3X3 className="w-4 h-4" />
          <span className="text-[11px] font-semibold">Últimos vídeos</span>
        </div>
      </div>

      {/* 3x3 Posted Videos Thumbnail Grid */}
      <div className="flex-1 bg-[#F8F8F6]">
        {isLoading && profile.videos.length === 0 ? (
          <div className="grid grid-cols-3 gap-[2px] p-[2px]">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[3/4] bg-[#ECECE7] animate-pulse"
              />
            ))}
          </div>
        ) : profile.videos.length > 0 ? (
          <div className="grid grid-cols-3 gap-[2px] bg-[#E4E4E0]">
            {profile.videos.slice(0, 9).map((video) => (
              <VideoThumbnailTile key={video.id} video={video} />
            ))}
          </div>
        ) : (
          <div className="px-4 py-10 text-center flex flex-col items-center justify-center gap-2">
            <Film className="w-6 h-6 text-[#A1A1AA]" />
            <p className="text-xs font-medium text-[#52525B]">
              {profile.connected
                ? 'Nenhum vídeo publicado ainda nesta conta'
                : `Conecte o ${meta.label} para exibir a grade 3×3`}
            </p>
            <p className="text-[11px] text-[#71717A] max-w-[230px]">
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
      setMetrics(data);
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
    platform: 'youtube' | 'instagram' | 'facebook',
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 pb-4 border-b border-[#E4E4E0]">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111113]">
            Métricas dos Perfis
          </h1>
          <p className="text-xs text-[#6B6B72] mt-1">
            YouTube, Instagram e Facebook em formato de perfil com grade 3×3 dos últimos vídeos publicados
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchMetrics()}
          disabled={isLoading}
          className="self-start sm:self-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#111113] bg-white border border-[#E4E4E0] hover:bg-[#F4F4F0] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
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
        <div className="mb-4 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
        <InstagramStyleProfileCard
          profile={profiles.youtube}
          isLoading={isLoading}
          onRefresh={() => void fetchMetrics()}
          onGoToPublish={onGoToPublish}
        />
        <InstagramStyleProfileCard
          profile={profiles.instagram}
          isLoading={isLoading}
          isReauthorizingMeta={isReauthorizingMeta}
          onRefresh={() => void fetchMetrics()}
          onGoToPublish={onGoToPublish}
          onReauthorizeMeta={() => void handleReauthorizeMeta()}
        />
        <InstagramStyleProfileCard
          profile={profiles.facebook}
          isLoading={isLoading}
          onRefresh={() => void fetchMetrics()}
          onGoToPublish={onGoToPublish}
        />
      </div>
    </section>
  );
};
