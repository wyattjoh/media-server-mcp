import { getLogger } from "@logtape/logtape";
import type {
  RadarrAddMovieOptions,
  RadarrCalendarMovie,
  RadarrHealth,
  RadarrHistoryRecord,
  RadarrMovie,
  RadarrMovieFile,
  RadarrMovieFilters,
  RadarrMovieSortField,
  RadarrPaginatedApiResponse,
  RadarrParseResult,
  RadarrQualityProfile,
  RadarrQueueItem,
  RadarrQueueResponse,
  RadarrRelease,
  RadarrRootFolder,
  RadarrSearchResult,
  RadarrSystemStatus,
} from "./types.ts";
import type { PaginatedResponse } from "./shared-types.ts";
import { isValidationErrorArray, ValidationException } from "./validation.ts";
import type { SortOptions } from "./shared-types.ts";
import { applyRadarrMovieFilters, sortRadarrMovies } from "./radarr-filters.ts";

const REQUEST_TIMEOUT_MS = 30_000;

export interface RadarrConfig {
  readonly baseUrl: string;
  readonly apiKey: string;
}

export function createRadarrConfig(
  baseUrl: string,
  apiKey: string,
): RadarrConfig {
  return {
    baseUrl: baseUrl.replace(/\/$/, ""), // Remove trailing slash
    apiKey,
  };
}

