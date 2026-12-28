import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { RadarrConfig } from "@wyattjoh/radarr";
import * as radarrClient from "@wyattjoh/radarr";
import { withStrictInputSchemas, wrapToolHandler } from "./tool-wrapper.ts";

const RADARR_PAGINATED_HISTORY_EVENT_TYPE_IDS = {
  grabbed: 1,
  downloadFolderImported: 3,
  downloadFailed: 4,
  movieFileDeleted: 6,
} as const;

const RadarrMovieOutputSchema = z.object({
  id: z.number().optional(),
  tmdbId: z.number(),
  title: z.string(),
  year: z.number(),
}).catchall(z.unknown());

const RadarrHistoryOutputSchema = z.object({
  id: z.number(),
  movieId: z.number(),
  eventType: z.string(),
  date: z.string(),
  movie: RadarrMovieOutputSchema.nullish(),
}).catchall(z.unknown());

const RadarrMovieListOutputSchema = z.object({
  data: z.array(RadarrMovieOutputSchema),
  total: z.number(),
  returned: z.number(),
  skip: z.number(),
  limit: z.number().optional(),
}).catchall(z.unknown());

const RadarrMoviePageOutputSchema = z.object({
  page: z.number(),
  pageSize: z.number(),
  totalRecords: z.number(),
  returned: z.number(),
  records: z.array(RadarrMovieOutputSchema),
}).catchall(z.unknown());

const RadarrHistoryPageOutputSchema = z.object({
  page: z.number(),
  pageSize: z.number(),
  totalRecords: z.number(),
  returned: z.number(),
  records: z.array(RadarrHistoryOutputSchema),
}).catchall(z.unknown());

const RadarrHistoryListOutputSchema = z.object({
  data: z.array(RadarrHistoryOutputSchema),
}).catchall(z.unknown());

const RadarrCalendarOutputSchema = z.object({
  data: z.array(RadarrMovieOutputSchema),
}).catchall(z.unknown());

const RadarrMovieFileListOutputSchema = z.object({
  data: z.array(
    z.object({ id: z.number(), movieId: z.number() }).catchall(z.unknown()),
  ),
}).catchall(z.unknown());

