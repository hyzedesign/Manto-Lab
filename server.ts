import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { registerSocialRoutes } from './server/socialService';
import { registerHistoryRoutes } from './server/historyService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

// Official team crest URLs for all 100 clubs: 60 Brazilian (Série A/B/C), 30 European & 10 Latin American (100% HTTP 200 verified PNGs)
// Served same-origin via /api/crest/:clubId so HTML5 Canvas captureStream() stays CORS-safe!
const CLUB_CREST_URLS: Record<string, string> = {
  // Série A (20)
  flamengo: 'https://a.espncdn.com/i/teamlogos/soccer/500/819.png',
  palmeiras: 'https://a.espncdn.com/i/teamlogos/soccer/500/2029.png',
  'sao-paulo': 'https://a.espncdn.com/i/teamlogos/soccer/500/2026.png',
  corinthians: 'https://a.espncdn.com/i/teamlogos/soccer/500/874.png',
  botafogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/6086.png',
  fluminense: 'https://a.espncdn.com/i/teamlogos/soccer/500/3445.png',
  vasco: 'https://a.espncdn.com/i/teamlogos/soccer/500/3454.png',
  'atletico-mg': 'https://a.espncdn.com/i/teamlogos/soccer/500/7632.png',
  cruzeiro: 'https://a.espncdn.com/i/teamlogos/soccer/500/2022.png',
  gremio: 'https://a.espncdn.com/i/teamlogos/soccer/500/6273.png',
  internacional: 'https://a.espncdn.com/i/teamlogos/soccer/500/1936.png',
  bahia: 'https://a.espncdn.com/i/teamlogos/soccer/500/9967.png',
  fortaleza: 'https://a.espncdn.com/i/teamlogos/soccer/500/6272.png',
  santos: 'https://a.espncdn.com/i/teamlogos/soccer/500/2674.png',
  vitoria: 'https://a.espncdn.com/i/teamlogos/soccer/500/3457.png',
  juventude: 'https://a.espncdn.com/i/teamlogos/soccer/500/6270.png',
  bragantino: 'https://a.espncdn.com/i/teamlogos/soccer/500/6079.png',
  sport: 'https://a.espncdn.com/i/teamlogos/soccer/500/7635.png',
  ceara: 'https://a.espncdn.com/i/teamlogos/soccer/500/9969.png',
  mirassol: 'https://a.espncdn.com/i/teamlogos/soccer/500/9169.png',
  // Série B (20)
  'athletico-pr': 'https://a.espncdn.com/i/teamlogos/soccer/500/3458.png',
  coritiba: 'https://a.espncdn.com/i/teamlogos/soccer/500/3456.png',
  goias: 'https://a.espncdn.com/i/teamlogos/soccer/500/3395.png',
  'america-mg': 'https://a.espncdn.com/i/teamlogos/soccer/500/6154.png',
  criciuma: 'https://a.espncdn.com/i/teamlogos/soccer/500/9971.png',
  cuiaba: 'https://a.espncdn.com/i/teamlogos/soccer/500/17313.png',
  'atletico-go': 'https://a.espncdn.com/i/teamlogos/soccer/500/10357.png',
  avai: 'https://a.espncdn.com/i/teamlogos/soccer/500/9966.png',
  chapecoense: 'https://a.espncdn.com/i/teamlogos/soccer/500/9318.png',
  paysandu: 'https://a.espncdn.com/i/teamlogos/soccer/500/15424.png',
  remo: 'https://a.espncdn.com/i/teamlogos/soccer/500/4936.png',
  'vila-nova': 'https://a.espncdn.com/i/teamlogos/soccer/500/9973.png',
  novorizontino: 'https://a.espncdn.com/i/teamlogos/soccer/500/18127.png',
  'operario-pr': 'https://a.espncdn.com/i/teamlogos/soccer/500/18187.png',
  crb: 'https://a.espncdn.com/i/teamlogos/soccer/500/9970.png',
  amazonas: 'https://a.espncdn.com/i/teamlogos/soccer/500/21888.png',
  'botafogo-sp': 'https://a.espncdn.com/i/teamlogos/soccer/500/10281.png',
  ferroviaria: 'https://a.espncdn.com/i/teamlogos/soccer/500/18126.png',
  'volta-redonda': 'https://a.espncdn.com/i/teamlogos/soccer/500/4806.png',
  'athletic-club': 'https://a.espncdn.com/i/teamlogos/soccer/500/20851.png',
  // Série C (24)
  'ponte-preta': 'https://a.espncdn.com/i/teamlogos/soccer/500/3459.png',
  guarani: 'https://a.espncdn.com/i/teamlogos/soccer/500/3448.png',
  ituano: 'https://a.espncdn.com/i/teamlogos/soccer/500/4774.png',
  brusque: 'https://a.espncdn.com/i/teamlogos/soccer/500/18428.png',
  nautico: 'https://a.espncdn.com/i/teamlogos/soccer/500/7633.png',
  figueirense: 'https://a.espncdn.com/i/teamlogos/soccer/500/3461.png',
  csa: 'https://a.espncdn.com/i/teamlogos/soccer/500/7531.png',
  abc: 'https://a.espncdn.com/i/teamlogos/soccer/500/9965.png',
  londrina: 'https://a.espncdn.com/i/teamlogos/soccer/500/17333.png',
  confianca: 'https://a.espncdn.com/i/teamlogos/soccer/500/4875.png',
  tombense: 'https://a.espncdn.com/i/teamlogos/soccer/500/17339.png',
  'botafogo-pb': 'https://a.espncdn.com/i/teamlogos/soccer/500/17317.png',
  ypiranga: 'https://a.espncdn.com/i/teamlogos/soccer/500/4935.png',
  caxias: 'https://a.espncdn.com/i/teamlogos/soccer/500/17131.png',
  'sao-bernardo': 'https://a.espncdn.com/i/teamlogos/soccer/500/11268.png',
  maringa:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Maring%C3%A1_Futebol_Clube_logo.svg/500px-Maring%C3%A1_Futebol_Clube_logo.svg.png',
  anapolis: 'https://a.espncdn.com/i/teamlogos/soccer/500/18424.png',
  retro: 'https://upload.wikimedia.org/wikipedia/pt/4/4b/Retr%C3%B4_FC_Brasil-PE_%28BRA%29.png',
  itabaiana: 'https://a.espncdn.com/i/teamlogos/soccer/500/6214.png',
  floresta: 'https://a.espncdn.com/i/teamlogos/soccer/500/18958.png',
  'santa-cruz': 'https://a.espncdn.com/i/teamlogos/soccer/500/4929.png',
  'barra-sc': 'https://upload.wikimedia.org/wikipedia/commons/4/40/Barra_FC_2021_crest.png',
  'inter-de-limeira': 'https://a.espncdn.com/i/teamlogos/soccer/500/18963.png',
  maranhao: 'https://upload.wikimedia.org/wikipedia/pt/6/6d/Maranh%C3%A3o_Atl%C3%A9tico_Clube.png',
  // Europa (30)
  'real-madrid': 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png',
  barcelona: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png',
  'atletico-madrid': 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png',
  sevilla: 'https://a.espncdn.com/i/teamlogos/soccer/500/243.png',
  valencia: 'https://a.espncdn.com/i/teamlogos/soccer/500/94.png',
  'manchester-city': 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png',
  'manchester-united': 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png',
  liverpool: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png',
  arsenal: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
  chelsea: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png',
  tottenham: 'https://a.espncdn.com/i/teamlogos/soccer/500/367.png',
  newcastle: 'https://a.espncdn.com/i/teamlogos/soccer/500/361.png',
  'aston-villa': 'https://a.espncdn.com/i/teamlogos/soccer/500/362.png',
  milan: 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png',
  'inter-milan': 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png',
  juventus: 'https://a.espncdn.com/i/teamlogos/soccer/500/111.png',
  napoli: 'https://a.espncdn.com/i/teamlogos/soccer/500/114.png',
  roma: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png',
  lazio: 'https://a.espncdn.com/i/teamlogos/soccer/500/112.png',
  'bayern-munich': 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png',
  'borussia-dortmund': 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png',
  'bayer-leverkusen': 'https://a.espncdn.com/i/teamlogos/soccer/500/131.png',
  psg: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
  'olympique-marseille': 'https://a.espncdn.com/i/teamlogos/soccer/500/176.png',
  lyon: 'https://a.espncdn.com/i/teamlogos/soccer/500/167.png',
  benfica: 'https://a.espncdn.com/i/teamlogos/soccer/500/1929.png',
  porto: 'https://a.espncdn.com/i/teamlogos/soccer/500/437.png',
  'sporting-cp': 'https://a.espncdn.com/i/teamlogos/soccer/500/2250.png',
  ajax: 'https://a.espncdn.com/i/teamlogos/soccer/500/139.png',
  celtic: 'https://a.espncdn.com/i/teamlogos/soccer/500/256.png',
  // América Latina (10)
  'boca-juniors': 'https://a.espncdn.com/i/teamlogos/soccer/500/5.png',
  'river-plate': 'https://a.espncdn.com/i/teamlogos/soccer/500/16.png',
  'racing-club': 'https://a.espncdn.com/i/teamlogos/soccer/500/15.png',
  independiente: 'https://a.espncdn.com/i/teamlogos/soccer/500/11.png',
  penarol: 'https://a.espncdn.com/i/teamlogos/soccer/500/2683.png',
  'nacional-uru': 'https://a.espncdn.com/i/teamlogos/soccer/500/2684.png',
  'colo-colo': 'https://a.espncdn.com/i/teamlogos/soccer/500/2688.png',
  'atletico-nacional': 'https://a.espncdn.com/i/teamlogos/soccer/500/5264.png',
  'america-mex': 'https://a.espncdn.com/i/teamlogos/soccer/500/227.png',
  olimpia: 'https://a.espncdn.com/i/teamlogos/soccer/500/2675.png',
};

