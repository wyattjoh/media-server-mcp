import type { SortOptions } from "./shared-types.ts";

// Radarr movie filter options
export interface RadarrMovieFilters {
  title?: string | undefined;
  genres?: string[] | undefined;
  yearFrom?: number | undefined;
  yearTo?: number | undefined;
  monitored?: boolean | undefined;
  hasFile?: boolean | undefined;
  qualityProfileId?: number | undefined;
  tags?: number[] | undefined;
  minimumAvailability?: string | undefined;
  imdbId?: string | undefined;
  tmdbId?: number | undefined;
}

// Radarr movie sort fields
export type RadarrMovieSortField =
  | "title"
  | "year"
  | "added"
  | "sizeOnDisk"
  | "qualityProfileId"
  | "runtime";

// Radarr movie sort options
export type RadarrMovieSortOptions = SortOptions<RadarrMovieSortField>;

export interface RadarrMovie {
  id?: number;
  title: string;
  originalTitle?: string;
  alternateTitles?: Array<{
    sourceType: string;
    movieId: number;
    title: string;
    sourceId: number;
    votes: number;
    voteCount: number;
    language: {
      id: number;
      name: string;
    };
  }>;
  secondaryYearSourceId?: number;
  sortTitle?: string;
  sizeOnDisk?: number;
  status: string;
  overview?: string;
  inCinemas?: string;
  physicalRelease?: string;
  digitalRelease?: string;
  images?: Array<{
    coverType: string;
    url: string;
    remoteUrl: string;
  }>;
  website?: string;
  year: number;
  hasFile: boolean;
  youTubeTrailerId?: string;
  studio?: string;
  path: string;
  qualityProfileId: number;
  monitored: boolean;
  minimumAvailability: string;
  isAvailable: boolean;
  folderName?: string;
  runtime: number;
  cleanTitle?: string;
  imdbId?: string;
  tmdbId: number;
  titleSlug?: string;
  certification?: string;
  genres?: string[];
  tags?: number[];
  added?: string;
  ratings?: {
    votes: number;
    value: number;
    type: string;
  };
  movieFile?: {
    id: number;
    movieId: number;
    relativePath: string;
    path: string;
    size: number;
    dateAdded: string;
    sceneName?: string;
    indexerFlags: number;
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
    releaseGroup?: string;
    edition?: string;
    languages?: Array<{
      id: number;
      name: string;
    }>;
    customFormats?: Array<{
      id: number;
      name: string;
    }>;
  };
  collection?: {
    name: string;
    tmdbId: number;
    images: Array<{
      coverType: string;
      url: string;
      remoteUrl?: string;
    }>;
  };
}

