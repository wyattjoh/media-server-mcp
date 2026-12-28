import { getLogger } from "@logtape/logtape";
import type {
  SonarrAddSeriesOptions,
  SonarrCalendarItem,
  SonarrEpisode,
  SonarrEpisodeFile,
  SonarrHealth,
  SonarrHistoryRecord,
  SonarrPaginatedApiResponse,
  SonarrParseResult,
  SonarrQualityProfile,
  SonarrQueueItem,
  SonarrQueueResponse,
  SonarrRelease,
  SonarrRootFolder,
  SonarrSeries,
  SonarrSeriesFilters,
  SonarrSeriesSortField,
  SonarrSystemStatus,
} from "./types.ts";
import type { PaginatedResponse } from "./shared-types.ts";
import { isValidationErrorArray, ValidationException } from "./validation.ts";
import type { SortOptions } from "./shared-types.ts";
import {
  applySonarrSeriesFilters,
  sortSonarrSeries,
} from "./sonarr-filters.ts";

const REQUEST_TIMEOUT_MS = 30_000;

export interface SonarrConfig {
  readonly baseUrl: string;
  readonly apiKey: string;
}

export function createSonarrConfig(
  baseUrl: string,
  apiKey: string,
): SonarrConfig {
  return {
    baseUrl: baseUrl.replace(/\/$/, ""), // Remove trailing slash
    apiKey,
  };
}

