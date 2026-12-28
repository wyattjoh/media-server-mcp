import type { SortOptions } from "./shared-types.ts";

// Sonarr series filter options
export interface SonarrSeriesFilters {
  title?: string | undefined;
  genres?: string[] | undefined;
  yearFrom?: number | undefined;
  yearTo?: number | undefined;
  monitored?: boolean | undefined;
  network?: string | undefined;
  seriesType?: string | undefined;
  qualityProfileId?: number | undefined;
  tags?: number[] | undefined;
  status?: string | undefined;
  imdbId?: string | undefined;
  tmdbId?: number | undefined;
}

// Sonarr series sort fields
export type SonarrSeriesSortField =
  | "title"
  | "year"
  | "added"
  | "sizeOnDisk"
  | "qualityProfileId"
  | "runtime"
  | "episodeCount";

// Sonarr series sort options
export type SonarrSeriesSortOptions = SortOptions<SonarrSeriesSortField>;

export interface SonarrSeries {
  id?: number;
  title: string;
  alternateTitles?: Array<{
    title: string;
    sourceType: string;
    sourceId: number;
    language: {
      id: number;
      name: string;
    };
  }>;
  sortTitle?: string;
  status: string;
  ended: boolean;
  profileName?: string;
  overview?: string;
  nextAiring?: string;
  previousAiring?: string;
  network?: string;
  airTime?: string;
  images?: Array<{
    coverType: string;
    url: string;
    remoteUrl?: string;
  }>;
  originalLanguage?: {
    id: number;
    name: string;
  };
  remotePoster?: string;
  seasons?: Array<{
    seasonNumber: number;
    monitored: boolean;
    statistics?: {
      episodeFileCount: number;
      episodeCount: number;
      totalEpisodeCount: number;
      sizeOnDisk: number;
      releaseGroups: string[];
      percentOfEpisodes: number;
    };
  }>;
  year: number;
  path: string;
  qualityProfileId: number;
  languageProfileId?: number;
  seasonFolder: boolean;
  monitored: boolean;
  useSceneNumbering: boolean;
  runtime: number;
  tvdbId: number;
  tvRageId?: number;
  tvMazeId?: number;
  imdbId?: string;
  tmdbId?: number;
  titleSlug?: string;
  rootFolderPath?: string;
  folder?: string;
  certification?: string;
  genres?: string[];
  tags?: number[];
  added?: string;
  seriesType: string;
  cleanTitle?: string;
  ratings?: {
    votes: number;
    value: number;
    type: string;
  };
  statistics?: {
    seasonCount: number;
    episodeFileCount: number;
    episodeCount: number;
    totalEpisodeCount: number;
    sizeOnDisk: number;
    releaseGroups: string[];
    percentOfEpisodes: number;
  };
}

export interface SonarrEpisode {
  id?: number;
  seriesId: number;
  episodeFileId?: number;
  seasonNumber: number;
  episodeNumber: number;
  title?: string;
  airDate?: string;
  airDateUtc?: string;
  runtime?: number;
  overview?: string;
  hasFile: boolean;
  monitored: boolean;
  absoluteEpisodeNumber?: number;
  sceneAbsoluteEpisodeNumber?: number;
  sceneEpisodeNumber?: number;
  sceneSeasonNumber?: number;
  unverifiedSceneNumbering: boolean;
  ratings?: {
    votes: number;
    value: number;
    type: string;
  };
  images?: Array<{
    coverType: string;
    url: string;
    remoteUrl?: string;
  }>;
  episodeFile?: {
    id: number;
    seriesId: number;
    seasonNumber: number;
    relativePath: string;
    path: string;
    size: number;
    dateAdded: string;
    sceneName?: string;
    releaseGroup?: string;
    quality: {
      quality: {
        id: number;
        name: string;
        source: string;
        resolution: number;
      };
      revision: {
        version: number;
        real: number;
        isRepack: boolean;
      };
    };
    indexerFlags: number;
    mediaInfo?: {
      containerFormat?: string;
      videoFormat?: string;
      videoCodecID?: string;
      videoCodecLibrary?: string;
      videoBitrate?: number;
      videoBitDepth?: number;
      videoMultiViewCount?: number;
      videoColourPrimaries?: string;
      videoTransferCharacteristics?: string;
      width?: number;
      height?: number;
      audioFormat?: string;
      audioCodecID?: string;
      audioCodecLibrary?: string;
      audioAdditionalFeatures?: string;
      audioBitrate?: number;
      runTime?: string;
      audioStreamCount?: number;
      audioChannels?: number;
      audioChannelPositions?: string;
      audioChannelPositionsText?: string;
      audioProfile?: string;
      videoFps?: number;
      audioLanguages?: string;
      subtitles?: string;
      scanType?: string;
      schemaRevision?: number;
    };
    originalFilePath?: string;
    qualityCutoffNotMet: boolean;
    languages?: Array<{
      id: number;
      name: string;
    }>;
    customFormats?: Array<{
      id: number;
      name: string;
    }>;
  };
  grabbed?: boolean;
}

