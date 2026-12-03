import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  LogOut,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import { JerseyConcept } from '../types/jersey';
import {
  CoverTheme,
  downloadVideoCoverPng,
  renderCoverPreviewDataUrl,
  renderCoverToBlob,
} from '../engine/coverRenderer';
import {
  PublishedPlatformKey,
  PublishedPlatformRecord,
} from '../engine/publishHistoryStore';

export interface PublishCompletedPayload {
  jobId: string;
  title: string;
  caption: string;
  platforms: PublishedPlatformRecord[];
  narrationOverride?: string | null;
  videoAsset?: RecordedVideoAsset | null;
}

export interface RecordedVideoAsset {
  blob: Blob;
  ext: string;
  mimeType: string;
  clubId: string;
  clubName: string;
  createdAt: number;
  hasNarration?: boolean;
}

interface SocialStatusResponse {
  sessionExpiresAt: number;
  sessionDaysRemaining: number;
  persistentKeyConfigured: boolean;
  callbacks: {
    meta: string;
    youtube: string;
  };
  configured: {
    meta: boolean;
    youtube: boolean;
  };
  youtube: {
    connected: boolean;
    channelId?: string;
    channelTitle?: string;
    channelAvatar?: string;
  };
  facebook: {
    connected: boolean;
    pageId?: string;
    pageName?: string;
    pageAvatar?: string;
  };
  instagram: {
    connected: boolean;
    instagramId?: string;
    username?: string;
    avatar?: string;
  };
  metaPages: Array<{
    pageId: string;
    pageName: string;
    instagramUsername?: string;
    hasInstagram: boolean;
  }>;
  selectedPageId: string | null;
}

interface PublishResultItem {
  status?: 'pending' | 'running' | 'done' | 'error';
  ok: boolean;
  id?: string;
  url?: string;
  error?: string;
  coverApplied?: boolean;
  note?: string;
  stage?: string;
  deduped?: boolean;
}