async function makeRequest<T>(
  config: SonarrConfig,
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const logger = getLogger(["sonarr", "http"]);
  const url = `${config.baseUrl}/api/v3${endpoint}`;
  const headers = {
    "X-Api-Key": config.apiKey,
    "Content-Type": "application/json",
    ...options.headers,
  };

  logger.debug("Making API request to {endpoint}", {
    endpoint,
    method: options.method || "GET",
    url: `${config.baseUrl}/api/v3${endpoint}`,
  });

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      // Try to parse validation errors for 400 responses
      if (response.status === 400) {
        try {
          const errorData = await response.json();
          if (isValidationErrorArray(errorData)) {
            logger.error("API validation error: {status} {statusText}", {
              status: response.status,
              statusText: response.statusText,
              endpoint,
              method: options.method || "GET",
              validationErrors: errorData,
            });
            throw new ValidationException(errorData);
          }
        } catch (parseError) {
          // Re-throw if it's already a ValidationException
          if (parseError instanceof ValidationException) {
            throw parseError;
          }
          // Otherwise, fall back to standard error
        }
      }

      logger.error("API request failed: {status} {statusText}", {
        status: response.status,
        statusText: response.statusText,
        endpoint,
        method: options.method || "GET",
        url,
      });

      throw new Error(
        `${response.status} ${response.statusText}`,
      );
    }

    const contentLength = response.headers.get("content-length");
    const contentType = response.headers.get("content-type");

    logger.debug("API request successful", {
      endpoint,
      status: response.status,
      contentType,
      contentLength,
    });

    // Handle empty responses (like 204 No Content or 200 with no body)
    if (contentLength === "0" || (!contentLength && !contentType)) {
      return {} as T;
    }

    return await response.json();
  } catch (error) {
    // Re-throw ValidationException as-is
    if (error instanceof ValidationException) {
      throw error;
    }

    logger.error("API request failed with exception", {
      error: error instanceof Error ? error.message : String(error),
      endpoint,
      method: options.method || "GET",
      url,
    });

    throw new Error(
      `Sonarr API request failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

// Search for series
export async function searchSeries(
  config: SonarrConfig,
  term: string,
  limit?: number,
  skip?: number,
): Promise<PaginatedResponse<SonarrSeries[]>> {
  const results = await makeRequest<SonarrSeries[]>(
    config,
    `/series/lookup?term=${encodeURIComponent(term)}`,
  );

  const total = results.length;
  const startIndex = skip || 0;
  const endIndex = limit !== undefined ? startIndex + limit : undefined;
  const paginatedResults = results.slice(startIndex, endIndex);

  return {
    data: paginatedResults,
    total,
    returned: paginatedResults.length,
    skip: startIndex,
    limit,
  };
}

// Parse a release title. When path is given, Sonarr parses the path instead.
// Sonarr answers a blank title with an empty response.
export function parseTitle(
  config: SonarrConfig,
  title: string,
  path?: string,
): Promise<SonarrParseResult> {
  const pathParam = path ? `&path=${encodeURIComponent(path)}` : "";
  return makeRequest<SonarrParseResult>(
    config,
    `/parse?title=${encodeURIComponent(title)}${pathParam}`,
  );
}

// Get all series
export async function getSeries(
  config: SonarrConfig,
  limit?: number,
  skip?: number,
  filters?: SonarrSeriesFilters,
  sort?: SortOptions<SonarrSeriesSortField>,
): Promise<PaginatedResponse<SonarrSeries[]>> {
  const results = await makeRequest<SonarrSeries[]>(config, "/series");

  // Apply filters
  let filteredResults = applySonarrSeriesFilters(results, filters);

  // Apply sorting
  filteredResults = sortSonarrSeries(filteredResults, sort);

  const total = filteredResults.length;
  const startIndex = skip || 0;
  const endIndex = limit !== undefined ? startIndex + limit : undefined;
  const paginatedResults = filteredResults.slice(startIndex, endIndex);

  return {
    data: paginatedResults,
    total,
    returned: paginatedResults.length,
    skip: startIndex,
    limit,
  };
}

// Get specific series by ID or TVDB ID using discriminated union
export function getSeriesById(
  config: SonarrConfig,
  id: number,
): Promise<SonarrSeries | undefined>;
export function getSeriesById(
  config: SonarrConfig,
  options: { tvdbId: number },
): Promise<SonarrSeries | undefined>;
export async function getSeriesById(
  config: SonarrConfig,
  idOrOptions: number | { tvdbId: number },
): Promise<SonarrSeries | undefined> {
  // Handle numeric ID (Sonarr ID)
  if (typeof idOrOptions === "number") {
    return makeRequest<SonarrSeries>(config, `/series/${idOrOptions}`);
  }

  // Handle TVDB ID lookup
  const { tvdbId } = idOrOptions;
  const series = await makeRequest<SonarrSeries[]>(
    config,
    `/series?tvdbId=${tvdbId}`,
  );

  // Return the first series if found, undefined otherwise
  return series[0];
}

// Add a series
export async function addSeries(
  config: SonarrConfig,
  options: SonarrAddSeriesOptions,
): Promise<SonarrSeries> {
  const payload = {
    title: options.title,
    qualityProfileId: options.qualityProfileId,
    languageProfileId: options.languageProfileId ?? 1,
    monitored: options.monitored ?? true,
    tvdbId: options.tvdbId,
    rootFolderPath: options.rootFolderPath,
    seasonFolder: options.seasonFolder ?? true,
    seriesType: options.seriesType ?? "standard",
    tags: options.tags ?? [],
    seasons: options.seasons ?? [],
    addOptions: {
      ignoreEpisodesWithFiles: options.addOptions?.ignoreEpisodesWithFiles ??
        false,
      ignoreEpisodesWithoutFiles:
        options.addOptions?.ignoreEpisodesWithoutFiles ?? false,
      searchForMissingEpisodes: options.addOptions?.searchForMissingEpisodes ??
        false,
    },
  };

  try {
    return await makeRequest<SonarrSeries>(config, "/series", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } catch (error) {
    // Check if it's a validation error
    if (error instanceof ValidationException) {
      // Check for specific validation errors
      const seriesExistsError = error.errors.find(
        (e) => e.errorCode === "SeriesExistsValidator",
      );
      if (seriesExistsError) {
        throw new Error(
          `Series already exists in Sonarr library (TVDB ID: ${options.tvdbId})`,
        );
      }
      // Re-throw other validation errors with formatted message
      throw error;
    }

    throw error;
  }
}

// Update a series
export function updateSeries(
  config: SonarrConfig,
  series: SonarrSeries,
): Promise<SonarrSeries> {
  return makeRequest<SonarrSeries>(config, `/series/${series.id}`, {
    method: "PUT",
    body: JSON.stringify(series),
  });
}

// Delete a series
export async function deleteSeries(
  config: SonarrConfig,
  id: number,
  deleteFiles = false,
  addImportExclusion = false,
): Promise<void> {
  const params = new URLSearchParams();
  if (deleteFiles) params.append("deleteFiles", "true");
  if (addImportExclusion) params.append("addImportExclusion", "true");

  const queryString = params.toString();
  const endpoint = `/series/${id}${queryString ? `?${queryString}` : ""}`;

  await makeRequest<void>(config, endpoint, {
    method: "DELETE",
  });
}

// Get episodes for a series
export async function getEpisodes(
  config: SonarrConfig,
  seriesId: number,
  seasonNumber?: number,
  limit?: number,
  skip?: number,
): Promise<PaginatedResponse<SonarrEpisode[]>> {
  let endpoint = `/episode?seriesId=${seriesId}`;
  if (seasonNumber !== undefined) {
    endpoint += `&seasonNumber=${seasonNumber}`;
  }

  const results = await makeRequest<SonarrEpisode[]>(config, endpoint);

  const total = results.length;
  const startIndex = skip || 0;
  const endIndex = limit !== undefined ? startIndex + limit : undefined;
  const paginatedResults = results.slice(startIndex, endIndex);

  return {
    data: paginatedResults,
    total,
    returned: paginatedResults.length,
    skip: startIndex,
    limit,
  };
}

// Get specific episode by ID
export function getEpisodeById(
  config: SonarrConfig,
  id: number,
): Promise<SonarrEpisode> {
  return makeRequest<SonarrEpisode>(config, `/episode/${id}`);
}

// Update episode monitoring
export async function updateEpisodeMonitoring(
  config: SonarrConfig,
  episodeIds: number[],
  monitored: boolean,
): Promise<void> {
  await makeRequest<void>(config, "/episode/monitor", {
    method: "PUT",
    body: JSON.stringify({
      episodeIds,
      monitored,
    }),
  });
}

// Get calendar
export async function getCalendar(
  config: SonarrConfig,
  start?: string,
  end?: string,
  includeSeries = false,
  includeEpisodeFile = false,
  limit?: number,
  skip?: number,
): Promise<PaginatedResponse<SonarrCalendarItem[]>> {
  const params = new URLSearchParams();
  if (start) params.append("start", start);
  if (end) params.append("end", end);
  if (includeSeries) params.append("includeSeries", "true");
  if (includeEpisodeFile) params.append("includeEpisodeFile", "true");

  const queryString = params.toString();
  const endpoint = `/calendar${queryString ? `?${queryString}` : ""}`;

  const results = await makeRequest<SonarrCalendarItem[]>(config, endpoint);

  const total = results.length;
  const startIndex = skip || 0;
  const endIndex = limit !== undefined ? startIndex + limit : undefined;
  const paginatedResults = results.slice(startIndex, endIndex);

  return {
    data: paginatedResults,
    total,
    returned: paginatedResults.length,
    skip: startIndex,
    limit,
  };
}

/**
 * Fetches one page of the Sonarr download queue with its pagination metadata.
 *
 * @param config Sonarr connection configuration.
 * @param limit Maximum records to request from Sonarr.
 * @param skip Number of records to skip before the requested page.
 * @returns The queue records and Sonarr's pagination metadata.
 */
export function getQueuePage(
  config: SonarrConfig,
  limit?: number,
  skip?: number,
): Promise<SonarrQueueResponse> {
  const params = new URLSearchParams();
  if (limit !== undefined) params.append("pageSize", limit.toString());
  if (skip !== undefined) {
    params.append("page", Math.floor(skip / (limit || 20) + 1).toString());
  }

  const queryString = params.toString();
  const endpoint = `/queue${queryString ? `?${queryString}` : ""}`;

  return makeRequest<SonarrQueueResponse>(config, endpoint);
}

/**
 * Fetches the records from one page of the Sonarr download queue.
 *
 * @param config Sonarr connection configuration.
 * @param limit Maximum records to request from Sonarr.
 * @param skip Number of records to skip before the requested page.
 * @returns The queue records without pagination metadata.
 */
export async function getQueue(
  config: SonarrConfig,
  limit?: number,
  skip?: number,
): Promise<SonarrQueueItem[]> {
  const response = await getQueuePage(config, limit, skip);
  return response.records;
}

// Get quality profiles
export function getQualityProfiles(
  config: SonarrConfig,
): Promise<SonarrQualityProfile[]> {
  return makeRequest<SonarrQualityProfile[]>(config, "/qualityProfile");
}

// Get root folders
export function getRootFolders(
  config: SonarrConfig,
): Promise<SonarrRootFolder[]> {
  return makeRequest<SonarrRootFolder[]>(config, "/rootFolder");
}

// Get system status
export function getSystemStatus(
  config: SonarrConfig,
): Promise<SonarrSystemStatus> {
  return makeRequest<SonarrSystemStatus>(config, "/system/status");
}

// Get health
export function getHealth(config: SonarrConfig): Promise<SonarrHealth[]> {
  return makeRequest<SonarrHealth[]>(config, "/health");
}

// Refresh series
export async function refreshSeries(
  config: SonarrConfig,
  id: number,
): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({
      name: "RefreshSeries",
      seriesId: id,
    }),
  });
}

// Refresh all series
export async function refreshAllSeries(config: SonarrConfig): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({
      name: "RefreshSeries",
    }),
  });
}

// Search for series episodes
export async function searchSeriesEpisodes(
  config: SonarrConfig,
  id: number,
): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({
      name: "SeriesSearch",
      seriesId: id,
    }),
  });
}

// Search for specific episodes
export async function searchEpisodes(
  config: SonarrConfig,
  episodeIds: number[],
): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({
      name: "EpisodeSearch",
      episodeIds,
    }),
  });
}

// Search for season episodes
export async function searchSeason(
  config: SonarrConfig,
  seriesId: number,
  seasonNumber: number,
): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({
      name: "SeasonSearch",
      seriesId,
      seasonNumber,
    }),
  });
}

// Scan disk for series
export async function diskScan(config: SonarrConfig): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({
      name: "RescanSeries",
    }),
  });
}

// Get wanted/missing episodes (monitored but not downloaded)
export function getWantedMissing(
  config: SonarrConfig,
  page = 1,
  pageSize = 20,
  sortKey = "airDateUtc",
  sortDirection: "ascending" | "descending" = "descending",
  includeSeries = false,
): Promise<SonarrPaginatedApiResponse<SonarrEpisode>> {
  const params = new URLSearchParams({
    page: page.toString(),
    pageSize: pageSize.toString(),
    sortKey,
    sortDirection,
  });
  if (includeSeries) params.append("includeSeries", "true");

  return makeRequest<SonarrPaginatedApiResponse<SonarrEpisode>>(
    config,
    `/wanted/missing?${params}`,
  );
}

// Get wanted/cutoff unmet episodes (downloaded but below quality cutoff)
export function getWantedCutoff(
  config: SonarrConfig,
  page = 1,
  pageSize = 20,
  sortKey = "airDateUtc",
  sortDirection: "ascending" | "descending" = "descending",
  includeSeries = false,
): Promise<SonarrPaginatedApiResponse<SonarrEpisode>> {
  const params = new URLSearchParams({
    page: page.toString(),
    pageSize: pageSize.toString(),
    sortKey,
    sortDirection,
  });
  if (includeSeries) params.append("includeSeries", "true");

  return makeRequest<SonarrPaginatedApiResponse<SonarrEpisode>>(
    config,
    `/wanted/cutoff?${params}`,
  );
}

// Test connection
export async function testConnection(
  config: SonarrConfig,
): Promise<{ success: boolean; error?: string }> {
  const logger = getLogger(["sonarr"]);

  try {
    logger.debug("Testing Sonarr connection", { baseUrl: config.baseUrl });

    await getSystemStatus(config);

    logger.debug("Sonarr connection test successful");
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error("Sonarr connection test failed", {
      error: errorMessage,
      baseUrl: config.baseUrl,
    });
    return {
      success: false,
      error: errorMessage,
    };
  }
}

// Get download history (paginated)
export function getHistory(
  config: SonarrConfig,
  page = 1,
  pageSize = 20,
  sortKey = "date",
  sortDirection: "ascending" | "descending" = "descending",
  eventType?: number,
  includeSeries = false,
  includeEpisode = false,
): Promise<SonarrPaginatedApiResponse<SonarrHistoryRecord>> {
  const params = new URLSearchParams({
    page: page.toString(),
    pageSize: pageSize.toString(),
    sortKey,
    sortDirection,
  });
  if (eventType !== undefined) {
    params.append("eventType", eventType.toString());
  }
  if (includeSeries) params.append("includeSeries", "true");
  if (includeEpisode) params.append("includeEpisode", "true");

  return makeRequest<SonarrPaginatedApiResponse<SonarrHistoryRecord>>(
    config,
    `/history?${params}`,
  );
}

// Get history for a specific series
export function getSeriesHistory(
  config: SonarrConfig,
  seriesId: number,
  seasonNumber?: number,
  eventType?: string,
  includeSeries = false,
  includeEpisode = false,
): Promise<SonarrHistoryRecord[]> {
  const params = new URLSearchParams({ seriesId: seriesId.toString() });
  if (seasonNumber !== undefined) {
    params.append("seasonNumber", seasonNumber.toString());
  }
  if (eventType) params.append("eventType", eventType);
  if (includeSeries) params.append("includeSeries", "true");
  if (includeEpisode) params.append("includeEpisode", "true");

  return makeRequest<SonarrHistoryRecord[]>(
    config,
    `/history/series?${params}`,
  );
}

// Mark a history item as failed (triggers re-download)
export async function markHistoryFailed(
  config: SonarrConfig,
  historyId: number,
): Promise<void> {
  await makeRequest<void>(config, `/history/failed/${historyId}`, {
    method: "POST",
  });
}

// Get available releases for an episode (interactive search)
export function getReleases(
  config: SonarrConfig,
  episodeId: number,
): Promise<SonarrRelease[]> {
  return makeRequest<SonarrRelease[]>(
    config,
    `/release?episodeId=${episodeId}`,
  );
}

// Grab a specific release (download it)
export async function grabRelease(
  config: SonarrConfig,
  guid: string,
  indexerId: number,
): Promise<void> {
  await makeRequest<void>(config, "/release", {
    method: "POST",
    body: JSON.stringify({ guid, indexerId }),
  });
}

// List episode files by series ID or by file IDs. The API requires one of the
// two, and ignores the file IDs when a series ID is given.
export async function getEpisodeFiles(
  config: SonarrConfig,
  options: {
    seriesId?: number | undefined;
    episodeFileIds?: number[] | undefined;
  },
): Promise<SonarrEpisodeFile[]> {
  const params = new URLSearchParams();
  if (options.seriesId !== undefined) {
    params.append("seriesId", String(options.seriesId));
  } else {
    for (const id of options.episodeFileIds ?? []) {
      params.append("episodeFileIds", String(id));
    }
  }
  if (params.size === 0) {
    throw new Error("seriesId or episodeFileIds is required");
  }

  return await makeRequest<SonarrEpisodeFile[]>(
    config,
    `/episodefile?${params}`,
  );
}

// Get a single episode file
export function getEpisodeFile(
  config: SonarrConfig,
  id: number,
): Promise<SonarrEpisodeFile> {
  return makeRequest<SonarrEpisodeFile>(config, `/episodefile/${id}`);
}

// Delete an episode file from disk
export async function deleteEpisodeFile(
  config: SonarrConfig,
  id: number,
): Promise<void> {
  await makeRequest<void>(config, `/episodefile/${id}`, {
    method: "DELETE",
  });
}

// Delete several episode files from disk. All IDs must belong to the same
// series: Sonarr resolves every file against the first file's series folder.
export async function deleteEpisodeFiles(
  config: SonarrConfig,
  episodeFileIds: number[],
): Promise<void> {
  if (episodeFileIds.length === 0) {
    throw new Error("At least one episode file ID is required");
  }

  await makeRequest<void>(config, "/episodefile/bulk", {
    method: "DELETE",
    body: JSON.stringify({ episodeFileIds }),
  });
}

// Delete a queue item
export async function deleteQueueItem(
  config: SonarrConfig,
  id: number,
  removeFromClient = true,
  blocklist = false,
  skipRedownload = false,
): Promise<void> {
  // Sent even when false: the server defaults it to true.
  const params = new URLSearchParams({
    removeFromClient: String(removeFromClient),
  });
  if (blocklist) params.append("blocklist", "true");
  if (skipRedownload) params.append("skipRedownload", "true");

  await makeRequest<void>(config, `/queue/${id}?${params}`, {
    method: "DELETE",
  });
}

// Grab (force download) a queue item
export async function grabQueueItem(
  config: SonarrConfig,
  id: number,
): Promise<void> {
  await makeRequest<void>(config, `/queue/grab/${id}`, {
    method: "POST",
  });
}

// Search for all missing episodes
export async function searchAllMissing(config: SonarrConfig): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({ name: "MissingEpisodeSearch" }),
  });
}