export interface SonarrQualityProfile {
  id: number;
  name: string;
  upgradeAllowed: boolean;
  cutoff: number;
  items: Array<{
    id?: number;
    name?: string;
    quality?: {
      id: number;
      name: string;
      source: string;
      resolution: number;
    };
    items?: Array<{
      quality: {
        id: number;
        name: string;
        source: string;
        resolution: number;
      };
      allowed: boolean;
    }>;
    allowed: boolean;
  }>;
  minFormatScore: number;
  cutoffFormatScore: number;
  formatItems: Array<{
    format: {
      id: number;
      name: string;
      includeCustomFormatWhenRenaming: boolean;
      specifications: Array<{
        name: string;
        implementation: string;
        implementationName: string;
        infoLink?: string;
        negate: boolean;
        required: boolean;
        fields: Array<{
          order: number;
          name: string;
          label: string;
          value: string | number | boolean;
          type: string;
          advanced: boolean;
        }>;
      }>;
    };
    score: number;
  }>;
  language: {
    id: number;
    name: string;
  };
}

export interface SonarrQueueItem {
  seriesId: number;
  episodeId: number;
  languages: Array<{
    id: number;
    name: string;
  }>;
  quality: {
    quality: {
      id: number;
      name: string;
      source: string;
      resolution: number;
    };
    revision: {
      version: number;
      real: number;
      isRepack: boolean;
    };
  };
  customFormats: Array<{
    id: number;
    name: string;
  }>;
  size: number;
  title: string;
  sizeleft: number;
  timeleft?: string;
  estimatedCompletionTime?: string;
  status: string;
  trackedDownloadStatus: string;
  trackedDownloadState: string;
  statusMessages: Array<{
    title: string;
    messages: string[];
  }>;
  errorMessage?: string;
  downloadId: string;
  protocol: string;
  downloadClient: string;
  indexer: string;
  outputPath?: string;
  episode: {
    id: number;
    episodeNumber: number;
    seasonNumber: number;
    title: string;
    airDate?: string;
    airDateUtc?: string;
    runtime?: number;
    overview?: string;
    seriesId: number;
    monitored: boolean;
    absoluteEpisodeNumber?: number;
    sceneAbsoluteEpisodeNumber?: number;
    sceneEpisodeNumber?: number;
    sceneSeasonNumber?: number;
    hasFile: boolean;
    unverifiedSceneNumbering: boolean;
  };
  series: {
    id: number;
    title: string;
    sortTitle?: string;
    status: string;
    ended: boolean;
    overview?: string;
    network?: string;
    airTime?: string;
    images?: Array<{
      coverType: string;
      url: string;
      remoteUrl?: string;
    }>;
    year: number;
    path: string;
    qualityProfileId: number;
    languageProfileId?: number;
    seasonFolder: boolean;
    monitored: boolean;
    useSceneNumbering: boolean;
    runtime: number;
    tvdbId: number;
    tvRageId?: number;
    tvMazeId?: number;
    imdbId?: string;
    tmdbId?: number;
    titleSlug?: string;
    certification?: string;
    genres?: string[];
    tags?: number[];
    added?: string;
    seriesType: string;
    cleanTitle?: string;
  };
  id: number;
}