async function safeParseJson<T>(res: Response): Promise<T | null> {
  const raw = await res.text();
  if (!raw || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

interface SocialPublishPanelProps {
  concept: JerseyConcept;
  recordedVideo: RecordedVideoAsset | null;
  onSelectLocalVideo: (asset: RecordedVideoAsset) => void;
  narrationReady: boolean;
  isGeneratingNarration: boolean;
  narrationError: string | null;
  onGenerateNarration: () => Promise<string | null>;
  isRenderingVideo: boolean;
  renderProgress: number;
  renderStageLabel: string;
  renderError: string | null;
  onRenderVideo: (opts?: {
    autoDownload?: boolean;
    narrationOverride?: string | null;
  }) => Promise<RecordedVideoAsset | null>;
  onCancelRender: () => void;
  coverTheme: CoverTheme;
  onCoverThemeChange: (theme: CoverTheme) => void;
  coverRevealClub: boolean;
  coverHeadline: string;
  externalDraft?: { id: string; title: string; caption: string } | null;
  onPublishCompleted?: (payload: PublishCompletedPayload) => void;
  onGoToHistory?: () => void;
  onSaveRenderedToQueue?: (draft?: { title?: string; caption?: string }) => Promise<boolean>;
  isSavingToQueue?: boolean;
  queueSaveStage?: string | null;
  savedQueueNotice?: string | null;
}

export const SocialPublishPanel: React.FC<SocialPublishPanelProps> = ({
  concept,
  recordedVideo,
  onSelectLocalVideo,
  narrationReady,
  isGeneratingNarration,
  narrationError,
  onGenerateNarration,
  isRenderingVideo,
  renderProgress,
  renderStageLabel,
  renderError,
  onRenderVideo,
  onCancelRender,
  coverTheme,
  onCoverThemeChange,
  coverRevealClub,
  coverHeadline,
  externalDraft,
  onPublishCompleted,
  onGoToHistory,
  onSaveRenderedToQueue,
  isSavingToQueue = false,
  queueSaveStage = null,
  savedQueueNotice = null,
}) => {
  const [status, setStatus] = useState<SocialStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [connectingProvider, setConnectingProvider] = useState<'youtube' | 'meta' | null>(null);

  const [selectedYouTube, setSelectedYouTube] = useState(true);
  const [selectedFacebook, setSelectedFacebook] = useState(true);
  const [selectedInstagram, setSelectedInstagram] = useState(true);
  const [publishStory, setPublishStory] = useState(true);
  const [ytPrivacy, setYtPrivacy] = useState<'public' | 'unlisted' | 'private'>('public');

  const [postTitle, setPostTitle] = useState('');
  const [postCaption, setPostCaption] = useState('');

  const [isPreparingAll, setIsPreparingAll] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishStage, setPublishStage] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishResults, setPublishResults] = useState<Record<string, PublishResultItem> | null>(
    null
  );

  const [showDeployConfig, setShowDeployConfig] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [savedToHistoryNotice, setSavedToHistoryNotice] = useState(false);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const publishingLockRef = useRef(false);
  const pollAbortRef = useRef<AbortController | null>(null);
  const savedJobIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      pollAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    setPostTitle(`${concept.clubName} — ${concept.conceptTitle} #Shorts`.slice(0, 100));
    setPostCaption(`${concept.socialCaption}\n\n${concept.hashtags.join(' ')}`);
    setPublishResults(null);
    setPublishError(null);
    setSavedToHistoryNotice(false);
  }, [concept.id, concept.clubName, concept.conceptTitle, concept.socialCaption, concept.hashtags]);

  useEffect(() => {
    if (!externalDraft) return;
    setPostTitle(externalDraft.title);
    setPostCaption(externalDraft.caption);
    setPublishResults(null);
    setPublishError(null);
    setSavedToHistoryNotice(false);
  }, [externalDraft]);

  // Live thumbnail of the Mistério Total cover that will be sent as Video Cover & Story
  const storyCoverPreview = useMemo(
    () =>
      renderCoverPreviewDataUrl(
        concept,
        {
          theme: coverTheme,
          revealClub: false, // Mistério Total!
          customHeadline: coverHeadline,
        },
        180
      ),
    [concept, coverTheme, coverHeadline]
  );

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/social/status', {
        credentials: 'include',
      });
      if (!res.ok) return;
      const data = await safeParseJson<SocialStatusResponse>(res);
      if (data) {
        setStatus(data);
      }
    } catch {
      // Ignore transient status error
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      const sameOrigin = origin === window.location.origin;
      const allowedHost =
        sameOrigin ||
        origin.endsWith('.run.app') ||
        origin.includes('localhost') ||
        origin.includes('127.0.0.1');
      if (!allowedHost) return;

      const data = event.data as
        | { type?: string; provider?: 'youtube' | 'meta'; message?: string }
        | undefined;
      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        setConnectingProvider(null);
        setAuthError(null);
        setAuthNotice(
          data.message || 'Conta conectada com sucesso! Sessão mantida por 90 dias.'
        );
        void fetchStatus();
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        setConnectingProvider(null);
        setAuthError(data.message || 'Não foi possível concluir a autenticação.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [fetchStatus]);

  const handleConnect = async (provider: 'youtube' | 'meta') => {
    setAuthError(null);
    setAuthNotice(null);
    setConnectingProvider(provider);
    try {
      const res = await fetch(`/api/auth/${provider}/url`, {
        credentials: 'include',
      });
      const data = await safeParseJson<{ url?: string; error?: string }>(res);
      if (!res.ok || !data?.url) {
        throw new Error(
          data?.error || `Não foi possível iniciar a conexão OAuth (HTTP ${res.status}).`
        );
      }
      const popup = window.open(
        data.url,
        `manto_oauth_${provider}`,
        'width=620,height=740,noopener=no'
      );
      if (!popup) {
        throw new Error(
          'O navegador bloqueou a janela de login. Permita pop-ups para este site e tente novamente.'
        );
      }
    } catch (err) {
      setConnectingProvider(null);
      setAuthError(err instanceof Error ? err.message : 'Falha ao iniciar conexão OAuth.');
    }
  };

  const handleDisconnect = async (provider: 'youtube' | 'meta') => {
    setAuthError(null);
    setAuthNotice(null);
    try {
      await fetch('/api/social/disconnect', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MantoLab',
        },
        body: JSON.stringify({ provider }),
      });
      await fetchStatus();
    } catch {
      setAuthError('Não foi possível desconectar agora.');
    }
  };

  const handleSelectPage = async (pageId: string) => {
    try {
      await fetch('/api/social/select-page', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MantoLab',
        },
        body: JSON.stringify({ pageId }),
      });
      await fetchStatus();
    } catch {
      setAuthError('Não foi possível trocar a Página selecionada.');
    }
  };

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleLocalFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.toLowerCase().endsWith('.webm') ? 'webm' : 'mp4';
    onSelectLocalVideo({
      blob: file,
      ext,
      mimeType: file.type || (ext === 'webm' ? 'video/webm' : 'video/mp4'),
      clubId: concept.clubId,
      clubName: concept.clubName,
      createdAt: Date.now(),
    });
    e.target.value = '';
  };

  const handleDownloadCurrentVideo = () => {
    if (!recordedVideo) return;
    const url = URL.createObjectURL(recordedVideo.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manto-lab-${recordedVideo.clubId}-1080x1920.${recordedVideo.ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  // One-click pipeline: Generate AI narration (if needed) + Render deterministic 1080x1920 MP4 directly into panel
  const handlePrepareVoiceAndVideo = async () => {
    if (isPreparingAll || isRenderingVideo || isGeneratingNarration || isPublishing) return;
    setPublishError(null);
    setIsPreparingAll(true);
    try {
      let freshAudio: string | null | undefined = undefined;
      if (!narrationReady) {
        freshAudio = await onGenerateNarration();
      }
      await onRenderVideo({
        autoDownload: false,
        narrationOverride: freshAudio,
      });
    } finally {
      setIsPreparingAll(false);
    }
  };

  const targetPlatforms: Array<'youtube' | 'facebook' | 'instagram'> = [];
  if (status?.youtube.connected && selectedYouTube) targetPlatforms.push('youtube');
  if (status?.facebook.connected && selectedFacebook) targetPlatforms.push('facebook');
  if (status?.instagram.connected && selectedInstagram) targetPlatforms.push('instagram');

  const videoMatchesConcept = Boolean(
    recordedVideo && recordedVideo.clubId === concept.clubId
  );

  const handlePublish = async (
    overridePlatforms?: Array<'youtube' | 'facebook' | 'instagram'>
  ) => {
    if (publishingLockRef.current || isPublishing) return;

    const platformsToSend = overridePlatforms && overridePlatforms.length > 0
      ? overridePlatforms
      : targetPlatforms;

    setPublishError(null);
    if (!overridePlatforms) {
      setPublishResults(null);
    }

    if (platformsToSend.length === 0) {
      setPublishError('Conecte e marque pelo menos uma rede social para publicar.');
      return;
    }

    publishingLockRef.current = true;
    setIsPublishing(true);

    pollAbortRef.current?.abort();
    const pollController = new AbortController();
    pollAbortRef.current = pollController;

    try {
      let videoAsset = videoMatchesConcept ? recordedVideo : null;
      let freshAudio: string | null | undefined = undefined;

      // Guarantee narration is generated before publishing if not ready yet
      if (!narrationReady) {
        setPublishStage('Gerando narração sincronizada...');
        freshAudio = await onGenerateNarration();
        if (!freshAudio) {
          throw new Error(
            'Não foi possível gerar a narração antes de publicar. Tente clicar em "Gerar Voz" e tente novamente.'
          );
        }
      }

      // Render (or re-render) MP4 with narration guaranteed embedded before uploading
      if (!videoAsset || videoAsset.hasNarration === false || freshAudio) {
        setPublishStage('Renderizando vídeo MP4 com narração...');
        videoAsset = await onRenderVideo({
          autoDownload: false,
          narrationOverride: freshAudio,
        });
        if (!videoAsset) {
          throw new Error('Renderização do vídeo cancelada ou indisponível.');
        }
      }

      // Generate exact 1080x1920 JPEG video cover + Mistério Total Story cover automatically
      setPublishStage('Gerando capa sem spoiler e Story (Mistério Total)...');
      const videoCoverBlob = await renderCoverToBlob(
        concept,
        {
          theme: coverTheme,
          revealClub: coverRevealClub,
          customHeadline: coverHeadline,
        },
        'image/jpeg',
        0.92
      );

      // Story ALWAYS uses the Mistério Total cover (revealClub: false) as requested
      const storyCoverBlob = !coverRevealClub
        ? videoCoverBlob
        : await renderCoverToBlob(
            concept,
            {
              theme: coverTheme,
              revealClub: false,
              customHeadline: coverHeadline,
            },
            'image/jpeg',
            0.92
          );

      // Native 9:16 (1080x1920) vertical JPEG cover for YouTube Shorts (guaranteed < 1.8 MB)
      let ytCoverBlob: Blob | null = null;
      if (platformsToSend.includes('youtube')) {
        ytCoverBlob =
          videoCoverBlob.size <= 1_800_000
            ? videoCoverBlob
            : await renderCoverToBlob(
                concept,
                {
                  theme: coverTheme,
                  revealClub: coverRevealClub,
                  customHeadline: coverHeadline,
                },
                'image/jpeg',
                0.78
              );
      }

      setPublishStage('Enviando arquivo MP4 ao servidor...');
      const form = new FormData();
      form.append(
        'video',
        videoAsset.blob,
        `manto-lab-${concept.clubId}-1080x1920.${videoAsset.ext}`
      );
      form.append('cover', videoCoverBlob, `capa-${concept.clubId}.jpg`);
      form.append('storyCover', storyCoverBlob, `story-misterio-total-${concept.clubId}.jpg`);
      if (ytCoverBlob) {
        form.append('ytCover', ytCoverBlob, `capa-youtube-shorts-${concept.clubId}.jpg`);
      }
      form.append('platforms', JSON.stringify(platformsToSend));
      form.append('publishStory', publishStory ? 'true' : 'false');
      form.append('title', postTitle);
      form.append('caption', postCaption);
      form.append('privacy', ytPrivacy);
      // Deliberate clicks on the main Publish button always send a fresh upload;
      // "Reenviar apenas o que falhou" keeps burst dedupe so already-published networks aren't duplicated.
      if (!overridePlatforms) {
        form.append('forceRepublish', 'true');
      }

      const res = await fetch('/api/social/publish', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'MantoLab',
        },
        body: form,
      });

      const data = await safeParseJson<{
        ok?: boolean;
        jobId?: string;
        status?: 'running' | 'completed';
        results?: Record<string, PublishResultItem>;
        error?: string;
      }>(res);

      if (!data) {
        if (res.status === 413) {
          throw new Error(
            'O arquivo de vídeo excedeu o limite de upload do servidor. Tente regravar ou encurtar a narração.'
          );
        }
        throw new Error(
          `O servidor retornou uma resposta inválida ao iniciar a publicação (HTTP ${res.status}). Tente novamente em instantes.`
        );
      }

      if (!res.ok && !data.results) {
        throw new Error(data.error || `Falha ao iniciar publicação (HTTP ${res.status}).`);
      }

      const emitCompletedHistory = (
        completedJobId: string,
        finalResults: Record<string, PublishResultItem>
      ) => {
        if (!onPublishCompleted || savedJobIdsRef.current.has(completedJobId)) return;
        const validKeys = new Set<PublishedPlatformKey>([
          'youtube',
          'facebook',
          'instagram',
          'instagramStory',
          'facebookStory',
        ]);
        const platformsList: PublishedPlatformRecord[] = Object.entries(finalResults)
          .filter(([k]) => validKeys.has(k as PublishedPlatformKey))
          .map(([k, r]) => ({
            platform: k as PublishedPlatformKey,
            ok: Boolean(r.ok),
            id: r.id,
            url: r.url,
            coverApplied: r.coverApplied,
            note: r.note,
            error: r.error,
          }));
        if (platformsList.some((p) => p.ok)) {
          savedJobIdsRef.current.add(completedJobId);
          setSavedToHistoryNotice(true);
          onPublishCompleted({
            jobId: completedJobId,
            title: postTitle,
            caption: postCaption,
            platforms: platformsList,
            narrationOverride: freshAudio,
            videoAsset,
          });
        }
      };

      if (data.results) {
        setPublishResults((prev) =>
          overridePlatforms && prev ? { ...prev, ...data.results } : data.results!
        );
        if (data.status === 'completed' && data.jobId) {
          emitCompletedHistory(data.jobId, data.results);
        }
      }

      // Poll lightweight status endpoint every 2.5s so Hostinger/Cloudflare proxies NEVER time out (504)!
      if (data.jobId && data.status !== 'completed') {
        setPublishStage('Publicando nas redes (acompanhe abaixo)...');
        let consecutiveErrors = 0;

        for (let tick = 0; tick < 90; tick++) {
          if (pollController.signal.aborted) break;
          await new Promise((r) => setTimeout(r, 2500));
          if (pollController.signal.aborted) break;

          try {
            const pollRes = await fetch(
              `/api/social/publish-status/${encodeURIComponent(data.jobId)}`,
              {
                credentials: 'include',
                cache: 'no-store',
                signal: pollController.signal,
              }
            );
            const pollData = await safeParseJson<{
              ok?: boolean;
              status?: 'running' | 'completed';
              results?: Record<string, PublishResultItem>;
              error?: string;
            }>(pollRes);

            if (!pollRes.ok || !pollData) {
              consecutiveErrors += 1;
              if (consecutiveErrors >= 6) {
                throw new Error(
                  pollData?.error ||
                    'Perda temporária ao acompanhar a publicação. Confira o status nos seus perfis antes de tentar novamente.'
                );
              }
              continue;
            }

            consecutiveErrors = 0;
            if (pollData.results) {
              setPublishResults((prev) =>
                overridePlatforms && prev ? { ...prev, ...pollData.results } : pollData.results!
              );
            }
            if (pollData.status === 'completed') {
              if (pollData.results) {
                emitCompletedHistory(data.jobId, pollData.results);
              }
              break;
            }
          } catch (pollErr) {
            if (pollController.signal.aborted) break;
            consecutiveErrors += 1;
            if (consecutiveErrors >= 6) {
              throw pollErr;
            }
          }
        }
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setPublishError(err instanceof Error ? err.message : 'Erro ao enviar vídeo às redes.');
      }
    } finally {
      publishingLockRef.current = false;
      setIsPublishing(false);
      setPublishStage(null);
    }
  };

  const anyConnected = Boolean(
    status?.youtube.connected || status?.facebook.connected || status?.instagram.connected
  );

  const metaStoryEnabled = Boolean(
    publishStory &&
      ((status?.instagram.connected && selectedInstagram) ||
        (status?.facebook.connected && selectedFacebook))
  );

  return (
    <section
      id="publicar"
      className="bg-[#14161B] border border-[#262A33] rounded-2xl p-4 sm:p-6 flex flex-col gap-4 sm:gap-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Publicação Direta — YouTube, Facebook & Instagram
          </h2>
          <p className="text-xs text-[#8E95A3] mt-0.5">
            Login persistente criptografado por 90 dias com recuperação automática entre atualizações
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowDeployConfig((v) => !v)}
          className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] rounded-xl sm:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Link2 className="w-3.5 h-3.5" />
          Chaves & Callbacks (Hostinger)
          {showDeployConfig ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Collapsible Callback URIs & Hostinger Persistent Session Info */}
      {showDeployConfig && status && (
        <div className="bg-[#101217] border border-[#262A33] rounded-xl p-4 flex flex-col gap-3 text-xs">
          <div className="flex items-start gap-2 text-[#F4F5F7]">
            <ShieldCheck className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Sessão blindada de 90 dias em atualizações do GitHub / Hostinger
              </p>
              <p className="text-[#A1A7B4] mt-0.5 leading-relaxed">
                As credenciais ficam salvas em cofre criptografado fora da pasta do build e também em cookie seguro HttpOnly de 90 dias, mantendo o login ativo mesmo após deploys. Configure{' '}
                <code className="font-mono text-[11px] text-[#F4F5F7]">APP_URL</code> em HTTPS para a Meta ler a capa e publicar Stories.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="bg-[#14161B] border border-[#262A33] rounded-lg p-3 flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[#F4F5F7]">
                Callback OAuth — YouTube (Google Cloud)
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-[11px] font-mono text-[#A1A7B4] truncate">
                  {status.callbacks.youtube}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyText('yt', status.callbacks.youtube)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#60A5FA] hover:bg-[#2563EB]/15 rounded cursor-pointer shrink-0"
                >
                  {copiedField === 'yt' ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedField === 'yt' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>

            <div className="bg-[#14161B] border border-[#262A33] rounded-lg p-3 flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[#F4F5F7]">
                Callback OAuth — Facebook & Instagram (Meta)
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-[11px] font-mono text-[#A1A7B4] truncate">
                  {status.callbacks.meta}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyText('meta', status.callbacks.meta)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#60A5FA] hover:bg-[#2563EB]/15 rounded cursor-pointer shrink-0"
                >
                  {copiedField === 'meta' ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedField === 'meta' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Account Connection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* YouTube Card */}
        <div className="border border-[#262A33] rounded-xl p-4 flex flex-col justify-between gap-3 bg-[#101217]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {status?.youtube.channelAvatar ? (
                <img
                  src={status.youtube.channelAvatar}
                  alt={status.youtube.channelTitle}
                  className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-[#DC2626] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                  YT
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F4F5F7] truncate">
                  {status?.youtube.connected
                    ? status.youtube.channelTitle
                    : 'YouTube Shorts'}
                </p>
                <p className="text-xs text-[#8E95A3]">
                  {loadingStatus
                    ? 'Verificando conexão...'
                    : status?.youtube.connected
                      ? `Conectado · sessão ativa (${status.sessionDaysRemaining}d)`
                      : status?.configured.youtube
                        ? 'Pronto para conectar'
                        : 'Aguardando YOUTUBE_CLIENT_ID / SECRET'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1F232B]">
            {status?.youtube.connected ? (
              <>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#F4F5F7] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedYouTube}
                    onChange={(e) => setSelectedYouTube(e.target.checked)}
                    className="accent-[#3B82F6] rounded cursor-pointer"
                  />
                  Publicar no YouTube
                </label>
                <button
                  type="button"
                  onClick={() => void handleDisconnect('youtube')}
                  className="inline-flex items-center gap-1 text-xs text-[#8E95A3] hover:text-[#FCA5A5] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={connectingProvider !== null}
                onClick={() => void handleConnect('youtube')}
                className="w-full min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0B0C0F] bg-[#F4F5F7] hover:bg-white active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer disabled:opacity-50"
              >
                {connectingProvider === 'youtube' && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Conectar YouTube (90 dias)
              </button>
            )}
          </div>
        </div>

        {/* Meta (Facebook Page + Instagram Reels) Card */}
        <div className="border border-[#262A33] rounded-xl p-4 flex flex-col justify-between gap-3 bg-[#101217]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {status?.facebook.pageAvatar ? (
                <img
                  src={status.facebook.pageAvatar}
                  alt={status.facebook.pageName}
                  className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-[#1877F2] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                  FB/IG
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F4F5F7] truncate">
                  {status?.facebook.connected
                    ? status.facebook.pageName
                    : 'Facebook & Instagram Reels'}
                </p>
                <p className="text-xs text-[#8E95A3] truncate">
                  {loadingStatus
                    ? 'Verificando conexão...'
                    : status?.facebook.connected
                      ? status.instagram.connected
                        ? `IG @${status.instagram.username} · sessão (${status.sessionDaysRemaining}d)`
                        : 'Página conectada (vincule IG Profissional à Página)'
                      : status?.configured.meta
                        ? 'Pronto para conectar via Meta'
                        : 'Aguardando META_APP_ID / SECRET'}
                </p>
              </div>
            </div>
          </div>

          {status?.metaPages && status.metaPages.length > 1 && (
            <select
              value={status.selectedPageId || ''}
              onChange={(e) => void handleSelectPage(e.target.value)}
              aria-label="Selecionar Página do Facebook"
              className="text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-lg px-2.5 py-1.5"
            >
              {status.metaPages.map((p) => (
                <option key={p.pageId} value={p.pageId} className="bg-[#14161B] text-[#F4F5F7]">
                  {p.pageName}
                  {p.instagramUsername ? ` (@${p.instagramUsername})` : ''}
                </option>
              ))}
            </select>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1F232B]">
            {status?.facebook.connected ? (
              <>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F4F5F7] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedFacebook}
                      onChange={(e) => setSelectedFacebook(e.target.checked)}
                      className="accent-[#3B82F6] rounded cursor-pointer"
                    />
                    Facebook
                  </label>
                  <label
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                      status.instagram.connected
                        ? 'text-[#F4F5F7] cursor-pointer'
                        : 'text-[#6B7280] cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!status.instagram.connected}
                      checked={Boolean(status.instagram.connected && selectedInstagram)}
                      onChange={(e) => setSelectedInstagram(e.target.checked)}
                      className="accent-[#3B82F6] rounded cursor-pointer disabled:opacity-40"
                    />
                    Instagram
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDisconnect('meta')}
                  className="inline-flex items-center gap-1 text-xs text-[#8E95A3] hover:text-[#FCA5A5] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={connectingProvider !== null}
                onClick={() => void handleConnect('meta')}
                className="w-full min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#1877F2] hover:bg-[#2563EB] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer disabled:opacity-50"
              >
                {connectingProvider === 'meta' && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Conectar Facebook & Instagram (90 dias)
              </button>
            )}
          </div>
        </div>
      </div>

      {authNotice && (
        <div className="text-xs text-[#4ADE80] bg-[#052E16]/45 border border-[#166534]/60 rounded-lg px-3.5 py-2.5">
          {authNotice}
        </div>
      )}
      {authError && (
        <div className="text-xs text-[#FCA5A5] bg-[#450A0A]/45 border border-[#991B1B]/60 rounded-lg px-3.5 py-2.5">
          {authError}
        </div>
      )}

      {/* Direct Production Pipeline: Narration -> Render MP4 -> Cover & Auto Story -> Publish */}
      <div className="pt-4 border-t border-[#1F232B] flex flex-col gap-4">
        {/* Step 1 & 2: Direct Narration + Deterministic MP4 Render Bar */}
        <div className="bg-[#101217] border border-[#262A33] rounded-xl p-3.5 sm:p-4 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F4F5F7]">
                Preparar para Postagem Direta — {concept.clubName}
              </p>
              <p className="text-[11px] text-[#8E95A3] mt-0.5">
                Gere a voz, renderize o MP4 1080×1920 (30fps estável) e poste direto sem precisar baixar ou anexar arquivo.
              </p>
            </div>

            {!videoMatchesConcept && !isRenderingVideo && (
              <button
                type="button"
                disabled={isPreparingAll || isGeneratingNarration || isPublishing}
                onClick={() => void handlePrepareVoiceAndVideo()}
                className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isPreparingAll ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {narrationReady ? 'Renderizar MP4 Agora' : 'Gerar Voz + Renderizar MP4'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Step 1: Voice */}
            <div className="bg-[#14161B] border border-[#262A33] rounded-xl p-3 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                {narrationReady ? (
                  <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
                ) : (
                  <Mic className="w-4 h-4 text-[#A1A7B4] shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F4F5F7] truncate">
                    1. Narração IA
                  </p>
                  <p className="text-[11px] text-[#8E95A3] truncate">
                    {isGeneratingNarration
                      ? 'Gerando áudio...'
                      : narrationReady
                        ? 'Áudio pronto (1.0x sincronizado)'
                        : 'Opcional · gere antes de renderizar'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isGeneratingNarration || isRenderingVideo || isPublishing}
                onClick={() => void onGenerateNarration()}
                className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 text-xs font-semibold text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isGeneratingNarration ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : narrationReady ? (
                  'Regerar'
                ) : (
                  'Gerar Voz'
                )}
              </button>
            </div>

            {/* Step 2: MP4 Video */}
            <div className="bg-[#14161B] border border-[#262A33] rounded-xl p-3 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                {videoMatchesConcept ? (
                  <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
                ) : (
                  <Film className="w-4 h-4 text-[#60A5FA] shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F4F5F7] truncate">
                    2. Vídeo MP4 1080×1920
                  </p>
                  <p className="text-[11px] text-[#8E95A3] truncate">
                    {isRenderingVideo
                      ? `${renderStageLabel || 'Renderizando...'} (${renderProgress}%)`
                      : videoMatchesConcept && recordedVideo
                        ? `Pronto · .${recordedVideo.ext} · ${(recordedVideo.blob.size / (1024 * 1024)).toFixed(1)} MB${recordedVideo.hasNarration ? ' · Com narração' : recordedVideo.hasNarration === false ? ' · Sem narração' : ''}`
                        : 'Aguardando renderização'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isRenderingVideo ? (
                  <button
                    type="button"
                    onClick={onCancelRender}
                    className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#FCA5A5] bg-[#450A0A]/55 hover:bg-[#450A0A]/80 border border-[#991B1B]/60 rounded-lg cursor-pointer"
                  >
                    <Square className="w-3 h-3" />
                    Parar
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isPublishing || isGeneratingNarration}
                    onClick={() => void onRenderVideo({ autoDownload: false })}
                    className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 text-xs font-semibold text-[#0B0C0F] bg-[#F4F5F7] hover:bg-white rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {videoMatchesConcept ? 'Regravar' : 'Renderizar'}
                  </button>
                )}

                {videoMatchesConcept && recordedVideo && !isRenderingVideo && (
                  <button
                    type="button"
                    onClick={handleDownloadCurrentVideo}
                    title="Baixar arquivo MP4"
                    className="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 p-1.5 text-[#A1A7B4] hover:text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] rounded-lg inline-flex items-center justify-center cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                )}

                <input
                  ref={videoFileInputRef}
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={handleLocalFilePick}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isPublishing || isRenderingVideo}
                  onClick={() => videoFileInputRef.current?.click()}
                  title="Opcional: anexar um arquivo MP4 externo"
                  className="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 p-1.5 text-[#A1A7B4] hover:text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] rounded-lg inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {isRenderingVideo && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] text-[#A1A7B4] tabular-nums">
                <span>{renderStageLabel || 'Renderizando vídeo MP4 30fps...'}</span>
                <span className="font-mono font-semibold text-[#F4F5F7]">{renderProgress}%</span>
              </div>
              <div className="w-full h-2 bg-[#262A33] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#3B82F6] transition-[width] duration-150"
                  style={{ width: `${renderProgress}%` }}
                />
              </div>
            </div>
          )}

          {(narrationError || renderError) && (
            <p className="text-xs text-[#FCA5A5]">{renderError || narrationError}</p>
          )}
        </div>

        {/* Step 3: Video Cover + Automatic Mistério Total Story */}
        <div className="bg-[#101217] border border-[#262A33] rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row items-start gap-3.5">
          {storyCoverPreview && (
            <div className="w-[74px] sm:w-[82px] aspect-[9/16] rounded-lg overflow-hidden border border-[#2D323E] bg-[#090A0D] shrink-0">
              <img
                src={storyCoverPreview}
                alt="Capa Mistério Total"
                className="w-full h-full object-cover block"
              />
            </div>
          )}

          <div className="flex-1 min-w-0 flex flex-col gap-2.5 w-full">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F4F5F7]">
                  3. Capa do Vídeo &amp; Story Automático (Mistério Total)
                </p>
                <p className="text-[11px] text-[#8E95A3] mt-0.5 leading-relaxed">
                  Enviada automaticamente como capa oficial no YouTube, Facebook e Instagram Reels (e embutida no 1º quadro do MP4).
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadVideoCoverPng(concept, {
                    theme: coverTheme,
                    revealClub: false,
                    customHeadline: coverHeadline,
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] hover:bg-[#252A34] rounded-lg cursor-pointer shrink-0"
              >
                <ImageIcon className="w-3 h-3" />
                Baixar Capa
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['studio-offwhite', 'Off-White'],
                  ['dark-hype', 'Dark Estúdio'],
                  ['blueprint-pro', 'Molde 2D'],
                ] as Array<[CoverTheme, string]>
              ).map(([themeId, label]) => (
                <button
                  key={themeId}
                  type="button"
                  onClick={() => onCoverThemeChange(themeId)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                    coverTheme === themeId
                      ? 'bg-[#F4F5F7] text-[#0B0C0F] border-[#F4F5F7]'
                      : 'bg-[#1C1F26] text-[#A1A7B4] border-[#2C313C] hover:text-[#F4F5F7]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-start gap-2 text-xs font-medium text-[#E5E7EB] cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={publishStory}
                onChange={(e) => setPublishStory(e.target.checked)}
                className="accent-[#3B82F6] rounded mt-0.5 cursor-pointer"
              />
              <span>
                Publicar Story automático ao postar usando a capa <strong className="text-white">Mistério Total</strong> (Instagram &amp; Facebook)
              </span>
            </label>
          </div>
        </div>

        {/* Title, YouTube Privacy & Caption */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="sm:col-span-2 flex flex-col gap-1.5 sm:gap-1">
            <span className="text-xs text-[#A1A7B4]">Título do Vídeo (YouTube / Facebook)</span>
            <input
              type="text"
              maxLength={100}
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
            />
          </label>

          <label className="flex flex-col gap-1.5 sm:gap-1">
            <span className="text-xs text-[#A1A7B4]">Visibilidade YouTube</span>
            <select
              value={ytPrivacy}
              onChange={(e) =>
                setYtPrivacy(e.target.value as 'public' | 'unlisted' | 'private')
              }
              className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#F4F5F7] bg-[#1C1F26] border border-[#2C313C] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
            >
              <option value="public" className="bg-[#14161B] text-[#F4F5F7]">Público</option>
              <option value="unlisted" className="bg-[#14161B] text-[#F4F5F7]">Não listado</option>
              <option value="private" className="bg-[#14161B] text-[#F4F5F7]">Privado</option>
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1.5 sm:gap-1">
          <span className="text-xs text-[#A1A7B4]">Legenda &amp; Hashtags da Publicação</span>
          <textarea
            rows={4}
            maxLength={2200}
            value={postCaption}
            onChange={(e) => setPostCaption(e.target.value)}
            className="w-full text-[15px] sm:text-xs text-[#F4F5F7] leading-relaxed bg-[#1C1F26] border border-[#2C313C] rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/35"
          />
        </label>

        {/* Publish & Save-for-Later Actions */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
          <p className="text-[11px] text-[#8E95A3] flex-1 min-w-[200px]">
            {anyConnected
              ? targetPlatforms.length > 0
                ? `Destino: ${targetPlatforms
                    .map((p) =>
                      p === 'youtube'
                        ? 'YouTube Shorts'
                        : p === 'facebook'
                          ? 'Facebook'
                          : 'Instagram Reels'
                    )
                    .join(' + ')}${metaStoryEnabled ? ' + Story (Mistério Total)' : ''}`
                : 'Marque ao menos uma rede conectada acima.'
              : 'Conecte YouTube ou Facebook/Instagram acima para liberar o envio direto — ou salve o vídeo renderizado na fila para postar depois.'}
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            {onSaveRenderedToQueue && (
              <button
                type="button"
                disabled={isPublishing || isRenderingVideo || isPreparingAll || isSavingToQueue}
                onClick={() =>
                  void onSaveRenderedToQueue({ title: postTitle, caption: postCaption })
                }
                className="w-full sm:w-auto min-h-[46px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm sm:text-xs font-semibold text-[#F4F5F7] bg-[#1C1F26] hover:bg-[#252A34] border border-[#2C313C] active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {isSavingToQueue ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#60A5FA]" />
                ) : (
                  <BookmarkPlus className="w-3.5 h-3.5 text-[#60A5FA]" />
                )}
                {isSavingToQueue
                  ? queueSaveStage || 'Salvando na fila...'
                  : 'Salvar p/ Postar Depois'}
              </button>
            )}

            <button
              type="button"
              disabled={
                isPublishing ||
                isRenderingVideo ||
                isPreparingAll ||
                isSavingToQueue ||
                targetPlatforms.length === 0
              }
              onClick={() => void handlePublish()}
              className="w-full sm:w-auto min-h-[48px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm sm:text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#3B82F6] active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {isPublishing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              {isPublishing
                ? publishStage || 'Publicando nas redes...'
                : videoMatchesConcept
                  ? 'Publicar Agora no Painel'
                  : 'Renderizar MP4 e Publicar'}
            </button>
          </div>
        </div>

        {savedQueueNotice && !isPublishing && !isSavingToQueue && (
          <div className="text-xs text-[#93C5FD] bg-[#172554]/45 border border-[#1E40AF]/60 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">{savedQueueNotice}</span>
            {onGoToHistory && (
              <button
                type="button"
                onClick={onGoToHistory}
                className="font-semibold text-[#F4F5F7] underline underline-offset-2 hover:text-[#60A5FA] cursor-pointer"
              >
                Abrir Fila de Vídeos
              </button>
            )}
          </div>
        )}

        {publishError && (
          <div className="text-xs text-[#FCA5A5] bg-[#450A0A]/45 border border-[#991B1B]/60 rounded-lg px-3.5 py-2.5 break-words [overflow-wrap:anywhere]">
            {publishError}
          </div>
        )}

        {publishResults && (
          <div className="flex flex-col gap-2 bg-[#101217] border border-[#262A33] rounded-xl p-3.5 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F4F5F7]">
                Resultado da publicação
              </span>
              {!isPublishing &&
                (() => {
                  const failedRetryable = Array.from(
                    new Set(
                      Object.entries(publishResults)
                        .filter(([, r]) => !r.ok && r.status !== 'running')
                        .map(([k]) =>
                          k === 'instagramStory'
                            ? 'instagram'
                            : k === 'facebookStory'
                              ? 'facebook'
                              : k
                        )
                        .filter(
                          (p): p is 'youtube' | 'facebook' | 'instagram' =>
                            p === 'youtube' || p === 'facebook' || p === 'instagram'
                        )
                    )
                  );
                  if (failedRetryable.length === 0) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => void handlePublish(failedRetryable)}
                      className="text-[11px] font-semibold text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      Reenviar apenas o que falhou
                    </button>
                  );
                })()}
            </div>
            {Object.entries(publishResults).map(([platform, r]) => {
              const label =
                platform === 'youtube'
                  ? 'YouTube Shorts'
                  : platform === 'facebook'
                    ? 'Facebook Vídeo'
                    : platform === 'instagram'
                      ? 'Instagram Reels'
                      : platform === 'instagramStory'
                        ? 'Story Instagram (Mistério Total)'
                        : platform === 'facebookStory'
                          ? 'Story Facebook (Mistério Total)'
                          : platform;
              const isTaskRunning = r.status === 'running' || r.status === 'pending';
              return (
                <div
                  key={platform}
                  className="flex flex-col gap-1 text-xs py-1.5 border-t border-[#1F232B] first:border-t-0 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <span className="font-medium text-[#F4F5F7]">{label}</span>
                    {isTaskRunning ? (
                      <span className="inline-flex items-center gap-1.5 text-[#60A5FA] font-medium shrink-0">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        {r.stage || 'Publicando...'}
                      </span>
                    ) : r.ok ? (
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1 font-medium hover:underline shrink-0 ${
                          r.deduped ? 'text-[#FCD34D]' : 'text-[#4ADE80]'
                        }`}
                      >
                        {r.deduped
                          ? 'Mantido de envio recente'
                          : r.coverApplied &&
                              (platform === 'youtube' ||
                                platform === 'facebook' ||
                                platform === 'instagram')
                            ? 'Publicado com capa'
                            : 'Publicado com sucesso'}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : null}
                  </div>
                  {!isTaskRunning && !r.ok && (
                    <span className="text-[#FCA5A5] leading-relaxed break-words [overflow-wrap:anywhere]">
                      {r.error || 'Falha ao publicar'}
                    </span>
                  )}
                  {!isTaskRunning && r.ok && r.note && (
                    <span className="text-[11px] text-[#8E95A3] break-words">{r.note}</span>
                  )}
                </div>
              );
            })}
            {savedToHistoryNotice && (
              <div className="pt-2 mt-1 border-t border-[#1F232B] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4ADE80]">
                <span>Registrado no Histórico com a narração para repostar quando quiser.</span>
                {onGoToHistory && (
                  <button
                    type="button"
                    onClick={onGoToHistory}
                    className="font-semibold text-[#F4F5F7] underline underline-offset-2 hover:text-[#60A5FA] cursor-pointer"
                  >
                    Abrir Histórico
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
