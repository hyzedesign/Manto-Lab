import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  LogOut,
  Send,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { JerseyConcept } from '../types/jersey';
import { downloadVideoCoverPng } from '../engine/coverRenderer';

export interface RecordedVideoAsset {
  blob: Blob;
  ext: string;
  mimeType: string;
  clubId: string;
  clubName: string;
  createdAt: number;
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
  ok: boolean;
  id?: string;
  url?: string;
  error?: string;
}

interface SocialPublishPanelProps {
  concept: JerseyConcept;
  recordedVideo: RecordedVideoAsset | null;
  onSelectLocalVideo: (asset: RecordedVideoAsset) => void;
  onRequestRecordVideo: () => void;
  isRecordingVideo: boolean;
}

export const SocialPublishPanel: React.FC<SocialPublishPanelProps> = ({
  concept,
  recordedVideo,
  onSelectLocalVideo,
  onRequestRecordVideo,
  isRecordingVideo,
}) => {
  const [status, setStatus] = useState<SocialStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [connectingProvider, setConnectingProvider] = useState<'youtube' | 'meta' | null>(null);

  const [selectedYouTube, setSelectedYouTube] = useState(true);
  const [selectedFacebook, setSelectedFacebook] = useState(true);
  const [selectedInstagram, setSelectedInstagram] = useState(true);
  const [ytPrivacy, setYtPrivacy] = useState<'public' | 'unlisted' | 'private'>('public');

  const [postTitle, setPostTitle] = useState('');
  const [postCaption, setPostCaption] = useState('');

  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishResults, setPublishResults] = useState<Record<string, PublishResultItem> | null>(
    null
  );

  const [showDeployConfig, setShowDeployConfig] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPostTitle(`${concept.clubName} — ${concept.conceptTitle} #Shorts`.slice(0, 100));
    setPostCaption(`${concept.socialCaption}\n\n${concept.hashtags.join(' ')}`);
    setPublishResults(null);
    setPublishError(null);
  }, [concept.id, concept.clubName, concept.conceptTitle, concept.socialCaption, concept.hashtags]);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/social/status', {
        credentials: 'include',
      });
      if (!res.ok) return;
      const data = (await res.json()) as SocialStatusResponse;
      setStatus(data);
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
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Chaves OAuth não configuradas no servidor.');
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

  const targetPlatforms: Array<'youtube' | 'facebook' | 'instagram'> = [];
  if (status?.youtube.connected && selectedYouTube) targetPlatforms.push('youtube');
  if (status?.facebook.connected && selectedFacebook) targetPlatforms.push('facebook');
  if (status?.instagram.connected && selectedInstagram) targetPlatforms.push('instagram');

  const handlePublish = async () => {
    setPublishError(null);
    setPublishResults(null);

    if (!recordedVideo) {
      setPublishError(
        'Exporte o vídeo 1080×1920 primeiro (ou anexe um .mp4) para publicar nas redes.'
      );
      return;
    }
    if (targetPlatforms.length === 0) {
      setPublishError('Conecte e marque pelo menos uma rede social para publicar.');
      return;
    }

    setIsPublishing(true);
    try {
      const form = new FormData();
      form.append(
        'video',
        recordedVideo.blob,
        `manto-lab-${concept.clubId}-1080x1920.${recordedVideo.ext}`
      );
      form.append('platforms', JSON.stringify(targetPlatforms));
      form.append('title', postTitle);
      form.append('caption', postCaption);
      form.append('privacy', ytPrivacy);

      const res = await fetch('/api/social/publish', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'MantoLab',
        },
        body: form,
      });

      const data = (await res.json()) as {
        ok?: boolean;
        results?: Record<string, PublishResultItem>;
        error?: string;
      };

      if (data.results) {
        setPublishResults(data.results);
      }
      if (!res.ok && !data.results) {
        throw new Error(data.error || 'Falha ao publicar vídeo.');
      }
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Erro ao enviar vídeo às redes.');
    } finally {
      setIsPublishing(false);
    }
  };

  const anyConnected = Boolean(
    status?.youtube.connected || status?.facebook.connected || status?.instagram.connected
  );

  return (
    <section
      id="publicar"
      className="bg-white border border-[#E4E4E0] rounded-2xl p-4 sm:p-6 flex flex-col gap-4 sm:gap-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-[#111113]">
            Publicação Direta — YouTube, Facebook & Instagram
          </h2>
          <p className="text-xs text-[#6B6B72] mt-0.5">
            Login persistente criptografado por 90 dias com renovação automática entre atualizações
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowDeployConfig((v) => !v)}
          className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111113] bg-[#F4F4F0] hover:bg-[#EAEAE4] rounded-xl sm:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
        <div className="bg-[#F8F8F6] border border-[#E4E4E0] rounded-xl p-4 flex flex-col gap-3 text-xs">
          <div className="flex items-start gap-2 text-[#111113]">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Sessão de 90 dias persistente em atualizações do GitHub / Hostinger
              </p>
              <p className="text-[#52525B] mt-0.5 leading-relaxed">
                Configure no painel da Hostinger as variáveis do arquivo{' '}
                <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-[#E4E4E0]">
                  .env.example
                </code>
                : <code className="font-mono text-[11px]">SESSION_SECRET</code>,{' '}
                <code className="font-mono text-[11px]">TOKEN_ENCRYPTION_KEY</code>,{' '}
                <code className="font-mono text-[11px]">DATA_DIR</code> (pasta fixa fora do build),{' '}
                <code className="font-mono text-[11px]">META_APP_ID/SECRET</code> e{' '}
                <code className="font-mono text-[11px]">YOUTUBE_CLIENT_ID/SECRET</code>. Build:{' '}
                <code className="font-mono text-[11px]">npm run build</code> · Start:{' '}
                <code className="font-mono text-[11px]">node server.js</code>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="bg-white border border-[#E4E4E0] rounded-lg p-3 flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[#111113]">
                Callback OAuth — YouTube (Google Cloud)
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-[11px] font-mono text-[#52525B] truncate">
                  {status.callbacks.youtube}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyText('yt', status.callbacks.youtube)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#2563EB] hover:bg-[#EFF6FF] rounded cursor-pointer shrink-0"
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

            <div className="bg-white border border-[#E4E4E0] rounded-lg p-3 flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[#111113]">
                Callback OAuth — Facebook & Instagram (Meta)
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-[11px] font-mono text-[#52525B] truncate">
                  {status.callbacks.meta}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyText('meta', status.callbacks.meta)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#2563EB] hover:bg-[#EFF6FF] rounded cursor-pointer shrink-0"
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
        <div className="border border-[#E4E4E0] rounded-xl p-4 flex flex-col justify-between gap-3 bg-[#FAFAF8]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {status?.youtube.channelAvatar ? (
                <img
                  src={status.youtube.channelAvatar}
                  alt={status.youtube.channelTitle}
                  className="w-9 h-9 rounded-full object-cover border border-black/10 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-[#DC2626] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                  YT
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111113] truncate">
                  {status?.youtube.connected
                    ? status.youtube.channelTitle
                    : 'YouTube Shorts'}
                </p>
                <p className="text-xs text-[#6B6B72]">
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

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#ECECE7]">
            {status?.youtube.connected ? (
              <>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111113] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedYouTube}
                    onChange={(e) => setSelectedYouTube(e.target.checked)}
                    className="accent-[#2563EB] rounded cursor-pointer"
                  />
                  Publicar no YouTube
                </label>
                <button
                  type="button"
                  onClick={() => void handleDisconnect('youtube')}
                  className="inline-flex items-center gap-1 text-xs text-[#6B6B72] hover:text-[#B91C1C] cursor-pointer"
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
                className="w-full min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer disabled:opacity-50"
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
        <div className="border border-[#E4E4E0] rounded-xl p-4 flex flex-col justify-between gap-3 bg-[#FAFAF8]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {status?.facebook.pageAvatar ? (
                <img
                  src={status.facebook.pageAvatar}
                  alt={status.facebook.pageName}
                  className="w-9 h-9 rounded-full object-cover border border-black/10 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-[#1877F2] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                  FB/IG
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111113] truncate">
                  {status?.facebook.connected
                    ? status.facebook.pageName
                    : 'Facebook & Instagram Reels'}
                </p>
                <p className="text-xs text-[#6B6B72] truncate">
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
              className="text-xs font-medium text-[#111113] bg-white border border-[#E4E4E0] rounded-lg px-2.5 py-1.5"
            >
              {status.metaPages.map((p) => (
                <option key={p.pageId} value={p.pageId}>
                  {p.pageName}
                  {p.instagramUsername ? ` (@${p.instagramUsername})` : ''}
                </option>
              ))}
            </select>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECECE7]">
            {status?.facebook.connected ? (
              <>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111113] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedFacebook}
                      onChange={(e) => setSelectedFacebook(e.target.checked)}
                      className="accent-[#2563EB] rounded cursor-pointer"
                    />
                    Facebook
                  </label>
                  <label
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                      status.instagram.connected
                        ? 'text-[#111113] cursor-pointer'
                        : 'text-[#A1A1AA] cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!status.instagram.connected}
                      checked={Boolean(status.instagram.connected && selectedInstagram)}
                      onChange={(e) => setSelectedInstagram(e.target.checked)}
                      className="accent-[#2563EB] rounded cursor-pointer disabled:opacity-40"
                    />
                    Instagram
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDisconnect('meta')}
                  className="inline-flex items-center gap-1 text-xs text-[#6B6B72] hover:text-[#B91C1C] cursor-pointer"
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
                className="w-full min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#1877F2] hover:bg-[#1664CC] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer disabled:opacity-50"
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
        <div className="text-xs text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-3.5 py-2.5">
          {authNotice}
        </div>
      )}
      {authError && (
        <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
          {authError}
        </div>
      )}

      {/* Video Attachment + Post Composer */}
      <div className="pt-4 border-t border-[#ECECE7] flex flex-col gap-4">
        {/* Video source bar */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 bg-[#F8F8F6] border border-[#E4E4E0] rounded-xl p-3.5 sm:px-4 sm:py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Film className="w-4 h-4 text-[#2563EB] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#111113] truncate">
                {recordedVideo
                  ? `Vídeo pronto: ${recordedVideo.clubName} (.${recordedVideo.ext} · ${(recordedVideo.blob.size / (1024 * 1024)).toFixed(1)} MB)`
                  : 'Nenhum vídeo 1080×1920 gravado ainda'}
              </p>
              <p className="text-[11px] text-[#6B6B72]">
                {recordedVideo
                  ? 'Gravado pelo estúdio e pronto para envio direto às redes selecionadas'
                  : 'Clique em Gravar Vídeo ou anexe um .mp4 já exportado'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              disabled={isRecordingVideo || isPublishing}
              onClick={onRequestRecordVideo}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-white bg-[#111113] hover:bg-[#27272A] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer disabled:opacity-50"
            >
              {isRecordingVideo ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Film className="w-3.5 h-3.5" />
              )}
              {isRecordingVideo ? 'Gravando...' : 'Gravar 19s'}
            </button>

            <input
              ref={videoFileInputRef}
              type="file"
              accept="video/mp4,video/webm"
              onChange={handleLocalFilePick}
              className="hidden"
            />
            <button
              type="button"
              disabled={isPublishing}
              onClick={() => videoFileInputRef.current?.click()}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-medium text-[#111113] bg-white border border-[#E4E4E0] hover:bg-[#F4F4F0] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              Anexar MP4
            </button>

            <button
              type="button"
              onClick={() =>
                downloadVideoCoverPng(concept, {
                  theme: 'studio-offwhite',
                  revealClub: true,
                })
              }
              className="col-span-2 sm:col-span-1 min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-medium text-[#111113] bg-white border border-[#E4E4E0] hover:bg-[#F4F4F0] active:scale-[0.98] rounded-xl sm:rounded-lg transition-all cursor-pointer"
              title="Baixar capa 1080×1920 sem spoiler da camisa para YouTube Shorts, Reels e Facebook"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Capa Sem Spoiler
            </button>
          </div>
        </div>

        {/* Title, YouTube Privacy & Caption */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="sm:col-span-2 flex flex-col gap-1.5 sm:gap-1">
            <span className="text-xs text-[#52525B]">Título do Vídeo (YouTube / Facebook)</span>
            <input
              type="text"
              maxLength={100}
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#111113] bg-[#F8F8F6] border border-[#E4E4E0] rounded-xl sm:rounded-lg px-3 py-2"
            />
          </label>

          <label className="flex flex-col gap-1.5 sm:gap-1">
            <span className="text-xs text-[#52525B]">Visibilidade YouTube</span>
            <select
              value={ytPrivacy}
              onChange={(e) =>
                setYtPrivacy(e.target.value as 'public' | 'unlisted' | 'private')
              }
              className="min-h-[44px] sm:min-h-0 text-[15px] sm:text-xs font-medium text-[#111113] bg-[#F8F8F6] border border-[#E4E4E0] rounded-xl sm:rounded-lg px-3 sm:px-2.5 py-2"
            >
              <option value="public">Público</option>
              <option value="unlisted">Não listado</option>
              <option value="private">Privado</option>
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1.5 sm:gap-1">
          <span className="text-xs text-[#52525B]">Legenda & Hashtags da Publicação</span>
          <textarea
            rows={4}
            maxLength={2200}
            value={postCaption}
            onChange={(e) => setPostCaption(e.target.value)}
            className="w-full text-[15px] sm:text-xs text-[#111113] leading-relaxed bg-[#F8F8F6] border border-[#E4E4E0] rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
          />
        </label>

        {/* Publish Button */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
          <p className="text-[11px] text-[#6B6B72]">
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
                    .join(' + ')}`
                : 'Marque ao menos uma rede conectada acima.'
              : 'Conecte YouTube ou Facebook/Instagram acima para liberar o envio direto.'}
          </p>

          <button
            type="button"
            disabled={isPublishing || !recordedVideo || targetPlatforms.length === 0}
            onClick={() => void handlePublish()}
            className="w-full sm:w-auto min-h-[48px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm sm:text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isPublishing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            {isPublishing ? 'Publicando nas redes...' : 'Publicar Agora no Painel'}
          </button>
        </div>

        {publishError && (
          <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
            {publishError}
          </div>
        )}

        {publishResults && (
          <div className="flex flex-col gap-2 bg-[#F8F8F6] border border-[#E4E4E0] rounded-xl p-3.5">
            <span className="text-xs font-semibold text-[#111113]">
              Resultado da publicação
            </span>
            {Object.entries(publishResults).map(([platform, r]) => {
              const label =
                platform === 'youtube'
                  ? 'YouTube Shorts'
                  : platform === 'facebook'
                    ? 'Facebook'
                    : 'Instagram Reels';
              return (
                <div
                  key={platform}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs py-1 border-t border-[#ECECE7] first:border-t-0"
                >
                  <span className="font-medium text-[#111113]">{label}</span>
                  {r.ok ? (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#15803D] font-medium hover:underline"
                    >
                      Publicado com sucesso
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-[#B91C1C]">{r.error || 'Falha ao publicar'}</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
