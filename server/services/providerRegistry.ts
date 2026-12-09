import type { ProviderInfo } from '../../shared/types.ts';
import { isJamendoConfigured } from '../providers/audio/jamendo.ts';
import { isSoundCloudConfigured } from '../providers/audio/soundcloud.ts';
import { isSpotifyConfigured } from '../providers/audio/spotify.ts';
import { isPexelsConfigured } from '../providers/video/pexels.ts';
import { isPixabayConfigured } from '../providers/video/pixabay.ts';
import { isYouTubeConfigured } from '../providers/video/youtube.ts';

export function getProviderRegistry(): ProviderInfo[] {
  return [
    {
      id: 'internet_archive',
      name: 'Internet Archive',
      mediaTypes: ['audio', 'video'],
      supportsOfficialDownload: true,
      requiresApiKey: false,
      configured: true,
      envVars: [],
      description: 'Acervo aberto com milhões de músicas, gravações ao vivo e vídeos em domínio público ou Creative Commons.',
      docsUrl: 'https://archive.org/developers/',
      policySummary: 'Download oficial direto autorizado nos formatos originais do acervo.',
    },
    {
      id: 'jamendo',
      name: 'Jamendo',
      mediaTypes: ['audio'],
      supportsOfficialDownload: true,
      requiresApiKey: true,
      configured: isJamendoConfigured(),
      envVars: ['JAMENDO_CLIENT_ID'],
      description: 'Catálogo independente de músicas licenciadas em Creative Commons com streaming e download oficial.',
      docsUrl: 'https://developer.jamendo.com/',
      policySummary: 'Download exibido somente quando a faixa possui permissão oficial (audiodownload_allowed).',
    },
    {
      id: 'pexels',
      name: 'Pexels',
      mediaTypes: ['video'],
      supportsOfficialDownload: true,
      requiresApiKey: true,
      configured: isPexelsConfigured(),
      envVars: ['PEXELS_API_KEY'],
      description: 'Biblioteca gratuita de vídeos em alta definição com resoluções reais disponibilizadas pela API oficial.',
      docsUrl: 'https://www.pexels.com/api/',
      policySummary: 'Download oficial direto nos arquivos MP4 fornecidos pela plataforma.',
    },
    {
      id: 'pixabay',
      name: 'Pixabay',
      mediaTypes: ['video'],
      supportsOfficialDownload: true,
      requiresApiKey: true,
      configured: isPixabayConfigured(),
      envVars: ['PIXABAY_API_KEY'],
      description: 'Vídeos livres de royalties com múltiplas resoluções reais e tamanhos informados pela API.',
      docsUrl: 'https://pixabay.com/api/docs/',
      policySummary: 'Download oficial direto sob a Licença Pixabay.',
    },
    {
      id: 'soundcloud',
      name: 'SoundCloud',
      mediaTypes: ['audio'],
      supportsOfficialDownload: false,
      requiresApiKey: true,
      configured: isSoundCloudConfigured(),
      envVars: ['SOUNDCLOUD_ACCESS_TOKEN', 'SOUNDCLOUD_CLIENT_ID'],
      description: 'Descoberta de faixas e análise de links via oEmbed oficial; download apenas quando expressamente liberado.',
      docsUrl: 'https://developers.soundcloud.com/',
      policySummary: 'Análise de link ativa via oEmbed; busca requer token oficial. Nunca extrai faixas protegidas.',
    },
    {
      id: 'youtube',
      name: 'YouTube',
      mediaTypes: ['video'],
      supportsOfficialDownload: false,
      requiresApiKey: true,
      configured: isYouTubeConfigured(),
      envVars: ['YOUTUBE_API_KEY'],
      description: 'Consulta, descoberta e reprodução oficial incorporada via YouTube Data API v3 e oEmbed.',
      docsUrl: 'https://developers.google.com/youtube/v3',
      policySummary: 'Somente consulta e player oficial incorporado. Sem extração de arquivos protegidos.',
    },
    {
      id: 'spotify',
      name: 'Spotify',
      mediaTypes: ['audio'],
      supportsOfficialDownload: false,
      requiresApiKey: true,
      configured: isSpotifyConfigured(),
      envVars: ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET'],
      description: 'Descoberta de músicas, artistas e prévias oficiais via Spotify Web API e oEmbed.',
      docsUrl: 'https://developer.spotify.com/documentation/web-api',
      policySummary: 'Somente descoberta e prévia oficial. Conteúdo protegido por DRM não é baixado.',
    },
  ];
}