const crestBufferCache = new Map<string, { data: Buffer; contentType: string }>();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada nas variáveis de ambiente.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    /quota|rate\s*limit/i.test(msg)
  );
}

function isTransientDemandError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    isQuotaRateLimitError(err) ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('TIMEOUT_ATTEMPT') ||
    /fetch failed|ECONNRESET|ETIMEDOUT|socket hang up/i.test(msg)
  );
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withAttemptTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('TIMEOUT_ATTEMPT: tempo limite excedido.')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateWithRetryAndFailover<T>(
  run: (model: string) => Promise<T>,
  models: string[],
  options?: { rounds?: number; attemptTimeoutMs?: number }
): Promise<T> {
  const rounds = options?.rounds ?? 3;
  const attemptTimeoutMs = options?.attemptTimeoutMs ?? 12_000;
  let lastError: unknown;

  for (let round = 0; round < rounds; round++) {
    for (const model of models) {
      try {
        return await withAttemptTimeout(run(model), attemptTimeoutMs);
      } catch (err) {
        lastError = err;
        if (!isTransientDemandError(err)) {
          throw err;
        }
        // Small pause before trying the alternate model in the same round
        await sleep(220);
      }
    }
    if (round < rounds - 1) {
      const jitter = Math.floor(Math.random() * 450);
      await sleep(1100 * (round + 1) + jitter);
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Persistent 90-day OAuth & direct publishing routes for YouTube, Facebook & Instagram
  registerSocialRoutes(app);

  // Persistent History, Ready Queue, Videos & Concepts Archive stored outside deploy folder
  registerHistoryRoutes(app);

  // Same-origin official club crest proxy with in-memory caching (prevents Canvas CORS taint)
  app.get('/api/crest/:clubId', async (req, res) => {
    const { clubId } = req.params;
    const url = CLUB_CREST_URLS[clubId];
    if (!url) {
      res.status(404).end();
      return;
    }

    const cached = crestBufferCache.get(clubId);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.data);
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const upstream = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'MantoLabFootballStudio/1.0 (https://mantolab.local; contact@mantolab.local)',
        },
      });
      clearTimeout(timer);

      if (!upstream.ok) {
        res.status(404).end();
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/png';
      const arrayBuf = await upstream.arrayBuffer();
      const buf = Buffer.from(arrayBuf);
      if (buf.length < 200) {
        res.status(404).end();
        return;
      }

      crestBufferCache.set(clubId, { data: buf, contentType });
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(404).end();
    }
  });

  interface NarrativeArchetypeSpec {
    id:
      | 'historia-tradicao'
      | 'street-drop'
      | 'arquibancada'
      | 'bastidores-design'
      | 'desafio-nota'
      | 'classico-futuro'
      | 'orgulho-cidade'
      | 'edicao-colecionador';
    label: string;
    voiceTone: string;
    openingIdea: string;
    closingIdea: string;
  }

  const NARRATIVE_ARCHETYPES: NarrativeArchetypeSpec[] = [
    {
      id: 'historia-tradicao',
      label: 'História & Tradição',
      voiceTone: 'Tom reverente, elegante e autêntico de quem respeita o peso do escudo e a história do clube.',
      openingIdea: 'Abrir citando o ano de fundação, a tradição ou o legado histórico da camisa do clube.',
      closingIdea: 'Perguntar de forma original qual próxima camisa ou clube merece uma releitura histórica.',
    },
    {
      id: 'street-drop',
      label: 'Estética Street / Drop',
      voiceTone: 'Tom moderno de streetwear / blokecore, direto, confiante e cheio de estilo urbano.',
      openingIdea: 'Abrir destacando o caimento urbano da peça fora de campo e o impacto visual nas ruas.',
      closingIdea: 'Perguntar qual próximo time deve ganhar um drop nesse estilo urbano.',
    },
    {
      id: 'arquibancada',
      label: 'Clima de Estádio',
      voiceTone: 'Tom vibrante de dia de jogo, direto e apaixonado, sem usar jargões prontos ou bordões repetidos.',
      openingIdea: 'Abrir conectando o uniforme à energia de noite de jogo, ao mascote ou à identidade do clube (PROIBIDO dizer "Alô torcida").',
      closingIdea: 'Perguntar diretamente qual camisa deve ser desenhada no próximo vídeo (PROIBIDO dizer "aprovado na arquibancada").',
    },
    {
      id: 'bastidores-design',
      label: 'Bastidores do Designer',
      voiceTone: 'Tom criativo de ateliê, mostrando as decisões reais de traçado, proporção e cor.',
      openingIdea: 'Abrir explicando o ponto de partida criativo na prancheta para aquele clube específico.',
      closingIdea: 'Perguntar qual escudo ou camisa o público quer ver na prancheta agora.',
    },
    {
      id: 'desafio-nota',
      label: 'Desafio Criativo',
      voiceTone: 'Tom dinâmico e curioso de quem testa uma leitura ousada para um uniforme clássico.',
      openingIdea: 'Abrir provocando curiosidade sobre reinventar a identidade daquele clube sem perder a essência.',
      closingIdea: 'Perguntar qual próxima camisa o público desafia você a recriar.',
    },
    {
      id: 'classico-futuro',
      label: 'Clássico vs. Futuro',
      voiceTone: 'Tom editorial contrastando raízes clássicas do futebol com traços limpos contemporâneos.',
      openingIdea: 'Abrir conectando a herança visual do clube com uma leitura limpa e atual.',
      closingIdea: 'Perguntar qual clube deve passar por essa fusão na próxima camisa.',
    },
    {
      id: 'orgulho-cidade',
      label: 'Identidade Regional',
      voiceTone: 'Tom autêntico valorizando a cidade, a região e a cultura onde o clube nasceu.',
      openingIdea: 'Abrir trazendo a cidade ou a origem cultural do clube direto para o conceito da camisa.',
      closingIdea: 'Perguntar qual clube ou cidade merece ser o próximo uniforme desenhado.',
    },
    {
      id: 'edicao-colecionador',
      label: 'Edição de Colecionador',
      voiceTone: 'Tom exclusivo de peça rara e edição especial que chama atenção nos mínimos detalhes.',
      openingIdea: 'Abrir apresentando o conceito como uma peça especial pensada para quem coleciona camisas.',
      closingIdea: 'Perguntar qual camisa você quer ver transformada em edição especial na próxima.',
    },
  ];

  const pickServerArchetype = (
    requested?: string,
    avoidStyles?: string[]
  ): NarrativeArchetypeSpec => {
    if (requested && requested !== 'auto') {
      const exact = NARRATIVE_ARCHETYPES.find((a) => a.id === requested);
      if (exact) return exact;
    }
    const avoid = new Set(Array.isArray(avoidStyles) ? avoidStyles : []);
    const candidates = NARRATIVE_ARCHETYPES.filter((a) => !avoid.has(a.id));
    const pool = candidates.length > 0 ? candidates : NARRATIVE_ARCHETYPES;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const TEMPLATE_LABELS_PT: Record<string, string> = {
    custom: 'molde autoral 2D',
    'nike-2002': 'molde clássico 2002 (gola arredondada limpa e recortes laterais contínuos)',
    'adidas-polo-retro': 'molde polo retrô clássico com punhos largos',
    'adidas-2024': 'molde moderno 2024 com três faixas nos ombros e recortes curvos',
    'nike-t90': 'molde inspirado nos anos 2000 com linhas curvas marcantes',
    'adidas-teamgeist-06': 'molde estilo 2006 com arcos frontais e mangas estruturadas',
    'adidas-originals-90s': 'molde retrô anos 90 com três faixas nos ombros e gola clássica',
    'puma-2024': 'molde atlético contemporâneo com ombros limpos e recortes laterais',
    'adidas-spain-retro': 'molde polo retrô 94 com triângulo em V, três listras longas e faixa lateral reta',
    'adidas-2026-v': 'molde clássico 2026 com gola V bipartida, três listras longas e recortes laterais finos',
    'adidas-japan-98': 'molde raglan 98 com gola V contrastante, ombro escuro e chama lateral curva',
    'nike-retro-polo-00s': 'molde polo anos 2000 com vista de botão, bloco na manga e lâmina lateral',
    'nike-2024-pro': 'molde moderno Vapor com gola careca transpassada, vivo no ombro e punho bicolor',
    'adidas-raglan-block-crew': 'molde raglan bicolor com gola careca listrada e mangas em dois blocos',
    'adidas-raglan-center': 'molde raglan com gola careca larga transpassada, mangas em dois blocos e escudo central',
  };

  const COLLAR_LABELS_PT: Record<string, string> = {
    'polo-striped': 'gola polo listrada',
    'crew-rib-modern': 'gola redonda canelada',
    'polo-placket': 'gola polo com vista retrô',
    'mandarin-notch': 'gola padre com recorte em V',
    'crew-striped-piping': 'gola careca com friso duplo',
  };

  const PANEL_LABELS_PT: Record<string, string> = {
    'clean-none': 'laterais limpas sem recortes extras',
    'lateral-stripe': 'faixas laterais marcantes',
    'tapered-pro-sides': 'laterais curvas esportivas',
    'piping-frame-pro': 'moldura com vivo fino',
    'aura-hourglass': 'recortes laterais em ampulheta',
    'raglan-classic': 'mangas raglan clássicas',
    'raglan-arch': 'recorte raglan arqueado',
  };

  const PATTERN_LABELS_PT: Record<string, string> = {
    'solid-clean': 'base lisa limpa',
    'santa-cruz-coral-hoops': 'faixas tricolores da Cobra Coral separadas pelo branco',
    'sao-paulo-tricolor-band': 'faixa tricolor no peito (estilo São Paulo)',
    'boca-chest-band': 'faixa horizontal central larga (estilo Boca Juniors)',
    'ajax-center-pillar': 'faixa vertical central larga (estilo Ajax)',
    'psg-hechter-stripe': 'faixa central Hechter com filetes (estilo PSG)',
    'river-sash-bold': 'faixa diagonal clássica marcante (estilo River/Vasco)',
    'sampdoria-quad-band': 'faixa quádrupla no peito (estilo Sampdoria)',
    'celtic-thick-hoops': 'faixas horizontais largas (estilo Celtic/Flamengo)',
    'checkered-croatia': 'xadrez clássico de jogo (estilo Croácia)',
    'chevron-v-chest': 'recorte em V no peito (estilo Vélez/Bordeaux)',
    'quarters-harlequin': 'padronagem esquartelada em 4 quadrantes',
    'argyle-retro-90s': 'losangos retrô anos 90 (argyle)',
    'sunburst-rays': 'raios radiais saindo do peito',
    'chest-horizontal-band': 'faixa horizontal no peito',
    'vertical-pinstripes': 'risca de giz vertical',
    'bold-vertical-stripes': 'listras verticais clássicas',
    'double-pinstripe-pro': 'listras duplas com filete',
    'horizontal-hoops': 'faixas horizontais',
    'diagonal-sash': 'faixa diagonal',
    'diagonal-sash-reverse': 'faixa diagonal invertida',
    'gradient-fade': 'degradê vertical suave',
    'halftone-band': 'efeito reticulado moderno',
    'half-and-half': 'visual meio a meio',
    'jacquard-weave': 'trama jacquard tonal',
    'honeycomb-hoops': 'textura colmeia tonal',
    'azulejo-mosaic': 'mosaico geométrico tonal',
    'zigzag-pinstripes': 'listras zigue-zague serrilhadas',
    'broken-brush-stripes': 'listras pinceladas quebradas',
    'halftone-fade-stripes': 'listras geométricas com degradê halftone',
    'brush-fur-stripes': 'listras verticais com pincelada texturizada',
    'custom-upload': 'padronagem autoral exclusiva enviada no estúdio',
  };

  const SIGNATURE_CATCHPHRASE_SERVER =
    'Como seriam as camisas dos times se fossem feitas por mim?';

  const ensureSignatureCatchphrase = (rawScript: unknown): string => {
    const clean = typeof rawScript === 'string' ? rawScript.trim() : '';
    if (!clean) return SIGNATURE_CATCHPHRASE_SERVER;
    const normalized = clean
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (normalized.startsWith('como seriam as camisas dos times se fossem feitas por mim')) {
      return clean;
    }
    return `${SIGNATURE_CATCHPHRASE_SERVER} ${clean}`;
  };

  const VIDEO_TIMELINE_SYNC_RULES = `BORDÃO OBRIGATÓRIO + SINCRONIA EXATA COM AS 5 CENAS DO VÍDEO (DURAÇÃO TOTAL 20 A 25 SEGUNDOS):
1. O campo narrationScript DEVE COMEÇAR EXATAMENTE COM O BORDÃO DA PÁGINA:
   "Como seriam as camisas dos times se fossem feitas por mim?"
2. ORIGINALIDADE ABSOLUTA (PROIBIDO REPETIR FRASES PRONTAS):
   - A ÚNICA frase que se repete entre os vídeos é o bordão inicial acima. TODO o restante do roteiro precisa soar novo e diferente a cada camisa!
   - PROIBIDO usar bordões ou muletas repetitivas como "Alô torcida", "Alô torcida do...", "Aprovado na arquibancada?", "Passou no teste?", "Hoje o sorteio trouxe...", "No molde 2D crio a gola estruturada...".
3. PROIBIDO PEDIR LIKE, CURTIDA, INSCRIÇÃO OU PARA SEGUIR:
   - NUNCA peça para seguir a página, seguir o perfil, deixar like, curtir ou se inscrever — nem no narrationScript, nem na socialCaption, nem no stageHighlights.ctaNote!
   - O FECHAMENTO deve fazer APENAS uma pergunta natural e variada sobre QUAL PRÓXIMA CAMISA OU QUAL PRÓXIMO TIME fazer (ex.: "Qual camisa você quer ver agora?", "Qual clube entra na prancheta na próxima?", "Qual time eu desenho no próximo vídeo?", variando sempre o jeito de perguntar).
4. TAMANHO RIGOROSO: O texto INTEIRO (já contando as 11 palavras do bordão inicial!) deve ter ENTRE 40 e 48 PALAVRAS NO TOTAL (para a voz durar exatamente 20 a 24 segundos, sem passar de 25 segundos!).
5. ORDEM EXATA DOS 5 ATOS NA TELA:
- ATO 1 [0.0s–3.5s · Tela de abertura]: EXATAMENTE o bordão "Como seriam as camisas dos times se fossem feitas por mim?" (11 palavras).
- ATO 2 [3.5s–7.8s · Traçado 2D na tela]: Entrada criativa do clube + molde/gola reais desenhados na tela (~8–10 palavras).
- ATO 3 [7.8s–12.6s · Pintura na tela]: Cores, edição e padronagem/listras aplicadas no corpo da camisa (~8–10 palavras).
- ATO 4 [12.6s–17.2s · Escudo e digitação na tela]: Escudo no peito + nome/número nas costas (~7–9 palavras).
- ATO 5 [17.2s–23.0s · Reveal final frente e costas]: Pergunta curta e diferente em cada vídeo perguntando qual a próxima camisa fazer (~5–8 palavras).
- Sem emojis, sem hashtags e sem marcações de tempo no texto falado. Português brasileiro natural e fluido.`;

  app.post('/api/concept', async (req, res) => {
    try {
      const {
        club,
        referenceHint,
        kitEdition,
        activeTemplateId,
        narrativeStyle,
        avoidStyles,
        recentScripts,
      } = req.body as {
          club?: {
            id: string;
            name: string;
            shortName: string;
            chestWordmark: string;
            defaultBackName: string;
            division: string;
            city: string;
            state: string;
            founded: number;
            nickname: string;
            mascot: string;
            iconicNumber: string;
            colors: {
              primary: string;
              secondary: string;
              accent: string;
              trim: string;
              collar: string;
              boardTint: string;
            };
          };
          referenceHint?: string;
          kitEdition?: string;
          activeTemplateId?: string;
          narrativeStyle?: string;
          avoidStyles?: string[];
          recentScripts?: string[];
        };

      if (!club || !club.name) {
        res.status(400).json({ error: 'Dados do clube são obrigatórios.' });
        return;
      }

      const ai = getGeminiClient();
      const archetype = pickServerArchetype(narrativeStyle, avoidStyles);
      const recentBlock =
        Array.isArray(recentScripts) && recentScripts.length > 0
          ? `\nROTEIROS RECENTES JÁ USADOS (PROIBIDO reutilizar frases, construções ou perguntas de encerramento abaixo — mantenha apenas o bordão inicial e invente todo o resto do zero):\n${recentScripts
              .slice(0, 4)
              .map((s, idx) => `${idx + 1}. "${String(s).slice(0, 260)}"`)
              .join('\n')}`
          : '';

      const prompt = `Crie um conceito PROFISSIONAL e REALISTA de camisa de futebol 2D (molde técnico flat-sketch frente e costas estilo CorelDRAW) para o clube de futebol:
- Clube: ${club.name} (${club.division})
- Cidade/Origem: ${club.city}, ${club.state}
- Fundação: ${club.founded}
- Apelido: ${club.nickname} · Mascote: ${club.mascot}
- Cores oficiais base: primária ${club.colors.primary}, secundária ${club.colors.secondary}, destaque ${club.colors.accent}, friso ${club.colors.trim}
- Número icônico sugerido: ${club.iconicNumber}
- Edição desejada: ${kitEdition || 'tradicional'} (pode ser tradicional, all-black, all-white, retro ou futurista)
${referenceHint ? `- Referência de modelagem escolhida: ${referenceHint}` : ''}

ESTILO NARRATIVO ESCOLHIDO PARA ESTE VÍDEO: "${archetype.label}" (${archetype.id})
- Tom de voz: ${archetype.voiceTone}
- Ideia de abertura: ${archetype.openingIdea}
- Ideia de fechamento: ${archetype.closingIdea}

REGRAS OBRIGATÓRIAS DE DESIGN FUTEBOLÍSTICO:
1. O conceito DEVE fazer total sentido com a história e cultura real do ${club.name}. PROIBIDO sugerir elementos infantis, carinhas, solzinhos, chamas aleatórias ou desenhos sem nexo.
2. Funda 3 pilares reais de camisas profissionais: CLÁSSICO (gola polo listrada, gola polo com vista retrô, gola padre recorte V, gola redonda friso duplo ou punhos trabalhados), ATUAL (recortes laterais anatômicos, faixa lateral limpa, moldura com vivo, uma faixa horizontal passando atrás do escudo, trama jacquard/colmeia/mosaico, degradê limpo, escudo oficial no peito esquerdo ou centralizado) e FUTURISTA (geometria limpa, painéis ergonômicos tipo ampulheta, halftone reticulado ou conceito All-Black / All-White monocromático quando adequado).
3. Se a edição for "all-black", use paleta toda em tons de preto/grafite sofisticados e crestColorMode="all-black". Se for "all-white", use branco/off-white/prata e crestColorMode="all-white". Caso contrário, respeite fielmente as cores do clube e garanta alto contraste entre primary, secondary e accent/trim.
4. ATENÇÃO AOS NOMES E TIPOGRAFIA NA CAMISA: Defina "chestWordmark" como o nome POPULAR e CONCISO do clube (ex: "${club.chestWordmark || club.name.toUpperCase()}", MÁXIMO 14 caracteres — NUNCA escreva nomes burocráticos longos como "ASSOCIAÇÃO CHAPECOENSE DE FUTEBOL" ou "CLUBE DE REGATAS DO FLAMENGO" para não ficar pequeno ou cortado!). Defina "backName" também curto (máx 12 caracteres, ex: "${club.defaultBackName || club.shortName}"). Para "fontStyle", priorize fontes com pegada street/retrô de futebol ("greek-freak", "lt-glockenspiel", "mexican-fiesta", "kelvinized", "retro-arch-serif", "street-blackletter", "vintage-slab-arch", "street-script", "y2k-street-wide", além de "classic-serif" ou "pro-grotesque") variando o estilo de acordo com a identidade do clube!
5. ${VIDEO_TIMELINE_SYNC_RULES}${recentBlock}
6. O campo "socialCaption" e o campo "stageHighlights.ctaNote" também devem seguir o estilo "${archetype.label}", sem repetir clichês e SEM pedir like, curtida, inscrição ou para seguir — feche perguntando qual próxima camisa ou clube fazer.${
        club.id === 'santa-cruz'
          ? `\n7. REGRA SAGRADA E OBRIGATÓRIA DO SANTA CRUZ (COBRA CORAL): O PRETO (#141417) e o VERMELHO (#D3151B) NUNCA podem se encostar diretamente na camisa! Use SEMPRE o BRANCO (#F7F7F5) como cor primária (primary) e separador obrigatório (trim="#F7F7F5") entre qualquer faixa, gola ou detalhe preto e vermelho. Use padronagem "santa-cruz-coral-hoops" ou "sao-paulo-tricolor-band" com panelStyle="clean-none" e detailStyle="none" para garantir 100% de separação branca entre o preto e o vermelho!`
          : ''
      }`;

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          conceptTitle: {
            type: Type.STRING,
            description: 'Nome editorial marcante do conceito da camisa (máx 4 palavras).',
          },
          editionSubtitle: {
            type: Type.STRING,
            description: 'Subtítulo curto (ex: Releitura 1914 · Modelagem Pro).',
          },
          creativePitch: {
            type: Type.STRING,
            description: 'Resumo criativo realista de 1 a 2 frases coerente com o clube.',
          },
          kitEdition: {
            type: Type.STRING,
            enum: ['tradicional', 'all-black', 'all-white', 'retro', 'futurista'],
          },
          templateId: {
            type: Type.STRING,
            enum: [
              'custom',
              'nike-2002',
              'adidas-polo-retro',
              'adidas-2024',
              'nike-t90',
              'adidas-teamgeist-06',
              'adidas-originals-90s',
              'puma-2024',
              'adidas-spain-retro',
              'adidas-2026-v',
              'adidas-japan-98',
              'nike-retro-polo-00s',
              'nike-2024-pro',
              'adidas-raglan-block-crew',
              'adidas-raglan-center',
            ],
            description: activeTemplateId
              ? `Mantenha exatamente "${activeTemplateId}".`
              : 'Molde técnico profissional (pode escolher um dos templates oficiais Nike/Adidas/Puma ou "custom").',
          },
          palette: {
            type: Type.OBJECT,
            properties: {
              primary: { type: Type.STRING },
              secondary: { type: Type.STRING },
              accent: { type: Type.STRING },
              trim: { type: Type.STRING },
              collar: { type: Type.STRING },
              boardTint: {
                type: Type.STRING,
                description: 'Sempre fundo off-white neutro de estúdio (#ECEBE6). Nunca usar cores escuras ou da camisa.',
              },
            },
            required: ['primary', 'secondary', 'accent', 'trim', 'collar', 'boardTint'],
          },
          collarStyle: {
            type: Type.STRING,
            enum: [
              'polo-striped',
              'crew-rib-modern',
              'polo-placket',
              'mandarin-notch',
              'crew-striped-piping',
            ],
          },
          panelStyle: {
            type: Type.STRING,
            enum: [
              'clean-none',
              'lateral-stripe',
              'tapered-pro-sides',
              'piping-frame-pro',
              'aura-hourglass',
              'raglan-classic',
              'raglan-arch',
            ],
          },
          patternStyle: {
            type: Type.STRING,
            enum: [
              'solid-clean',
              'santa-cruz-coral-hoops',
              'sao-paulo-tricolor-band',
              'boca-chest-band',
              'ajax-center-pillar',
              'psg-hechter-stripe',
              'river-sash-bold',
              'sampdoria-quad-band',
              'celtic-thick-hoops',
              'checkered-croatia',
              'chevron-v-chest',
              'quarters-harlequin',
              'argyle-retro-90s',
              'sunburst-rays',
              'chest-horizontal-band',
              'vertical-pinstripes',
              'bold-vertical-stripes',
              'double-pinstripe-pro',
              'horizontal-hoops',
              'diagonal-sash',
              'diagonal-sash-reverse',
              'gradient-fade',
              'halftone-band',
              'half-and-half',
              'jacquard-weave',
              'honeycomb-hoops',
              'azulejo-mosaic',
              'zigzag-pinstripes',
              'broken-brush-stripes',
              'halftone-fade-stripes',
              'brush-fur-stripes',
            ],
          },
          detailStyle: {
            type: Type.STRING,
            enum: [
              'none',
              'shoulder-tri-stripes',
              'side-chevrons',
              'ornamental-side-tape',
              'cuff-jacquard-band',
              'hem-gussets',
            ],
          },
          fontStyle: {
            type: Type.STRING,
            enum: [
              'greek-freak',
              'lt-glockenspiel',
              'mexican-fiesta',
              'kelvinized',
              'retro-arch-serif',
              'street-blackletter',
              'vintage-slab-arch',
              'street-script',
              'y2k-street-wide',
              'classic-serif',
              'pro-grotesque',
            ],
          },
          crestPosition: {
            type: Type.STRING,
            enum: ['left', 'center'],
          },
          crestColorMode: {
            type: Type.STRING,
            enum: ['official', 'monochrome', 'all-black', 'all-white', 'gold'],
          },
          backNumber: {
            type: Type.STRING,
          },
          chestWordmark: {
            type: Type.STRING,
          },
          backName: {
            type: Type.STRING,
          },
          fusion: {
            type: Type.OBJECT,
            properties: {
              classico: { type: Type.STRING },
              atual: { type: Type.STRING },
              futurista: { type: Type.STRING },
            },
            required: ['classico', 'atual', 'futurista'],
          },
          narrationScript: {
            type: Type.STRING,
            description:
              'Narração em PT-BR com EXATAMENTE 40 a 48 palavras no total (para durar 20–24s), começando obrigatoriamente com "Como seriam as camisas dos times se fossem feitas por mim?" e desenvolvendo uma história única sincronizada aos 5 atos.',
          },
          stageHighlights: {
            type: Type.OBJECT,
            properties: {
              hookHeadline: {
                type: Type.STRING,
                description: 'Frase curta de abertura para a tela inicial (máx 6 palavras).',
              },
              blueprintNote: { type: Type.STRING },
              blocksNote: { type: Type.STRING },
              futuristicNote: { type: Type.STRING },
              ctaNote: { type: Type.STRING },
            },
            required: ['hookHeadline', 'blueprintNote', 'blocksNote', 'futuristicNote', 'ctaNote'],
          },
          socialCaption: {
            type: Type.STRING,
          },
          hashtags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'conceptTitle',
          'editionSubtitle',
          'creativePitch',
          'kitEdition',
          'palette',
          'collarStyle',
          'panelStyle',
          'patternStyle',
          'detailStyle',
          'fontStyle',
          'crestPosition',
          'crestColorMode',
          'backNumber',
          'chestWordmark',
          'backName',
          'fusion',
          'narrationScript',
          'stageHighlights',
          'socialCaption',
          'hashtags',
        ],
      };

      // Automatic interleaved retry + failover between gemini-3.1-flash-lite and gemini-4-hydrogen on 503 UNAVAILABLE / timeout
      const response = await generateWithRetryAndFailover(
        (model) =>
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              thinkingConfig: {
                thinkingLevel:
                  model === 'gemini-4-hydrogen' ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL,
              },
              systemInstruction:
                'Você é um designer sênior de uniformes de futebol profissional e roteirista criativo de Reels/Shorts no Brasil. Crie conceitos realistas e narrativas sempre inéditas, sem repetir bordões de outros vídeos (além da pergunta inicial obrigatória) e sem jamais pedir like, curtida, inscrição ou para seguir — feche perguntando qual a próxima camisa fazer. Responda apenas no JSON estruturado em português do Brasil.',
              responseMimeType: 'application/json',
              responseSchema,
            },
          }),
        ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'],
        { rounds: 3, attemptTimeoutMs: 11_000 }
      );

      const raw = (response.text ?? '').trim();
      if (!raw) {
        res.status(502).json({ error: 'Resposta vazia ao gerar conceito.' });
        return;
      }

      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        parsed.narrativeStyle = archetype.id;
        parsed.narrationScript = ensureSignatureCatchphrase(parsed.narrationScript);
        const effectiveEdition = kitEdition || parsed.kitEdition || 'tradicional';
        if (parsed.palette && typeof parsed.palette === 'object') {
          parsed.palette.boardTint = effectiveEdition === 'all-white' ? '#E5E3DC' : '#ECEBE6';
        }
        // Hard statutory guardrail for Santa Cruz FC: black and red must NEVER directly touch on non-monochrome editions!
        if (
          club.id === 'santa-cruz' &&
          effectiveEdition !== 'all-black' &&
          effectiveEdition !== 'all-white'
        ) {
          parsed.palette = {
            ...(parsed.palette || {}),
            primary: '#F7F7F5',
            secondary: '#D3151B',
            accent: '#141417',
            trim: '#F7F7F5',
            collar: '#141417',
            boardTint: '#ECEBE6',
          };
          const safeSantaCruzPatterns = new Set([
            'santa-cruz-coral-hoops',
            'sao-paulo-tricolor-band',
            'solid-clean',
          ]);
          if (!safeSantaCruzPatterns.has(parsed.patternStyle)) {
            parsed.patternStyle = 'santa-cruz-coral-hoops';
          }
          parsed.panelStyle = 'clean-none';
          if (parsed.detailStyle === 'ornamental-side-tape' || parsed.detailStyle === 'side-chevrons') {
            parsed.detailStyle = 'none';
          }
        }
      }
      res.json({ concept: parsed });
    } catch (error: unknown) {
      console.error('[/api/concept] Error:', error);
      if (isQuotaRateLimitError(error)) {
        res.status(429).json({
          error:
            'Limite de requisições ou cota da sua chave GEMINI_API_KEY atingido (erro 429). Aguarde 1 minuto ou verifique a cota/faturamento da chave no Google AI Studio e clique em "Recriar IA" novamente.',
        });
        return;
      }
      if (isTransientDemandError(error)) {
        res.status(503).json({
          error:
            'Os servidores do Gemini estão temporariamente congestionados (erro 503). Aguarde alguns segundos e clique em "Recriar IA" novamente — você já pode editar o molde e exportar o vídeo normalmente.',
        });
        return;
      }
      const message =
        error instanceof Error ? error.message : 'Erro desconhecido ao gerar conceito com IA.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/script', async (req, res) => {
    try {
      const { club, concept, narrativeStyle, avoidStyles, previousScript, recentScripts } =
        req.body as {
        club?: {
          id: string;
          name: string;
          division: string;
          city: string;
          state: string;
          founded: number;
          nickname: string;
          mascot: string;
          iconicNumber: string;
        };
        concept?: {
          conceptTitle?: string;
          kitEdition?: string;
          templateId?: string;
          collarStyle?: string;
          panelStyle?: string;
          patternStyle?: string;
          detailStyle?: string;
          crestPosition?: string;
          crestColorMode?: string;
          chestWordmark?: string;
          backName?: string;
          backNumber?: string;
        };
        narrativeStyle?: string;
        avoidStyles?: string[];
        previousScript?: string;
        recentScripts?: string[];
      };

      if (!club || !club.name || !concept) {
        res.status(400).json({ error: 'Dados do clube e da camisa são obrigatórios.' });
        return;
      }

      const ai = getGeminiClient();
      const archetype = pickServerArchetype(narrativeStyle, avoidStyles);

      const templateDesc =
        concept.templateId && concept.templateId !== 'custom'
          ? TEMPLATE_LABELS_PT[concept.templateId] || concept.templateId
          : `${COLLAR_LABELS_PT[concept.collarStyle || ''] || 'gola esportiva'} com ${
              PANEL_LABELS_PT[concept.panelStyle || ''] || 'recortes laterais'
            }`;
      const patternDesc =
        PATTERN_LABELS_PT[concept.patternStyle || ''] || concept.patternStyle || 'base limpa';
      const crestDesc = `${
        concept.crestColorMode === 'all-black'
          ? 'escudo black-out'
          : concept.crestColorMode === 'all-white'
            ? 'escudo all-white'
            : concept.crestColorMode === 'gold'
              ? 'escudo dourado'
              : concept.crestColorMode === 'monochrome'
                ? 'escudo monocromático'
                : 'escudo oficial'
      } ${concept.crestPosition === 'center' ? 'centralizado no peito' : 'no lado esquerdo do peito'}`;

      const forbiddenExamples = [
        ...(previousScript ? [previousScript] : []),
        ...(Array.isArray(recentScripts) ? recentScripts : []),
      ]
        .filter((s, idx, arr) => typeof s === 'string' && s.trim() && arr.indexOf(s) === idx)
        .slice(0, 4);

      const prompt = `Escreva uma NOVA narrativa autêntica, enxuta (20 a 24 segundos) e em sincronia exata com o vídeo para esta camisa já montada no estúdio:

DADOS REAIS DO CLUBE:
- Clube: ${club.name} (${club.division})
- Cidade/Origem: ${club.city}, ${club.state}
- Fundação: ${club.founded}
- Apelido: ${club.nickname} · Mascote: ${club.mascot}

DETALHES EXATOS DA CAMISA QUE APARECEM NO VÍDEO:
- Nome do conceito: ${concept.conceptTitle || `Conceito ${club.name}`}
- Edição: ${concept.kitEdition || 'tradicional'}
- Estrutura/Molde desenhado no Ato 2: ${templateDesc}
- Padronagem/Visual pintado no Ato 3: ${patternDesc} (edição ${concept.kitEdition || 'tradicional'})
- Identidade aplicada no Ato 4: ${crestDesc}, nome "${concept.chestWordmark || club.name}" na frente e "${concept.backName || club.name}" número ${concept.backNumber || club.iconicNumber} nas costas.

ESTILO NARRATIVO OBRIGATÓRIO: "${archetype.label}" (${archetype.id})
- Tom de voz: ${archetype.voiceTone}
- Desenvolvimento após o bordão: ${archetype.openingIdea}
- Ideia de fechamento: ${archetype.closingIdea}

${VIDEO_TIMELINE_SYNC_RULES}
${
  forbiddenExamples.length > 0
    ? `\nROTEIROS ANTERIORES (mantenha o bordão inicial obrigatório, mas PROIBIDO repetir o desenvolvimento, frases ou perguntas abaixo — crie uma narrativa totalmente diferente após a pergunta inicial):\n${forbiddenExamples
        .map((s, idx) => `${idx + 1}. "${s.slice(0, 320)}"`)
        .join('\n')}`
    : ''
}

Crie também uma "socialCaption" original no mesmo estilo (sem hashtags, pois serão anexadas automaticamente, e SEM pedir like, curtida, inscrição ou para seguir — apenas pergunte qual a próxima camisa fazer) e "stageHighlights" curtos para os subtítulos da tela.`;

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          narrationScript: {
            type: Type.STRING,
            description:
              'Texto falado em PT-BR com 40 a 48 palavras no total (20–24s), começando com "Como seriam as camisas dos times se fossem feitas por mim?", sem clichês repetidos e sem pedir like/inscrição/seguir — encerrando apenas perguntando qual próxima camisa fazer.',
          },
          socialCaption: {
            type: Type.STRING,
            description:
              'Legenda envolvente e única para Instagram Reels, TikTok e YouTube Shorts, sem pedir like, inscrição ou seguir — fechando perguntando qual próxima camisa fazer.',
          },
          stageHighlights: {
            type: Type.OBJECT,
            properties: {
              hookHeadline: { type: Type.STRING },
              blueprintNote: { type: Type.STRING },
              blocksNote: { type: Type.STRING },
              futuristicNote: { type: Type.STRING },
              ctaNote: { type: Type.STRING },
            },
            required: ['hookHeadline', 'blueprintNote', 'blocksNote', 'futuristicNote', 'ctaNote'],
          },
        },
        required: ['narrationScript', 'socialCaption', 'stageHighlights'],
      };

      const response = await generateWithRetryAndFailover(
        (model) =>
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              thinkingConfig: {
                thinkingLevel:
                  model === 'gemini-4-hydrogen' ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL,
              },
              systemInstruction:
                'Você é um roteirista brasileiro especialista em vídeos curtos (Reels, TikTok, Shorts) sobre design de camisas de futebol. Cada vídeo precisa soar único, natural e sem repetir frases de vídeos anteriores (além do bordão de abertura). Nunca peça like, curtida, inscrição ou para seguir — encerre apenas perguntando qual a próxima camisa fazer. Responda apenas JSON em português do Brasil.',
              responseMimeType: 'application/json',
              responseSchema,
            },
          }),
        ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'],
        { rounds: 3, attemptTimeoutMs: 11_000 }
      );

      const raw = (response.text ?? '').trim();
      if (!raw) {
        res.status(502).json({ error: 'Resposta vazia ao gerar nova narrativa.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json({
        narrativeStyle: archetype.id,
        narrativeStyleLabel: archetype.label,
        narrationScript: ensureSignatureCatchphrase(parsed.narrationScript),
        socialCaption: parsed.socialCaption,
        stageHighlights: parsed.stageHighlights,
      });
    } catch (error: unknown) {
      console.error('[/api/script] Error:', error);
      if (isQuotaRateLimitError(error)) {
        res.status(429).json({
          error:
            'Limite de requisições ou cota da sua chave GEMINI_API_KEY atingido (erro 429). Aguarde 1 minuto ou verifique a cota da chave e clique em "Nova Narrativa IA" novamente.',
        });
        return;
      }
      if (isTransientDemandError(error)) {
        res.status(503).json({
          error:
            'Os servidores do Gemini estão temporariamente congestionados (erro 503). Aguarde alguns segundos e clique em "Nova Narrativa IA" novamente.',
        });
        return;
      }
      const message =
        error instanceof Error ? error.message : 'Erro desconhecido ao gerar nova narrativa.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/narrate', async (req, res) => {
    try {
      const { script, voiceName } = req.body as { script?: string; voiceName?: string };
      if (!script || !script.trim()) {
        res.status(400).json({ error: 'Texto da narração é obrigatório.' });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({ error: 'GEMINI_API_KEY não configurada no servidor.' });
        return;
      }

      const allowedVoices = ['Charon', 'Fenrir', 'Puck', 'Kore', 'Zephyr'] as const;
      type AllowedVoice = (typeof allowedVoices)[number];
      const selectedVoice: AllowedVoice = allowedVoices.includes(voiceName as AllowedVoice)
        ? (voiceName as AllowedVoice)
        : 'Charon';

      const voiceStyleDirections: Record<AllowedVoice, string> = {
        Charon:
          'Warm, charismatic Brazilian Portuguese male football design creator with a deep studio baritone voice, natural conversational rhythm for Instagram Reels and TikTok, expressive pauses, authentic Brazilian accent, zero robotic monotone',
        Fenrir:
          'Energetic, confident Brazilian Portuguese male sports creator with crisp studio condenser mic presence, dynamic engaging pace for short-form Reels and Shorts, authentic Brazilian pronunciation',
        Puck:
          'Friendly, upbeat young Brazilian Portuguese male streetwear designer talking naturally to followers on TikTok and Reels, relaxed conversational tone, expressive and clear',
        Kore:
          'Polished, warm Brazilian Portuguese female editorial narrator with smooth studio broadcast delivery, engaging storytelling cadence and crisp Brazilian diction',
        Zephyr:
          'Modern, smooth Brazilian Portuguese female content creator speaking naturally with clarity, charm, and steady pacing for Instagram Reels',
      };

      const ai = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const runTts = async (model: string, withSpeechMetadata: boolean) =>
        ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                withSpeechMetadata
                  ? {
                      text: script.trim(),
                      speechMetadata: {
                        style: voiceStyleDirections[selectedVoice],
                      },
                    }
                  : {
                      text: script.trim(),
                    },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice },
              },
            },
          },
        });

      const ttsModels = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];
      let response;
      try {
        response = await generateWithRetryAndFailover(
          (model) => runTts(model, true),
          ttsModels
        );
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (msg.includes('INVALID_ARGUMENT') || msg.includes('400')) {
          response = await generateWithRetryAndFailover(
            (model) => runTts(model, false),
            ttsModels
          );
        } else {
          throw firstErr;
        }
      }

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const rawBase64Audio = inlineData?.data;
      if (!rawBase64Audio) {
        res.status(502).json({ error: 'Não foi possível sintetizar o áudio da narração.' });
        return;
      }

      let finalAudioBuffer = Buffer.from(rawBase64Audio, 'base64');
      const inlineMime = (inlineData?.mimeType || '').toLowerCase();
      const hasRiffHeader =
        finalAudioBuffer.length >= 12 &&
        finalAudioBuffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        finalAudioBuffer.subarray(8, 12).toString('ascii') === 'WAVE';

      // Gemini TTS frequently returns raw 16-bit signed LE PCM (audio/L16;codec=pcm;rate=24000) without a WAV header.
      // Wrap it into a standard 44-byte RIFF/WAVE header so Web Audio API & OfflineAudioContext decode it cleanly everywhere.
      if (
        !hasRiffHeader &&
        !inlineMime.includes('mpeg') &&
        !inlineMime.includes('mp3') &&
        !inlineMime.includes('ogg') &&
        !inlineMime.includes('mp4')
      ) {
        const rateMatch = /rate=(\d+)/i.exec(inlineMime);
        const sampleRate = rateMatch ? Number.parseInt(rateMatch[1], 10) || 24000 : 24000;
        const numChannels = 1;
        const bitsPerSample = 16;
        const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
        const blockAlign = numChannels * (bitsPerSample / 8);
        const dataSize = finalAudioBuffer.length;
        const wavHeader = Buffer.alloc(44);
        wavHeader.write('RIFF', 0, 'ascii');
        wavHeader.writeUInt32LE(36 + dataSize, 4);
        wavHeader.write('WAVE', 8, 'ascii');
        wavHeader.write('fmt ', 12, 'ascii');
        wavHeader.writeUInt32LE(16, 16);
        wavHeader.writeUInt16LE(1, 20); // PCM
        wavHeader.writeUInt16LE(numChannels, 22);
        wavHeader.writeUInt32LE(sampleRate, 24);
        wavHeader.writeUInt32LE(byteRate, 28);
        wavHeader.writeUInt16LE(blockAlign, 32);
        wavHeader.writeUInt16LE(bitsPerSample, 34);
        wavHeader.write('data', 36, 'ascii');
        wavHeader.writeUInt32LE(dataSize, 40);
        finalAudioBuffer = Buffer.concat([wavHeader, finalAudioBuffer]);
      }

      res.json({
        audioBase64: finalAudioBuffer.toString('base64'),
        mimeType: 'audio/wav',
      });
    } catch (error: unknown) {
      console.error('[/api/narrate] Error:', error);
      if (isQuotaRateLimitError(error)) {
        res.status(429).json({
          error:
            'Limite de cota da sua chave GEMINI_API_KEY atingido para voz (erro 429). Aguarde 1 minuto ou verifique o plano da chave no Google AI Studio.',
        });
        return;
      }
      if (isTransientDemandError(error)) {
        res.status(503).json({
          error:
            'Os servidores de voz do Gemini estão temporariamente congestionados (erro 503). Tente novamente em alguns segundos.',
        });
        return;
      }
      const message =
        error instanceof Error ? error.message : 'Erro ao sintetizar narração em áudio.';
      res.status(500).json({ error: message });
    }
  });

  const distPath = path.resolve(__dirname, 'dist');
  const isCompiledServer = path.basename(process.argv[1] || '') === 'server.js';
  const useStaticDist =
    process.env.NODE_ENV === 'production' ||
    (isCompiledServer && fs.existsSync(path.join(distPath, 'index.html')));

  if (!useStaticDist) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Manto Lab server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