export interface RadarrQualityProfile {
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

export interface RadarrQueueItem {
  movieId: number;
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
  id: number;
}

export interface RadarrQueueResponse {
  page: number;
  pageSize: number;
  sortKey: string;
  sortDirection: string;
  totalRecords: number;
  records: RadarrQueueItem[];
}

export interface RadarrSearchResult {
  title: string;
  originalTitle?: string;
  alternateTitles?: Array<{
    sourceType: string;
    movieId: number;
    title: string;
    sourceId: number;
    votes: number;
    voteCount: number;
    language: {
      id: number;
      name: string;
    };
  }>;
  secondaryYearSourceId?: number;
  sortTitle?: string;
  sizeOnDisk?: number;
  status: string;
  overview?: string;
  inCinemas?: string;
  physicalRelease?: string;
  digitalRelease?: string;
  images?: Array<{
    coverType: string;
    url: string;
    remoteUrl?: string;
  }>;
  website?: string;
  year: number;
  hasFile: boolean;
  youTubeTrailerId?: string;
  studio?: string;
  path?: string;
  qualityProfileId?: number;
  monitored?: boolean;
  minimumAvailability?: string;
  isAvailable: boolean;
  folderName?: string;
  runtime: number;
  cleanTitle?: string;
  imdbId?: string;
  tmdbId: number;
  titleSlug?: string;
  certification?: string;
  genres?: string[];
  tags?: number[];
  added?: string;
  ratings?: {
    votes: number;
    value: number;
    type: string;
  };
  remotePoster?: string;
  folder?: string;
}

// Release title as parsed by Radarr
export interface RadarrParsedMovieInfo {
  movieTitles: string[];
  movieTitle?: string;
  primaryMovieTitle?: string;
  originalTitle?: string;
  releaseTitle?: string;
  simpleReleaseTitle?: string;
  quality: {
    quality: {
      id: number;
      name: string;
      source: string;
      resolution: number;
      modifier: string;
    };
    revision: {
      version: number;
      real: number;
      isRepack: boolean;
    };
  };
  languages: Array<{ id: number; name: string }>;
  releaseGroup?: string;
  releaseHash?: string;
  edition?: string;
  year: number;
  imdbId?: string;
  tmdbId: number;
  hardcodedSubs?: string;
}

// Result of GET /parse. Radarr omits null fields.
export interface RadarrParseResult {
  id: number;
  title: string;
  // Absent when the title cannot be parsed
  parsedMovieInfo?: RadarrParsedMovieInfo;
  // Absent when no movie in the library matches
  movie?: RadarrMovie;
  languages?: Array<{ id: number; name: string }>;
  customFormats?: Array<{ id: number; name: string }>;
  customFormatScore: number;
}

export interface RadarrSystemStatus {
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

export interface RadarrHealth {
  source: string;
  type: string;
  message: string;
  wikiUrl?: string;
}

export interface RadarrRootFolder {
  id: number;
  path: string;
  accessible: boolean;
  freeSpace: number;
  unmappedFolders: Array<{
    name: string;
    path: string;
  }>;
}

export interface RadarrPaginatedApiResponse<T> {
  page: number;
  pageSize: number;
  sortKey: string;
  sortDirection: string;
  totalRecords: number;
  records: T[];
}

export interface RadarrCalendarMovie {
  id: number;
  title: string;
  sortTitle?: string;
  sizeOnDisk?: number;
  status: string;
  overview?: string;
  inCinemas?: string;
  physicalRelease?: string;
  digitalRelease?: string;
  year: number;
  hasFile: boolean;
  path: string;
  qualityProfileId: number;
  monitored: boolean;
  minimumAvailability: string;
  isAvailable: boolean;
  runtime: number;
  imdbId?: string;
  tmdbId: number;
  genres?: string[];
  tags?: number[];
  added?: string;
}

export interface RadarrRelease {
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
  sceneSource: boolean;
  movieTitles: string[];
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
  movieId: number;
}

export interface RadarrAddMovieOptions {
  title: string;
  qualityProfileId: number;
  minimumAvailability: "tba" | "announced" | "inCinemas" | "released" | "preDB";
  monitored: boolean | undefined;
  tmdbId: number;
  year: number;
  rootFolderPath: string;
  tags: number[] | undefined;
  searchForMovie: boolean | undefined;
}

export interface RadarrHistoryRecord {
  id: number;
  movieId: number;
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
  movie?: RadarrMovie;
}

export interface RadarrFileQuality {
  quality: {
    id: number;
    name?: string;
    source: string;
    resolution: number;
    modifier: string;
  };
  revision: {
    version: number;
    real: number;
    isRepack: boolean;
  };
}

export interface RadarrMovieFileMediaInfo {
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
  audioStreams?: Array<{
    language?: string;
    codec?: string;
    profile?: string;
    bitrate: number;
    channels: number;
    channelPositions?: string;
    title?: string;
  }>;
  subtitleStreams?: Array<{
    language?: string;
    format?: string;
    title?: string;
    forced?: boolean;
    hearingImpaired?: boolean;
  }>;
}

export interface RadarrMovieFile {
  id: number;
  movieId: number;
  relativePath?: string;
  path?: string;
  size: number;
  dateAdded: string;
  sceneName?: string;
  releaseGroup?: string;
  edition?: string;
  languages?: Array<{ id: number; name?: string }>;
  quality: RadarrFileQuality;
  customFormats?: Array<{ id: number; name?: string }>;
  customFormatScore?: number;
  indexerFlags?: number;
  mediaInfo?: RadarrMovieFileMediaInfo;
  originalFilePath?: string;
  qualityCutoffNotMet: boolean;
}