export interface SonarrSearchResult {
  title: string;
  sortTitle?: string;
  status: string;
  ended: boolean;
  overview?: string;
  network?: string;
  airTime?: string;
  images?: Array<{
    coverType: string;
    url: string;
    remoteUrl?: string;
  }>;
  remotePoster?: string;
  seasons?: Array<{
    seasonNumber: number;
    monitored: boolean;
  }>;
  year: number;
  qualityProfileId?: number;
  languageProfileId?: number;
  seasonFolder?: boolean;
  monitored?: boolean;
  useSceneNumbering?: boolean;
  runtime: number;
  tvdbId: number;
  tvRageId?: number;
  tvMazeId?: number;
  imdbId?: string;
  titleSlug?: string;
  folder?: string;
  certification?: string;
  genres?: string[];
  tags?: number[];
  seriesType: string;
  cleanTitle?: string;
  ratings?: {
    votes: number;
    value: number;
    type: string;
  };
  statistics?: {
    seasonCount: number;
    episodeFileCount: number;
    episodeCount: number;
    totalEpisodeCount: number;
    sizeOnDisk: number;
    releaseGroups: string[];
    percentOfEpisodes: number;
  };
}

// Release title as parsed by Sonarr
export interface SonarrParsedEpisodeInfo {
  releaseTitle?: string;
  seriesTitle?: string;
  seriesTitleInfo?: {
    title?: string;
    titleWithoutYear?: string;
    year: number;
    allTitles?: string[];
  };
  quality: {
    quality: {
      id: number;
      name: string;
      source: string;
      resolution: number;
    };
    revision: {
      version: number;
      real: number;
      isRepack: boolean;
    };
  };
  seasonNumbers: number[];
  // -1 when no season number was parsed
  seasonNumber: number;
  episodeNumbers: number[];
  absoluteEpisodeNumbers: number[];
  specialAbsoluteEpisodeNumbers: number[];
  airDate?: string;
  languages: Array<{ id: number; name: string }>;
  fullSeason: boolean;
  isPartialSeason: boolean;
  isMultiSeason: boolean;
  isSeasonExtra: boolean;
  isSplitEpisode: boolean;
  isMiniSeries: boolean;
  special: boolean;
  releaseGroup?: string;
  releaseHash?: string;
  seasonPart: number;
  releaseTokens?: string;
  dailyPart?: number;
  isDaily: boolean;
  isAbsoluteNumbering: boolean;
  isPossibleSpecialEpisode: boolean;
  isPossibleSceneSeasonSpecial: boolean;
  releaseType:
    | "unknown"
    | "singleEpisode"
    | "multiEpisode"
    | "seasonPack"
    | "multiSeasonPack";
}

// Result of GET /parse. Sonarr omits null fields.
export interface SonarrParseResult {
  id: number;
  title: string;
  // Absent when the title cannot be parsed
  parsedEpisodeInfo?: SonarrParsedEpisodeInfo;
  // Absent when no series in the library matches
  series?: SonarrSeries;
  episodes?: SonarrEpisode[];
  languages?: Array<{ id: number; name: string }>;
  customFormats?: Array<{ id: number; name: string }>;
  customFormatScore: number;
}

export interface SonarrCalendarItem {
  seriesId: number;
  episodeFileId?: number;
  seasonNumber: number;
  episodeNumber: number;
  title?: string;
  airDate?: string;
  airDateUtc?: string;
  runtime?: number;
  overview?: string;
  hasFile: boolean;
  monitored: boolean;
  absoluteEpisodeNumber?: number;
  sceneAbsoluteEpisodeNumber?: number;
  sceneEpisodeNumber?: number;
  sceneSeasonNumber?: number;
  unverifiedSceneNumbering: boolean;
  series?: SonarrSeries;
  id: number;
}

export interface SonarrSystemStatus {
  version: string;
  buildTime: string;
  isDebug: boolean;
  isProduction: boolean;
  isAdmin: boolean;
  isUserInteractive: boolean;
  startupPath: string;
  appData: string;
  osName: string;
  osVersion: string;
  isNetCore: boolean;
  isLinux: boolean;
  isOsx: boolean;
  isWindows: boolean;
  mode: string;
  branch: string;
  authentication: string;
  sqliteVersion: string;
  migrationVersion: number;
  urlBase?: string;
  runtimeVersion: string;
  runtimeName: string;
  startTime: string;
  packageVersion: string;
  packageAuthor: string;
  packageUpdateMechanism: string;
}

export interface SonarrHealth {
  source: string;
  type: string;
  message: string;
  wikiUrl?: string;
}

export interface SonarrRootFolder {
  id: number;
  path: string;
  accessible: boolean;
  freeSpace: number;
  unmappedFolders: Array<{
    name: string;
    path: string;
  }>;
}