export function createRadarrTools(
  server: McpServer,
  config: Readonly<RadarrConfig>,
  isToolEnabled: (toolName: string) => boolean,
): void {
  server = withStrictInputSchemas(server);
  // radarr_search_movie
  if (isToolEnabled("radarr_search_movie")) {
    server.registerTool(
      "radarr_search_movie",
      {
        title: "Search for movies in The Movie Database via Radarr",
        description: "Search for movies in The Movie Database via Radarr",
        inputSchema: {
          term: z.string().describe("Movie title to search for"),
          limit: z.number().optional().describe(
            "Maximum number of results to return",
          ),
          skip: z.number().optional().describe(
            "Number of results to skip (for pagination)",
          ),
        },
        outputSchema: RadarrMovieListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_search_movie", async (args) => {
        const results = await radarrClient.searchMovie(
          config,
          args.term,
          args.limit,
          args.skip,
        );
        return {
          content: [{
            type: "text",
            text: JSON.stringify(results, null, 2),
          }],
          structuredContent: results,
        };
      }),
    );
  }

  // radarr_add_movie
  if (isToolEnabled("radarr_add_movie")) {
    server.registerTool(
      "radarr_add_movie",
      {
        title: "Add a movie to Radarr",
        description: "Add a movie to Radarr",
        inputSchema: {
          tmdbId: z.number().describe("The Movie Database ID"),
          title: z.string().describe("Movie title"),
          year: z.number().describe("Movie release year"),
          qualityProfileId: z.number().describe("Quality profile ID to use"),
          rootFolderPath: z.string().describe(
            "Root folder path where movie should be stored",
          ),
          minimumAvailability: z.enum([
            "tba",
            "announced",
            "inCinemas",
            "released",
            "preDB",
          ]).describe("Minimum availability for monitoring"),
          monitored: z.boolean().optional().default(true).describe(
            "Whether to monitor the movie",
          ),
          searchForMovie: z.boolean().optional().default(true).describe(
            "Whether to search for the movie immediately after adding",
          ),
          tags: z.array(z.number()).optional().describe(
            "Tag IDs to apply to the movie",
          ),
        },
        outputSchema: z.object({}).catchall(z.unknown()),
        annotations: { openWorldHint: false },
      },
      wrapToolHandler("radarr_add_movie", async (args) => {
        const params = {
          ...args,
          tags: args.tags || undefined,
          monitored: args.monitored ?? undefined,
          searchForMovie: args.searchForMovie ?? undefined,
        };
        const result = await radarrClient.addMovie(config, params);
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2),
          }],
          structuredContent: result,
        };
      }),
    );
  }

  // radarr_delete_movie
  if (isToolEnabled("radarr_delete_movie")) {
    server.registerTool(
      "radarr_delete_movie",
      {
        title: "Delete a movie from Radarr",
        description: "Delete a movie from Radarr",
        inputSchema: {
          id: z.number().describe("Movie ID in Radarr"),
          deleteFiles: z.boolean().optional().default(false).describe(
            "Whether to delete movie files",
          ),
          addImportExclusion: z.boolean().optional().default(false).describe(
            "Whether to add import exclusion",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { destructiveHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_delete_movie", async (args) => {
        await radarrClient.deleteMovie(
          config,
          args.id,
          args.deleteFiles,
          args.addImportExclusion,
        );
        const result = { message: `Movie ${args.id} deleted successfully` };
        return {
          content: [{
            type: "text",
            text: result.message,
          }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("radarr_get_movie_files")) {
    server.registerTool(
      "radarr_get_movie_files",
      {
        title: "List movie files in Radarr",
        description:
          "List movie files with their file IDs, paths, sizes and quality. Provide movieId or movieFileIds; movieFileIds is ignored when movieId is given.",
        inputSchema: {
          movieId: z.number().int().optional().describe(
            "Movie ID in Radarr",
          ),
          movieFileIds: z.array(z.number().int()).min(1).optional().describe(
            "Movie file IDs",
          ),
        },
        outputSchema: RadarrMovieFileListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_get_movie_files", async (args) => {
        const files = await radarrClient.getMovieFiles(config, {
          movieIds: args.movieId === undefined ? undefined : [args.movieId],
          movieFileIds: args.movieFileIds,
        });
        const result = { data: files };
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("radarr_delete_movie_file")) {
    server.registerTool(
      "radarr_delete_movie_file",
      {
        title: "Delete a movie file from disk",
        description:
          "Delete a movie file. The file is removed from disk (or moved to the Radarr recycle bin if one is configured).",
        inputSchema: {
          id: z.number().int().describe(
            "Movie file ID from radarr_get_movie_files",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { destructiveHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_delete_movie_file", async (args) => {
        await radarrClient.deleteMovieFile(config, args.id);
        const result = {
          message: `Movie file ${args.id} deleted successfully`,
        };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("radarr_delete_movie_files")) {
    server.registerTool(
      "radarr_delete_movie_files",
      {
        title: "Delete multiple movie files from disk",
        description:
          "Delete several movie files at once. The files are removed from disk (or moved to the Radarr recycle bin if one is configured). All IDs must belong to the same movie; the call is refused and nothing is deleted if they do not or if any ID is not found.",
        inputSchema: {
          movieFileIds: z.array(z.number().int()).min(1).describe(
            "Movie file IDs from radarr_get_movie_files, all from one movie",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { destructiveHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_delete_movie_files", async (args) => {
        // Upstream deletes every file against the first file's movie, so
        // verify that all IDs share one before deleting anything.
        const files = await radarrClient.getMovieFiles(config, {
          movieFileIds: args.movieFileIds,
        });
        const foundIds = new Set(files.map((file) => file.id));
        const missingIds = args.movieFileIds.filter((id) => !foundIds.has(id));
        if (missingIds.length > 0) {
          throw new Error(
            `Nothing deleted: movie file IDs not found: ${
              missingIds.join(", ")
            }`,
          );
        }
        const movieIds = [...new Set(files.map((file) => file.movieId))];
        if (movieIds.length > 1) {
          throw new Error(
            `Nothing deleted: the movie files span more than one movie (movie IDs ${
              movieIds.join(", ")
            }). Delete each movie's files separately.`,
          );
        }

        await radarrClient.deleteMovieFiles(config, args.movieFileIds);
        const result = {
          message:
            `${args.movieFileIds.length} movie file(s) deleted successfully`,
        };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }

  // radarr_refresh_movie
  if (isToolEnabled("radarr_refresh_movie")) {
    server.registerTool(
      "radarr_refresh_movie",
      {
        title: "Refresh metadata for a specific movie",
        description: "Refresh metadata for a specific movie",
        inputSchema: {
          id: z.number().describe("Movie ID in Radarr"),
        },
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_refresh_movie", async (args) => {
        await radarrClient.refreshMovie(config, args.id);
        const result = {
          message: `Movie ${args.id} refresh initiated successfully`,
        };
        return {
          content: [{
            type: "text",
            text: result.message,
          }],
          structuredContent: result,
        };
      }),
    );
  }

  // radarr_search_movie_releases
  if (isToolEnabled("radarr_search_movie_releases")) {
    server.registerTool(
      "radarr_search_movie_releases",
      {
        title: "Search for releases of a specific movie",
        description: "Search for releases of a specific movie",
        inputSchema: {
          id: z.number().describe("Movie ID in Radarr"),
        },
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_search_movie_releases", async (args) => {
        await radarrClient.searchMovieReleases(config, args.id);
        const result = {
          message:
            `Search for movie ${args.id} releases initiated successfully`,
        };
        return {
          content: [{
            type: "text",
            text: result.message,
          }],
          structuredContent: result,
        };
      }),
    );
  }

  // radarr_get_movies
  if (isToolEnabled("radarr_get_movies")) {
    server.registerTool(
      "radarr_get_movies",
      {
        title: "Get all movies in the Radarr library",
        description: "Get all movies in the Radarr library",
        inputSchema: {
          limit: z.number().optional().describe(
            "Maximum number of results to return",
          ),
          skip: z.number().optional().describe(
            "Number of results to skip (for pagination)",
          ),
          filters: z.strictObject({
            title: z.string().optional().describe(
              "Filter by title (partial match, case-insensitive)",
            ),
            genres: z.array(z.string()).optional().describe(
              "Filter by genres (matches any)",
            ),
            yearFrom: z.number().optional().describe(
              "Filter by minimum year",
            ),
            yearTo: z.number().optional().describe(
              "Filter by maximum year",
            ),
            tmdbId: z.number().optional().describe(
              "Filter by TMDB ID",
            ),
            imdbId: z.string().optional().describe(
              "Filter by IMDB ID",
            ),
            monitored: z.boolean().optional().describe(
              "Filter by monitored status",
            ),
            hasFile: z.boolean().optional().describe(
              "Filter by file availability",
            ),
            qualityProfileId: z.number().optional().describe(
              "Filter by quality profile ID",
            ),
            minimumAvailability: z.string().optional().describe(
              "Filter by minimum availability status",
            ),
            tags: z.array(z.number()).optional().describe(
              "Filter by tag IDs (matches any)",
            ),
          }, { error: () => "Invalid tool input" }).optional().describe(
            "Filter options for movies",
          ),
          sort: z.strictObject({
            field: z.enum([
              "title",
              "year",
              "added",
              "sizeOnDisk",
              "qualityProfileId",
              "runtime",
            ]).describe("Field to sort by"),
            direction: z.enum(["asc", "desc"]).describe("Sort direction"),
          }, { error: () => "Invalid tool input" }).optional().describe(
            "Sort options for movies",
          ),
        },
        outputSchema: RadarrMovieListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_get_movies", async (args) => {
        const results = await radarrClient.getMovies(
          config,
          args.limit,
          args.skip,
          args.filters,
          args.sort,
        );
        return {
          content: [{
            type: "text",
            text: JSON.stringify(results, null, 2),
          }],
          structuredContent: results,
        };
      }),
    );
  }

  // radarr_get_movie
  if (isToolEnabled("radarr_get_movie")) {
    server.registerTool(
      "radarr_get_movie",
      {
        title: "Get details of a specific movie by Radarr ID or TMDB ID",
        description: "Get details of a specific movie by Radarr ID or TMDB ID",
        inputSchema: {
          id: z.number().optional().describe("Movie ID in Radarr"),
          tmdbId: z.number().optional().describe(
            "The Movie Database (TMDB) ID",
          ),
        },
        outputSchema: RadarrMovieOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_get_movie", async (args) => {
        // Validate that exactly one identifier is provided
        if ((args.id === undefined) === (args.tmdbId === undefined)) {
          return {
            content: [{
              type: "text",
              text:
                "Error: Provide either 'id' (Radarr ID) or 'tmdbId', but not both",
            }],
            isError: true,
          };
        }

        let result;
        if (args.id !== undefined) {
          // Use Radarr ID
          result = await radarrClient.getMovie(config, args.id);
        } else if (args.tmdbId !== undefined) {
          // Use TMDB ID
          result = await radarrClient.getMovie(config, {
            tmdbId: args.tmdbId,
          });
        }

        if (!result) {
          return {
            content: [{
              type: "text",
              text: `Movie not found with ${
                args.id !== undefined
                  ? `Radarr ID ${args.id}`
                  : `TMDB ID ${args.tmdbId}`
              }`,
            }],
            isError: true,
          };
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2),
          }],
          structuredContent: result,
        };
      }),
    );
  }

  // radarr_get_configuration
  if (isToolEnabled("radarr_get_configuration")) {
    server.registerTool(
      "radarr_get_configuration",
      {
        title:
          "Get Radarr configuration including quality profiles, and root folders",
        description:
          "Get Radarr configuration including quality profiles, and root folders",
        inputSchema: {},
        outputSchema: {
          qualityProfiles: z.array(z.record(z.string(), z.unknown())),
          rootFolders: z.array(z.record(z.string(), z.unknown())),
        },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_get_configuration", async () => {
        const [qualityProfiles, rootFolders] = await Promise.all([
          radarrClient.getQualityProfiles(config),
          radarrClient.getRootFolders(config),
        ]);
        const result = { qualityProfiles, rootFolders };
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2),
          }],
          structuredContent: result,
        };
      }),
    );
  }

  // radarr_update_movie
  if (isToolEnabled("radarr_update_movie")) {
    server.registerTool(
      "radarr_update_movie",
      {
        title: "Update a movie's settings (quality profile, monitoring, etc.)",
        description:
          "Update a movie's settings (quality profile, monitoring, etc.)",
        inputSchema: {
          id: z.number().describe("Movie ID to update"),
          monitored: z.boolean().optional().describe(
            "Whether to monitor the movie",
          ),
          qualityProfileId: z.number().optional().describe(
            "Quality profile ID",
          ),
          minimumAvailability: z.enum([
            "tba",
            "announced",
            "inCinemas",
            "released",
            "preDB",
          ]).optional().describe("Minimum availability for monitoring"),
          tags: z.array(z.number()).optional().describe("Tag IDs"),
        },
        outputSchema: z.object({}).catchall(z.unknown()),
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_update_movie", async (args) => {
        // First get the current movie data
        const currentMovie = await radarrClient.getMovie(config, args.id);

        if (!currentMovie) {
          return {
            content: [{
              type: "text",
              text: `Movie ${args.id} not found`,
            }],
            isError: true,
          };
        }

        // Update only the specified fields
        const updatedMovie = {
          ...currentMovie,
          ...(args.monitored !== undefined &&
            { monitored: args.monitored }),
          ...(args.qualityProfileId !== undefined &&
            { qualityProfileId: args.qualityProfileId }),
          ...(args.minimumAvailability !== undefined &&
            { minimumAvailability: args.minimumAvailability }),
          ...(args.tags !== undefined && { tags: args.tags }),
        };

        const result = await radarrClient.updateMovie(config, updatedMovie);
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2),
          }],
          structuredContent: result,
        };
      }),
    );
  }

  // radarr_refresh_all_movies
  if (isToolEnabled("radarr_refresh_all_movies")) {
    server.registerTool(
      "radarr_refresh_all_movies",
      {
        title: "Refresh metadata for all movies in the library",
        description: "Refresh metadata for all movies in the library",
        inputSchema: {},
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_refresh_all_movies", async () => {
        await radarrClient.refreshAllMovies(config);
        const result = { message: "Refresh all movies initiated successfully" };
        return {
          content: [{
            type: "text",
            text: result.message,
          }],
          structuredContent: result,
        };
      }),
    );
  }

  // radarr_disk_scan
  if (isToolEnabled("radarr_disk_scan")) {
    server.registerTool(
      "radarr_disk_scan",
      {
        title: "Rescan all movie folders for new/missing files",
        description: "Rescan all movie folders for new/missing files",
        inputSchema: {},
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_disk_scan", async () => {
        await radarrClient.diskScan(config);
        const result = { message: "Disk scan initiated successfully" };
        return {
          content: [{
            type: "text",
            text: result.message,
          }],
          structuredContent: result,
        };
      }),
    );
  }

  // radarr_get_wanted_missing
  if (isToolEnabled("radarr_get_wanted_missing")) {
    server.registerTool(
      "radarr_get_wanted_missing",
      {
        title: "Get movies that are monitored but not yet downloaded",
        description:
          "Get movies that are monitored but not yet downloaded. Use this to find movies that should have been downloaded but are still missing.",
        inputSchema: {
          page: z.number().optional().default(1).describe("Page number"),
          pageSize: z.number().optional().default(20).describe(
            "Number of results per page",
          ),
          sortKey: z.string().optional().default("title").describe(
            "Field to sort by",
          ),
          sortDirection: z.enum(["ascending", "descending"]).optional()
            .default("ascending").describe("Sort direction"),
        },
        outputSchema: RadarrMoviePageOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_get_wanted_missing", async (args) => {
        const results = await radarrClient.getWantedMissing(
          config,
          args.page,
          args.pageSize,
          args.sortKey,
          args.sortDirection,
        );
        const structured = {
          page: results.page,
          pageSize: results.pageSize,
          totalRecords: results.totalRecords,
          returned: results.records.length,
          records: results.records,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
          structuredContent: structured,
        };
      }),
    );
  }

  // radarr_get_wanted_cutoff
  if (isToolEnabled("radarr_get_wanted_cutoff")) {
    server.registerTool(
      "radarr_get_wanted_cutoff",
      {
        title:
          "Get movies that have been downloaded but don't meet quality cutoff",
        description:
          "Get movies that have been downloaded but don't meet the quality cutoff. Use this to find movies that could be upgraded to better quality.",
        inputSchema: {
          page: z.number().optional().default(1).describe("Page number"),
          pageSize: z.number().optional().default(20).describe(
            "Number of results per page",
          ),
          sortKey: z.string().optional().default("title").describe(
            "Field to sort by",
          ),
          sortDirection: z.enum(["ascending", "descending"]).optional()
            .default("ascending").describe("Sort direction"),
        },
        outputSchema: RadarrMoviePageOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_get_wanted_cutoff", async (args) => {
        const results = await radarrClient.getWantedCutoff(
          config,
          args.page,
          args.pageSize,
          args.sortKey,
          args.sortDirection,
        );
        const structured = {
          page: results.page,
          pageSize: results.pageSize,
          totalRecords: results.totalRecords,
          returned: results.records.length,
          records: results.records,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
          structuredContent: structured,
        };
      }),
    );
  }

  // radarr_get_history
  if (isToolEnabled("radarr_get_history")) {
    server.registerTool(
      "radarr_get_history",
      {
        title: "Get download history for movies",
        description:
          "Get the download history showing grabbed, downloaded, failed, and deleted events. Use eventType to filter (e.g. 'grabbed', 'downloadFolderImported', 'downloadFailed', 'movieFileDeleted').",
        inputSchema: {
          page: z.number().optional().default(1).describe("Page number"),
          pageSize: z.number().optional().default(20).describe(
            "Number of results per page",
          ),
          sortKey: z.string().optional().default("date").describe(
            "Field to sort by",
          ),
          sortDirection: z.enum(["ascending", "descending"]).optional()
            .default("descending").describe("Sort direction"),
          eventType: z.enum([
            "grabbed",
            "downloadFolderImported",
            "downloadFailed",
            "movieFileDeleted",
          ]).optional().describe(
            "Filter by event type (grabbed, downloadFolderImported, downloadFailed, movieFileDeleted)",
          ),
          includeMovie: z.boolean().optional().default(false).describe(
            "Whether to include movie data in results",
          ),
        },
        outputSchema: RadarrHistoryPageOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_get_history", async (args) => {
        const results = await radarrClient.getHistory(
          config,
          args.page,
          args.pageSize,
          args.sortKey,
          args.sortDirection,
          args.eventType === undefined
            ? undefined
            : RADARR_PAGINATED_HISTORY_EVENT_TYPE_IDS[args.eventType],
          args.includeMovie,
        );
        const structured = {
          page: results.page,
          pageSize: results.pageSize,
          totalRecords: results.totalRecords,
          returned: results.records.length,
          records: results.records,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
          structuredContent: structured,
        };
      }),
    );
  }

  // radarr_get_movie_history
  if (isToolEnabled("radarr_get_movie_history")) {
    server.registerTool(
      "radarr_get_movie_history",
      {
        title: "Get download history for a specific movie",
        description:
          "Get the download history for a specific movie, showing all events like grabs, imports, and failures.",
        inputSchema: {
          movieId: z.number().describe("Movie ID in Radarr"),
          eventType: z.string().optional().describe(
            "Filter by event type",
          ),
          includeMovie: z.boolean().optional().default(false).describe(
            "Whether to include movie data",
          ),
        },
        outputSchema: RadarrHistoryListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_get_movie_history", async (args) => {
        const results = await radarrClient.getMovieHistory(
          config,
          args.movieId,
          args.eventType,
          args.includeMovie,
        );
        const structured = {
          data: results,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
          structuredContent: structured,
        };
      }),
    );
  }

  // radarr_get_calendar
  if (isToolEnabled("radarr_get_calendar")) {
    server.registerTool(
      "radarr_get_calendar",
      {
        title: "Get upcoming movie releases",
        description:
          "Get movies with upcoming physical, digital, or theatrical releases within a date range.",
        inputSchema: {
          start: z.string().optional().describe(
            "Start date (ISO format, optional)",
          ),
          end: z.string().optional().describe(
            "End date (ISO format, optional)",
          ),
          unmonitored: z.boolean().optional().default(false).describe(
            "Include unmonitored movies",
          ),
        },
        outputSchema: RadarrCalendarOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_get_calendar", async (args) => {
        const results = await radarrClient.getCalendar(
          config,
          args.start,
          args.end,
          args.unmonitored,
        );
        const structured = {
          data: results,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
          structuredContent: structured,
        };
      }),
    );
  }

  if (isToolEnabled("radarr_get_releases")) {
    server.registerTool(
      "radarr_get_releases",
      {
        title: "Browse available releases for a movie",
        description:
          "Search indexers for available releases of a specific movie. Returns a list of releases with quality, size, seeders, and approval status. Use radarr_grab_release to download a specific release.",
        inputSchema: { movieId: z.number().describe("Movie ID in Radarr") },
        outputSchema: { data: z.array(z.record(z.string(), z.unknown())) },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_get_releases", async (args) => {
        const results = await radarrClient.getReleases(config, args.movieId);
        const structured = {
          data: results,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
          structuredContent: structured,
        };
      }),
    );
  }

  if (isToolEnabled("radarr_grab_release")) {
    server.registerTool(
      "radarr_grab_release",
      {
        title: "Download a specific release for a movie",
        description:
          "Grab (download) a specific release found via radarr_get_releases. Requires the guid and indexerId from the release.",
        inputSchema: {
          guid: z.string().describe("Release GUID from radarr_get_releases"),
          indexerId: z.number().describe(
            "Indexer ID from radarr_get_releases",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { openWorldHint: false },
      },
      wrapToolHandler("radarr_grab_release", async (args) => {
        await radarrClient.grabRelease(config, args.guid, args.indexerId);
        const result = { message: "Release grabbed successfully" };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("radarr_delete_queue_item")) {
    server.registerTool(
      "radarr_delete_queue_item",
      {
        title: "Remove an item from the download queue",
        description:
          "Remove a stuck or failed item from the download queue. Optionally blocklist the release or skip re-download.",
        inputSchema: {
          id: z.number().describe("Queue item ID"),
          removeFromClient: z.boolean().optional().default(true).describe(
            "Remove from download client",
          ),
          blocklist: z.boolean().optional().default(false).describe(
            "Add release to blocklist",
          ),
          skipRedownload: z.boolean().optional().default(false).describe(
            "Skip automatic re-download",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { destructiveHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_delete_queue_item", async (args) => {
        await radarrClient.deleteQueueItem(
          config,
          args.id,
          args.removeFromClient,
          args.blocklist,
          args.skipRedownload,
        );
        const result = {
          message: `Queue item ${args.id} removed successfully`,
        };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("radarr_grab_queue_item")) {
    server.registerTool(
      "radarr_grab_queue_item",
      {
        title: "Force download a queue item",
        description: "Force download a specific item in the queue.",
        inputSchema: { id: z.number().describe("Queue item ID") },
        outputSchema: { message: z.string() },
        annotations: { openWorldHint: false },
      },
      wrapToolHandler("radarr_grab_queue_item", async (args) => {
        await radarrClient.grabQueueItem(config, args.id);
        const result = {
          message: `Queue item ${args.id} grab initiated successfully`,
        };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("radarr_search_all_missing")) {
    server.registerTool(
      "radarr_search_all_missing",
      {
        title: "Search for all missing movies",
        description:
          "Trigger a backlog search for all monitored movies that are missing. This searches indexers for every missing movie at once.",
        inputSchema: {},
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("radarr_search_all_missing", async () => {
        await radarrClient.searchAllMissing(config);
        const result = {
          message: "Search for all missing movies initiated successfully",
        };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("radarr_mark_failed")) {
    server.registerTool(
      "radarr_mark_failed",
      {
        title: "Mark a download history item as failed",
        description:
          "Mark a download as failed, which triggers Radarr to search for and grab a replacement release.",
        inputSchema: {
          historyId: z.number().describe(
            "History record ID from radarr_get_history",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { openWorldHint: false },
      },
      wrapToolHandler("radarr_mark_failed", async (args) => {
        await radarrClient.markHistoryFailed(config, args.historyId);
        const result = {
          message:
            `History item ${args.historyId} marked as failed, re-download triggered`,
        };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }
}
