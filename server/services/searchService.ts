import type {
  DiscoverResponse,
  MediaFilter,
  MediaItem,
  ProviderId,
  ProviderNotice,
  SearchResponse,
} from '../../shared/types.ts';
import { searchInternetArchiveAudio } from '../providers/audio/internetArchiveAudio.ts';
import { searchJamendo, isJamendoConfigured } from '../providers/audio/jamendo.ts';
import { searchSoundCloud } from '../providers/audio/soundcloud.ts';
import { searchSpotify } from '../providers/audio/spotify.ts';
import { searchInternetArchiveVideo } from '../providers/video/internetArchiveVideo.ts';
import { searchPexelsVideos, isPexelsConfigured } from '../providers/video/pexels.ts';
import { searchPixabayVideos, isPixabayConfigured } from '../providers/video/pixabay.ts';
import { searchYouTube } from '../providers/video/youtube.ts';

interface SearchTaskResult {
  items: MediaItem[];
  notice: ProviderNotice;
}

function mergeNotices(notices: ProviderNotice[]): ProviderNotice[] {
  const map = new Map<ProviderId, ProviderNotice>();
  for (const notice of notices) {
    const existing = map.get(notice.provider);
    if (!existing) {
      map.set(notice.provider, { ...notice });
    } else {
      existing.resultCount += notice.resultCount;
      if (existing.status === 'ok' || notice.status === 'ok') {
        existing.status = 'ok';
      }
      if (!existing.message && notice.message) {
        existing.message = notice.message;
      }
    }
  }
  return Array.from(map.values());
}

function interleaveByProvider(groups: MediaItem[][]): MediaItem[] {
  const nonEmpty = groups.filter((g) => g.length > 0);
  const result: MediaItem[] = [];
  const maxLen = Math.max(0, ...nonEmpty.map((g) => g.length));
  for (let i = 0; i < maxLen; i += 1) {
    for (const group of nonEmpty) {
      if (group[i]) result.push(group[i]);
    }
  }
  return result;
}

export async function runMultimediaSearch(params: {
  query: string;
  type: MediaFilter;
  sources: ProviderId[];
  limitPerProvider?: number;
}): Promise<SearchResponse> {
  const query = params.query.trim().slice(0, 150);
  const type = params.type;
  const limit = Math.min(Math.max(params.limitPerProvider ?? 6, 1), 15);
  const includeAudio = type === 'all' || type === 'audio';
  const includeVideo = type === 'all' || type === 'video';

  const tasks: Array<Promise<SearchTaskResult>> = [];
  const staticNotices: ProviderNotice[] = [];

  for (const source of params.sources) {
    switch (source) {
      case 'internet_archive': {
        const splitLimit = includeAudio && includeVideo ? Math.max(3, Math.ceil(limit / 2)) : limit;
        if (includeAudio) tasks.push(searchInternetArchiveAudio(query, splitLimit));
        if (includeVideo) tasks.push(searchInternetArchiveVideo(query, splitLimit));
        break;
      }
      case 'jamendo': {
        if (includeAudio) {
          tasks.push(searchJamendo(query, limit));
        } else {
          staticNotices.push({
            provider: 'jamendo',
            providerLabel: 'Jamendo',
            status: 'unsupported_type',
            resultCount: 0,
            message: 'Jamendo oferece apenas faixas de áudio.',
          });
        }
        break;
      }
      case 'pexels': {
        if (includeVideo) {
          tasks.push(searchPexelsVideos(query, limit));
        } else {
          staticNotices.push({
            provider: 'pexels',
            providerLabel: 'Pexels',
            status: 'unsupported_type',
            resultCount: 0,
            message: 'Pexels oferece apenas vídeos.',
          });
        }
        break;
      }
      case 'pixabay': {
        if (includeVideo) {
          tasks.push(searchPixabayVideos(query, limit));
        } else {
          staticNotices.push({
            provider: 'pixabay',
            providerLabel: 'Pixabay',
            status: 'unsupported_type',
            resultCount: 0,
            message: 'Pixabay está integrado para catálogo de vídeos.',
          });
        }
        break;
      }
      case 'soundcloud': {
        if (includeAudio) {
          tasks.push(searchSoundCloud(query, limit));
        } else {
          staticNotices.push({
            provider: 'soundcloud',
            providerLabel: 'SoundCloud',
            status: 'unsupported_type',
            resultCount: 0,
            message: 'SoundCloud oferece apenas áudio.',
          });
        }
        break;
      }
      case 'youtube': {
        if (includeVideo) {
          tasks.push(searchYouTube(query, limit));
        } else {
          staticNotices.push({
            provider: 'youtube',
            providerLabel: 'YouTube',
            status: 'unsupported_type',
            resultCount: 0,
            message: 'YouTube oferece apenas vídeos para descoberta.',
          });
        }
        break;
      }
      case 'spotify': {
        if (includeAudio) {
          tasks.push(searchSpotify(query, limit));
        } else {
          staticNotices.push({
            provider: 'spotify',
            providerLabel: 'Spotify',
            status: 'unsupported_type',
            resultCount: 0,
            message: 'Spotify oferece apenas faixas de áudio para descoberta.',
          });
        }
        break;
      }
    }
  }

  const settled = await Promise.all(tasks);
  const groups = settled.map((r) => r.items);
  const notices = mergeNotices([...settled.map((r) => r.notice), ...staticNotices]);

  return {
    query,
    type,
    items: interleaveByProvider(groups),
    providers: notices,
    searchedAt: new Date().toISOString(),
  };
}

export async function runDiscoverFeed(type: MediaFilter = 'all'): Promise<DiscoverResponse> {
  const includeAudio = type === 'all' || type === 'audio';
  const includeVideo = type === 'all' || type === 'video';

  const tasks: Array<Promise<SearchTaskResult>> = [];

  if (includeAudio) {
    tasks.push(searchInternetArchiveAudio('', 6));
    if (isJamendoConfigured()) {
      tasks.push(searchJamendo('', 4));
    }
  }

  if (includeVideo) {
    tasks.push(searchInternetArchiveVideo('', 4));
    if (isPexelsConfigured()) {
      tasks.push(searchPexelsVideos('', 4));
    }
    if (isPixabayConfigured()) {
      tasks.push(searchPixabayVideos('', 4));
    }
  }

  const settled = await Promise.all(tasks);
  const items = interleaveByProvider(settled.map((r) => r.items));
  const providers = mergeNotices(settled.map((r) => r.notice));

  return {
    type,
    items,
    providers,
    fetchedAt: new Date().toISOString(),
  };
}