export interface SonarrQueueResponse {
  page: number;
  pageSize: number;
  sortKey: string;
  sortDirection: string;
  totalRecords: number;
  records: SonarrQueueItem[];
}

export interface SonarrPaginatedApiResponse<T> {
  page: number;
  pageSize: number;
  sortKey: string;
  sortDirection: string;
  totalRecords: number;
  records: T[];
}

export interface SonarrHistoryRecord {
  id: number;
  episodeId: number;
  seriesId: number;
  sourceTitle: string;
  languages: Array<{ id: number; name: string }>;
  quality: {
    quality: { id: number; name: string; source: string; resolution: number };
    revision: { version: number; real: number; isRepack: boolean };
  };
  customFormats: Array<{ id: number; name: string }>;
  qualityCutoffNotMet: boolean;
  date: string;
  downloadId?: string;
  eventType: string;
  data: Record<string, string>;
  episode?: SonarrEpisode;
  series?: SonarrSeries;
}

export interface SonarrAddSeriesOptions {
  title: string;
  qualityProfileId: number;
  languageProfileId: number | undefined;
  monitored: boolean | undefined;
  tvdbId: number;
  rootFolderPath: string;
  seasonFolder: boolean | undefined;
  seriesType: "standard" | "daily" | "anime" | undefined;
  tags: number[] | undefined;
  seasons:
    | Array<{
      seasonNumber: number;
      monitored: boolean;
    }>
    | undefined;
  addOptions: {
    ignoreEpisodesWithFiles: boolean | undefined;
    ignoreEpisodesWithoutFiles: boolean | undefined;
    searchForMissingEpisodes: boolean | undefined;
  } | undefined;
}

export interface SonarrRelease {
  guid: string;
  quality: {
    quality: { id: number; name: string; source: string; resolution: number };
    revision: { version: number; real: number; isRepack: boolean };
  };
  customFormats: Array<{ id: number; name: string }>;
  customFormatScore: number;
  qualityWeight: number;
  age: number;
  ageHours: number;
  ageMinutes: number;
  size: number;
  indexerId: number;
  indexer: string;
  releaseGroup?: string;
  releaseHash?: string;
  title: string;
  fullSeason: boolean;
  sceneSource: boolean;
  seasonNumber: number;
  languages: Array<{ id: number; name: string }>;
  approved: boolean;
  temporarilyRejected: boolean;
  rejected: boolean;
  rejections: Array<{ reason: string; type: string }>;
  publishDate: string;
  commentUrl?: string;
  downloadUrl?: string;
  infoUrl?: string;
  downloadAllowed: boolean;
  releaseWeight: number;
  seeders?: number;
  leechers?: number;
  protocol: string;
  indexerFlags: number;
  seriesId?: number;
  episodeId?: number;
  episodeIds?: number[];
}

export interface SonarrFileQuality {
  quality: {
    id: number;
    name?: string;
    source: string;
    resolution: number;
  };
  revision: {
    version: number;
    real: number;
    isRepack: boolean;
  };
}

export interface SonarrEpisodeFileMediaInfo {
  id?: number;
  audioBitrate: number;
  audioChannels: number;
  audioCodec?: string;
  audioLanguages?: string;
  audioStreamCount: number;
  videoBitDepth: number;
  videoBitrate: number;
  videoCodec?: string;
  videoFps: number;
  videoDynamicRange?: string;
  videoDynamicRangeType?: string;
  resolution?: string;
  runTime?: string;
  scanType?: string;
  subtitles?: string;
}

export interface SonarrEpisodeFile {
  id: number;
  seriesId: number;
  seasonNumber: number;
  relativePath?: string;
  path?: string;
  size: number;
  dateAdded: string;
  sceneName?: string;
  releaseGroup?: string;
  languages?: Array<{ id: number; name?: string }>;
  quality: SonarrFileQuality;
  customFormats?: Array<{ id: number; name?: string }>;
  customFormatScore: number;
  indexerFlags?: number;
  releaseType?:
    | "unknown"
    | "singleEpisode"
    | "multiEpisode"
    | "seasonPack"
    | "multiSeasonPack";
  mediaInfo?: SonarrEpisodeFileMediaInfo;
  qualityCutoffNotMet: boolean;
}