async function makeRequest<T>(
  config: RadarrConfig,
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const logger = getLogger(["radarr", "http"]);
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
      `Radarr API request failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

// Search for movies
export async function searchMovie(
  config: RadarrConfig,
  term: string,
  limit?: number,
  skip?: number,
): Promise<PaginatedResponse<RadarrSearchResult[]>> {
  const results = await makeRequest<RadarrSearchResult[]>(
    config,
    `/movie/lookup?term=${encodeURIComponent(term)}`,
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

// Parse a release title. Radarr answers a blank title with an empty response.
export function parseTitle(
  config: RadarrConfig,
  title: string,
): Promise<RadarrParseResult> {
  return makeRequest<RadarrParseResult>(
    config,
    `/parse?title=${encodeURIComponent(title)}`,
  );
}

// Get all movies
export async function getMovies(
  config: RadarrConfig,
  limit?: number,
  skip?: number,
  filters?: RadarrMovieFilters,
  sort?: SortOptions<RadarrMovieSortField>,
): Promise<PaginatedResponse<RadarrMovie[]>> {
  const results = await makeRequest<RadarrMovie[]>(config, "/movie");

  // Apply filters
  let filteredResults = applyRadarrMovieFilters(results, filters);

  // Apply sorting
  filteredResults = sortRadarrMovies(filteredResults, sort);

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

// Get specific movie by ID or TMDB ID using discriminated union
export function getMovie(
  config: RadarrConfig,
  id: number,
): Promise<RadarrMovie | undefined>;
export function getMovie(
  config: RadarrConfig,
  options: { tmdbId: number },
): Promise<RadarrMovie | undefined>;
export async function getMovie(
  config: RadarrConfig,
  idOrOptions: number | { tmdbId: number },
): Promise<RadarrMovie | undefined> {
  // Handle numeric ID (Radarr ID)
  if (typeof idOrOptions === "number") {
    return makeRequest<RadarrMovie>(config, `/movie/${idOrOptions}`);
  }

  // Handle TMDB ID lookup
  const { tmdbId } = idOrOptions;
  const movies = await makeRequest<RadarrMovie[]>(
    config,
    `/movie?tmdbId=${tmdbId}`,
  );

  // Return the first movie if found, undefined otherwise
  return movies[0];
}

// Add a movie
export async function addMovie(
  config: RadarrConfig,
  options: RadarrAddMovieOptions,
): Promise<RadarrMovie> {
  // First, try to search for the movie to get complete metadata
  let movieMetadata: RadarrSearchResult | undefined;

  try {
    const searchResults = await searchMovie(config, `tmdb:${options.tmdbId}`);
    movieMetadata = searchResults.data.find((m) => m.tmdbId === options.tmdbId);
  } catch {
    // If search fails, continue with user-provided data
  }

  const payload = {
    title: options.title,
    qualityProfileId: options.qualityProfileId,
    minimumAvailability: options.minimumAvailability,
    monitored: options.monitored ?? true,
    tmdbId: options.tmdbId,
    year: options.year,
    rootFolderPath: options.rootFolderPath,
    tags: options.tags ?? [],
    // Use metadata from search if available
    ...(movieMetadata && {
      overview: movieMetadata.overview,
      images: movieMetadata.images,
      website: movieMetadata.website,
      runtime: movieMetadata.runtime,
      certification: movieMetadata.certification,
      genres: movieMetadata.genres,
      ratings: movieMetadata.ratings,
      titleSlug: movieMetadata.titleSlug,
      imdbId: movieMetadata.imdbId,
      inCinemas: movieMetadata.inCinemas,
      physicalRelease: movieMetadata.physicalRelease,
      digitalRelease: movieMetadata.digitalRelease,
    }),
    addOptions: {
      searchForMovie: options.searchForMovie ?? false,
    },
  };

  try {
    return await makeRequest<RadarrMovie>(config, "/movie", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } catch (error) {
    // Check if it's a validation error
    if (error instanceof ValidationException) {
      // Check for specific validation errors
      const movieExistsError = error.errors.find(
        (e) => e.errorCode === "MovieExistsValidator",
      );
      if (movieExistsError) {
        throw new Error(
          `Movie already exists in Radarr library (TMDB ID: ${options.tmdbId})`,
        );
      }
      // Re-throw other validation errors with formatted message
      throw error;
    }

    const errorMessage = error instanceof Error ? error.message : String(error);

    // Try alternative payload structure if first attempt fails
    if (errorMessage.includes("400") || errorMessage.includes("Validation")) {
      const simplifiedPayload = {
        title: options.title,
        qualityProfileId: options.qualityProfileId,
        minimumAvailability: options.minimumAvailability,
        monitored: options.monitored ?? true,
        tmdbId: options.tmdbId,
        year: options.year,
        rootFolderPath: options.rootFolderPath,
        tags: options.tags ?? [],
        // Flatten addOptions for compatibility
        searchForMovie: options.searchForMovie ?? false,
      };

      try {
        return await makeRequest<RadarrMovie>(config, "/movie", {
          method: "POST",
          body: JSON.stringify(simplifiedPayload),
        });
      } catch (retryError) {
        // Check if it's a validation error on retry
        if (retryError instanceof ValidationException) {
          const movieExistsError = retryError.errors.find(
            (e) => e.errorCode === "MovieExistsValidator",
          );
          if (movieExistsError) {
            throw new Error(
              `Movie already exists in Radarr library (TMDB ID: ${options.tmdbId})`,
            );
          }
          throw retryError;
        }

        const retryErrorMessage = retryError instanceof Error
          ? retryError.message
          : String(retryError);

        throw new Error(
          `Failed to add movie to Radarr: ${retryErrorMessage}`,
        );
      }
    }

    throw error;
  }
}

// Update a movie
export function updateMovie(
  config: RadarrConfig,
  movie: RadarrMovie,
): Promise<RadarrMovie> {
  return makeRequest<RadarrMovie>(config, `/movie/${movie.id}`, {
    method: "PUT",
    body: JSON.stringify(movie),
  });
}

// Delete a movie
export async function deleteMovie(
  config: RadarrConfig,
  id: number,
  deleteFiles = false,
  addImportExclusion = false,
): Promise<void> {
  const params = new URLSearchParams();
  if (deleteFiles) params.append("deleteFiles", "true");
  if (addImportExclusion) params.append("addImportExclusion", "true");

  const queryString = params.toString();
  const endpoint = `/movie/${id}${queryString ? `?${queryString}` : ""}`;

  await makeRequest<void>(config, endpoint, {
    method: "DELETE",
  });
}

// Get queue
export async function getQueue(
  config: RadarrConfig,
  limit?: number,
  skip?: number,
): Promise<RadarrQueueItem[]> {
  const params = new URLSearchParams();
  if (limit !== undefined) params.append("pageSize", limit.toString());
  if (skip !== undefined) {
    params.append("page", Math.floor(skip / (limit || 20) + 1).toString());
  }

  const queryString = params.toString();
  const endpoint = `/queue${queryString ? `?${queryString}` : ""}`;

  const response = await makeRequest<RadarrQueueResponse>(config, endpoint);
  return response.records;
}

// Get quality profiles
export function getQualityProfiles(
  config: RadarrConfig,
): Promise<RadarrQualityProfile[]> {
  return makeRequest<RadarrQualityProfile[]>(config, "/qualityProfile");
}

// Get root folders
export function getRootFolders(
  config: RadarrConfig,
): Promise<RadarrRootFolder[]> {
  return makeRequest<RadarrRootFolder[]>(config, "/rootFolder");
}

// Get system status
export function getSystemStatus(
  config: RadarrConfig,
): Promise<RadarrSystemStatus> {
  return makeRequest<RadarrSystemStatus>(config, "/system/status");
}

// Get health
export function getHealth(config: RadarrConfig): Promise<RadarrHealth[]> {
  return makeRequest<RadarrHealth[]>(config, "/health");
}

// Refresh movie
export async function refreshMovie(
  config: RadarrConfig,
  id: number,
): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({
      name: "RefreshMovie",
      movieId: id,
    }),
  });
}

// Refresh all movies
export async function refreshAllMovies(config: RadarrConfig): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({
      name: "RefreshMovie",
    }),
  });
}

// Search for movie releases
export async function searchMovieReleases(
  config: RadarrConfig,
  id: number,
): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({
      name: "MoviesSearch",
      movieIds: [id],
    }),
  });
}

// Scan disk for movies
export async function diskScan(config: RadarrConfig): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({
      name: "RescanMovie",
    }),
  });
}

// Get wanted/missing movies (monitored but not downloaded)
export function getWantedMissing(
  config: RadarrConfig,
  page = 1,
  pageSize = 20,
  sortKey = "title",
  sortDirection: "ascending" | "descending" = "ascending",
): Promise<RadarrPaginatedApiResponse<RadarrMovie>> {
  const params = new URLSearchParams({
    page: page.toString(),
    pageSize: pageSize.toString(),
    sortKey,
    sortDirection,
  });
  return makeRequest<RadarrPaginatedApiResponse<RadarrMovie>>(
    config,
    `/wanted/missing?${params}`,
  );
}

// Get wanted/cutoff unmet movies (downloaded but below quality cutoff)
export function getWantedCutoff(
  config: RadarrConfig,
  page = 1,
  pageSize = 20,
  sortKey = "title",
  sortDirection: "ascending" | "descending" = "ascending",
): Promise<RadarrPaginatedApiResponse<RadarrMovie>> {
  const params = new URLSearchParams({
    page: page.toString(),
    pageSize: pageSize.toString(),
    sortKey,
    sortDirection,
  });
  return makeRequest<RadarrPaginatedApiResponse<RadarrMovie>>(
    config,
    `/wanted/cutoff?${params}`,
  );
}

// Get download history (paginated)
export function getHistory(
  config: RadarrConfig,
  page = 1,
  pageSize = 20,
  sortKey = "date",
  sortDirection: "ascending" | "descending" = "descending",
  eventType?: number,
  includeMovie = false,
): Promise<RadarrPaginatedApiResponse<RadarrHistoryRecord>> {
  const params = new URLSearchParams({
    page: page.toString(),
    pageSize: pageSize.toString(),
    sortKey,
    sortDirection,
  });
  if (eventType !== undefined) {
    params.append("eventType", eventType.toString());
  }
  if (includeMovie) params.append("includeMovie", "true");

  return makeRequest<RadarrPaginatedApiResponse<RadarrHistoryRecord>>(
    config,
    `/history?${params}`,
  );
}

// Get history for a specific movie
export function getMovieHistory(
  config: RadarrConfig,
  movieId: number,
  eventType?: string,
  includeMovie = false,
): Promise<RadarrHistoryRecord[]> {
  const params = new URLSearchParams({ movieId: movieId.toString() });
  if (eventType) params.append("eventType", eventType);
  if (includeMovie) params.append("includeMovie", "true");

  return makeRequest<RadarrHistoryRecord[]>(
    config,
    `/history/movie?${params}`,
  );
}

// Get available releases for a movie (interactive search)
export function getReleases(
  config: RadarrConfig,
  movieId: number,
): Promise<RadarrRelease[]> {
  return makeRequest<RadarrRelease[]>(
    config,
    `/release?movieId=${movieId}`,
  );
}

// Grab a specific release (download it)
export async function grabRelease(
  config: RadarrConfig,
  guid: string,
  indexerId: number,
): Promise<void> {
  await makeRequest<void>(config, "/release", {
    method: "POST",
    body: JSON.stringify({ guid, indexerId }),
  });
}

// Get calendar (upcoming movie releases)
export function getCalendar(
  config: RadarrConfig,
  start?: string,
  end?: string,
  unmonitored = false,
): Promise<RadarrCalendarMovie[]> {
  const params = new URLSearchParams();
  if (start) params.append("start", start);
  if (end) params.append("end", end);
  if (unmonitored) params.append("unmonitored", "true");

  const queryString = params.toString();
  return makeRequest<RadarrCalendarMovie[]>(
    config,
    `/calendar${queryString ? `?${queryString}` : ""}`,
  );
}

// List movie files by movie IDs or by file IDs. The API requires one of the
// two, and ignores the file IDs when movie IDs are given.
export async function getMovieFiles(
  config: RadarrConfig,
  options: {
    movieIds?: number[] | undefined;
    movieFileIds?: number[] | undefined;
  },
): Promise<RadarrMovieFile[]> {
  const params = new URLSearchParams();
  if (options.movieIds?.length) {
    for (const id of options.movieIds) params.append("movieId", String(id));
  } else {
    for (const id of options.movieFileIds ?? []) {
      params.append("movieFileIds", String(id));
    }
  }
  if (params.size === 0) {
    throw new Error("movieIds or movieFileIds is required");
  }

  return await makeRequest<RadarrMovieFile[]>(config, `/moviefile?${params}`);
}

// Get a single movie file
export function getMovieFile(
  config: RadarrConfig,
  id: number,
): Promise<RadarrMovieFile> {
  return makeRequest<RadarrMovieFile>(config, `/moviefile/${id}`);
}

// Delete a movie file from disk
export async function deleteMovieFile(
  config: RadarrConfig,
  id: number,
): Promise<void> {
  await makeRequest<void>(config, `/moviefile/${id}`, {
    method: "DELETE",
  });
}

// Delete several movie files from disk. All IDs must belong to the same
// movie: Radarr resolves every file against the first file's movie folder.
export async function deleteMovieFiles(
  config: RadarrConfig,
  movieFileIds: number[],
): Promise<void> {
  if (movieFileIds.length === 0) {
    throw new Error("At least one movie file ID is required");
  }

  await makeRequest<void>(config, "/moviefile/bulk", {
    method: "DELETE",
    body: JSON.stringify({ movieFileIds }),
  });
}

// Delete a queue item
export async function deleteQueueItem(
  config: RadarrConfig,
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
  config: RadarrConfig,
  id: number,
): Promise<void> {
  await makeRequest<void>(config, `/queue/grab/${id}`, {
    method: "POST",
  });
}

// Search for all missing movies
export async function searchAllMissing(config: RadarrConfig): Promise<void> {
  await makeRequest<void>(config, "/command", {
    method: "POST",
    body: JSON.stringify({ name: "MissingMoviesSearch" }),
  });
}

// Mark a history item as failed (triggers re-download)
export async function markHistoryFailed(
  config: RadarrConfig,
  historyId: number,
): Promise<void> {
  await makeRequest<void>(config, `/history/failed/${historyId}`, {
    method: "POST",
  });
}

// Test connection
export async function testConnection(
  config: RadarrConfig,
): Promise<{ success: boolean; error?: string }> {
  const logger = getLogger(["radarr"]);

  try {
    logger.debug("Testing Radarr connection", { baseUrl: config.baseUrl });

    await getSystemStatus(config);

    logger.debug("Radarr connection test successful");
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error("Radarr connection test failed", {
      error: errorMessage,
      baseUrl: config.baseUrl,
    });
    return {
      success: false,
      error: errorMessage,
    };
  }
}
