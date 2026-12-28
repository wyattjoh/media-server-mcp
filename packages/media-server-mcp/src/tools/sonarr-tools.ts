import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { SonarrConfig, SonarrSeries } from "@wyattjoh/sonarr";
import * as sonarrClient from "@wyattjoh/sonarr";
import { withStrictInputSchemas, wrapToolHandler } from "./tool-wrapper.ts";

const SONARR_PAGINATED_HISTORY_EVENT_TYPE_IDS = {
  grabbed: 1,
  downloadFolderImported: 3,
  downloadFailed: 4,
  episodeFileDeleted: 5,
} as const;

const SonarrSeriesOutputSchema = z.object({
  id: z.number().optional(),
  tvdbId: z.number(),
  title: z.string(),
  year: z.number(),
}).catchall(z.unknown());

const SonarrEpisodeOutputSchema = z.object({
  id: z.number().optional(),
  seriesId: z.number(),
  seasonNumber: z.number(),
  episodeNumber: z.number(),
  title: z.string().optional(),
  series: SonarrSeriesOutputSchema.nullish(),
}).catchall(z.unknown());

const SonarrHistoryOutputSchema = z.object({
  id: z.number(),
  seriesId: z.number(),
  episodeId: z.number(),
  eventType: z.string(),
  date: z.string(),
  series: SonarrSeriesOutputSchema.nullish(),
  episode: SonarrEpisodeOutputSchema.nullish(),
}).catchall(z.unknown());

const SonarrQueueItemOutputSchema = z.object({
  id: z.number().optional(),
  seriesId: z.number().optional(),
  episodeId: z.number().optional(),
  title: z.string().optional(),
}).catchall(z.unknown());

const SonarrSeriesListOutputSchema = z.object({
  data: z.array(SonarrSeriesOutputSchema),
  total: z.number(),
  returned: z.number(),
  skip: z.number(),
  limit: z.number().optional(),
}).catchall(z.unknown());

const SonarrEpisodeListOutputSchema = z.object({
  data: z.array(SonarrEpisodeOutputSchema),
  total: z.number(),
  returned: z.number(),
  skip: z.number(),
  limit: z.number().optional(),
}).catchall(z.unknown());

const SonarrQueueOutputSchema = z.object({
  data: z.array(SonarrQueueItemOutputSchema),
  total: z.number(),
  returned: z.number(),
  skip: z.number(),
  limit: z.number().optional(),
}).catchall(z.unknown());

const SonarrEpisodePageOutputSchema = z.object({
  page: z.number(),
  pageSize: z.number(),
  totalRecords: z.number(),
  returned: z.number(),
  records: z.array(SonarrEpisodeOutputSchema),
}).catchall(z.unknown());

const SonarrHistoryPageOutputSchema = z.object({
  page: z.number(),
  pageSize: z.number(),
  totalRecords: z.number(),
  returned: z.number(),
  records: z.array(SonarrHistoryOutputSchema),
}).catchall(z.unknown());

const SonarrHistoryListOutputSchema = z.object({
  data: z.array(SonarrHistoryOutputSchema),
}).catchall(z.unknown());

const SonarrEpisodeFileListOutputSchema = z.object({
  data: z.array(
    z.object({ id: z.number(), seriesId: z.number() }).catchall(z.unknown()),
  ),
}).catchall(z.unknown());

export function createSonarrTools(
  server: McpServer,
  config: Readonly<SonarrConfig>,
  isToolEnabled: (toolName: string) => boolean,
): void {
  server = withStrictInputSchemas(server);
  // sonarr_search_series
  if (isToolEnabled("sonarr_search_series")) {
    server.registerTool(
      "sonarr_search_series",
      {
        title: "Search for TV series",
        description: "Search for TV series",
        inputSchema: {
          term: z.string().describe("TV series title to search for"),
          limit: z.number().optional().describe(
            "Maximum number of results to return",
          ),
          skip: z.number().optional().describe(
            "Number of results to skip (for pagination)",
          ),
        },
        outputSchema: SonarrSeriesListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_search_series", async (args) => {
        const results = await sonarrClient.searchSeries(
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

  // sonarr_add_series
  if (isToolEnabled("sonarr_add_series")) {
    server.registerTool(
      "sonarr_add_series",
      {
        title: "Add a TV series to Sonarr",
        description: "Add a TV series to Sonarr",
        inputSchema: {
          tvdbId: z.number().describe("The TVDB ID"),
          title: z.string().describe("Series title"),
          qualityProfileId: z.number().describe("Quality profile ID to use"),
          rootFolderPath: z.string().describe(
            "Root folder path where series should be stored",
          ),
          monitored: z.boolean().optional().default(true).describe(
            "Whether to monitor the series",
          ),
          seasonFolder: z.boolean().optional().default(true).describe(
            "Whether to use season folders",
          ),
          seriesType: z.enum(["standard", "daily", "anime"]).optional().default(
            "standard",
          ).describe("Type of series"),
          languageProfileId: z.number().optional().describe(
            "Language profile ID to use",
          ),
          tags: z.array(z.number()).optional().describe(
            "Tag IDs to apply to the series",
          ),
          seasons: z.array(z.strictObject({
            seasonNumber: z.number(),
            monitored: z.boolean(),
          }, { error: () => "Invalid tool input" })).optional().describe(
            "Seasons to monitor",
          ),
          searchForMissingEpisodes: z.boolean().optional().default(false)
            .describe("Whether to search for missing episodes after adding"),
        },
        outputSchema: z.object({}).catchall(z.unknown()),
        annotations: { openWorldHint: false },
      },
      wrapToolHandler("sonarr_add_series", async (args) => {
        const params = {
          ...args,
          languageProfileId: args.languageProfileId || undefined,
          monitored: args.monitored ?? undefined,
          seasonFolder: args.seasonFolder ?? undefined,
          seriesType: args.seriesType || undefined,
          tags: args.tags || undefined,
          seasons: args.seasons || undefined,
          addOptions: args.searchForMissingEpisodes !== undefined
            ? {
              searchForMissingEpisodes: args.searchForMissingEpisodes,
              ignoreEpisodesWithFiles: undefined,
              ignoreEpisodesWithoutFiles: undefined,
            }
            : undefined,
        };
        const result = await sonarrClient.addSeries(config, params);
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

  // sonarr_delete_series
  if (isToolEnabled("sonarr_delete_series")) {
    server.registerTool(
      "sonarr_delete_series",
      {
        title: "Delete a TV series from Sonarr",
        description: "Delete a TV series from Sonarr",
        inputSchema: {
          id: z.number().describe("Series ID in Sonarr"),
          deleteFiles: z.boolean().optional().default(false).describe(
            "Whether to delete series files",
          ),
          addImportExclusion: z.boolean().optional().default(false).describe(
            "Whether to add import exclusion",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { destructiveHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_delete_series", async (args) => {
        await sonarrClient.deleteSeries(
          config,
          args.id,
          args.deleteFiles,
          args.addImportExclusion,
        );
        const result = { message: `Series ${args.id} deleted successfully` };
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

  // sonarr_update_episode_monitoring
  if (isToolEnabled("sonarr_update_episode_monitoring")) {
    server.registerTool(
      "sonarr_update_episode_monitoring",
      {
        title: "Update episode monitoring status",
        description: "Update episode monitoring status",
        inputSchema: {
          episodeIds: z.array(z.number()).describe(
            "Episode IDs to monitor/unmonitor",
          ),
          monitored: z.boolean().describe(
            "Whether to monitor or unmonitor the episodes",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_update_episode_monitoring", async (args) => {
        await sonarrClient.updateEpisodeMonitoring(
          config,
          args.episodeIds,
          args.monitored,
        );
        const result = {
          message:
            `Episode monitoring updated for ${args.episodeIds.length} episodes`,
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

  if (isToolEnabled("sonarr_get_episode_files")) {
    server.registerTool(
      "sonarr_get_episode_files",
      {
        title: "List episode files in Sonarr",
        description:
          "List episode files with their file IDs, paths, sizes and quality. Provide seriesId or episodeFileIds; episodeFileIds is ignored when seriesId is given.",
        inputSchema: {
          seriesId: z.number().int().optional().describe(
            "Series ID in Sonarr",
          ),
          episodeFileIds: z.array(z.number().int()).min(1).optional().describe(
            "Episode file IDs",
          ),
        },
        outputSchema: SonarrEpisodeFileListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_episode_files", async (args) => {
        const files = await sonarrClient.getEpisodeFiles(config, {
          seriesId: args.seriesId,
          episodeFileIds: args.episodeFileIds,
        });
        const result = { data: files };
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("sonarr_delete_episode_file")) {
    server.registerTool(
      "sonarr_delete_episode_file",
      {
        title: "Delete an episode file from disk",
        description:
          "Delete an episode file. The file is removed from disk (or moved to the Sonarr recycle bin if one is configured).",
        inputSchema: {
          id: z.number().int().describe(
            "Episode file ID from sonarr_get_episode_files",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { destructiveHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_delete_episode_file", async (args) => {
        await sonarrClient.deleteEpisodeFile(config, args.id);
        const result = {
          message: `Episode file ${args.id} deleted successfully`,
        };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("sonarr_delete_episode_files")) {
    server.registerTool(
      "sonarr_delete_episode_files",
      {
        title: "Delete multiple episode files from disk",
        description:
          "Delete several episode files at once. The files are removed from disk (or moved to the Sonarr recycle bin if one is configured). All IDs must belong to the same series; the call is refused and nothing is deleted if they do not or if any ID is not found.",
        inputSchema: {
          episodeFileIds: z.array(z.number().int()).min(1).describe(
            "Episode file IDs from sonarr_get_episode_files, all from one series",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { destructiveHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_delete_episode_files", async (args) => {
        // Upstream deletes every file against the first file's series, so
        // verify that all IDs share one before deleting anything.
        const files = await sonarrClient.getEpisodeFiles(config, {
          episodeFileIds: args.episodeFileIds,
        });
        const foundIds = new Set(files.map((file) => file.id));
        const missingIds = args.episodeFileIds.filter((id) =>
          !foundIds.has(id)
        );
        if (missingIds.length > 0) {
          throw new Error(
            `Nothing deleted: episode file IDs not found: ${
              missingIds.join(", ")
            }`,
          );
        }
        const seriesIds = [...new Set(files.map((file) => file.seriesId))];
        if (seriesIds.length > 1) {
          throw new Error(
            `Nothing deleted: the episode files span more than one series (series IDs ${
              seriesIds.join(", ")
            }). Delete each series's files separately.`,
          );
        }

        await sonarrClient.deleteEpisodeFiles(config, args.episodeFileIds);
        const result = {
          message:
            `${args.episodeFileIds.length} episode file(s) deleted successfully`,
        };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }

  // sonarr_refresh_series
  if (isToolEnabled("sonarr_refresh_series")) {
    server.registerTool(
      "sonarr_refresh_series",
      {
        title: "Refresh metadata for a specific series",
        description: "Refresh metadata for a specific series",
        inputSchema: {
          id: z.number().describe("Series ID in Sonarr"),
        },
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_refresh_series", async (args) => {
        await sonarrClient.refreshSeries(config, args.id);
        const result = {
          message: `Series ${args.id} refresh initiated successfully`,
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

  // sonarr_search_series_episodes
  if (isToolEnabled("sonarr_search_series_episodes")) {
    server.registerTool(
      "sonarr_search_series_episodes",
      {
        title: "Search for episodes of a specific series",
        description: "Search for episodes of a specific series",
        inputSchema: {
          id: z.number().describe("Series ID in Sonarr"),
        },
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_search_series_episodes", async (args) => {
        await sonarrClient.searchSeriesEpisodes(config, args.id);
        const result = {
          message:
            `Search for series ${args.id} episodes initiated successfully`,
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

  // sonarr_search_season
  if (isToolEnabled("sonarr_search_season")) {
    server.registerTool(
      "sonarr_search_season",
      {
        title: "Search for episodes of a specific season",
        description: "Search for episodes of a specific season",
        inputSchema: {
          seriesId: z.number().describe("Series ID in Sonarr"),
          seasonNumber: z.number().describe("Season number to search"),
        },
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_search_season", async (args) => {
        await sonarrClient.searchSeason(
          config,
          args.seriesId,
          args.seasonNumber,
        );
        const result = {
          message:
            `Search for series ${args.seriesId} season ${args.seasonNumber} initiated successfully`,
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

  // sonarr_get_series
  if (isToolEnabled("sonarr_get_series")) {
    server.registerTool(
      "sonarr_get_series",
      {
        title: "Get all TV series in the Sonarr library",
        description: "Get all TV series in the Sonarr library",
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
            yearFrom: z.number().optional().describe("Filter by minimum year"),
            yearTo: z.number().optional().describe("Filter by maximum year"),
            monitored: z.boolean().optional().describe(
              "Filter by monitored status",
            ),
            network: z.string().optional().describe(
              "Filter by network (partial match)",
            ),
            seriesType: z.string().optional().describe("Filter by series type"),
            qualityProfileId: z.number().optional().describe(
              "Filter by quality profile ID",
            ),
            tags: z.array(z.number()).optional().describe(
              "Filter by tag IDs (matches any)",
            ),
            status: z.string().optional().describe("Filter by series status"),
            imdbId: z.string().optional().describe("Filter by IMDB ID"),
            tmdbId: z.number().optional().describe("Filter by TMDB ID"),
          }, { error: () => "Invalid tool input" }).optional().describe(
            "Filter options for series",
          ),
          sort: z.strictObject({
            field: z.enum([
              "title",
              "year",
              "added",
              "sizeOnDisk",
              "qualityProfileId",
              "runtime",
              "episodeCount",
            ]).describe("Field to sort by"),
            direction: z.enum(["asc", "desc"]).describe("Sort direction"),
          }, { error: () => "Invalid tool input" }).optional().describe(
            "Sort options for series",
          ),
        },
        outputSchema: SonarrSeriesListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_series", async (args) => {
        const results = await sonarrClient.getSeries(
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

  // sonarr_get_series_by_id
  if (isToolEnabled("sonarr_get_series_by_id")) {
    server.registerTool(
      "sonarr_get_series_by_id",
      {
        title: "Get details of a specific TV series by Sonarr ID or TVDB ID",
        description:
          "Get details of a specific TV series by Sonarr ID or TVDB ID",
        inputSchema: {
          id: z.number().optional().describe("Series ID in Sonarr"),
          tvdbId: z.number().optional().describe("The TV Database (TVDB) ID"),
        },
        outputSchema: SonarrSeriesOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_series_by_id", async (args) => {
        // Validate that exactly one identifier is provided
        if ((args.id === undefined) === (args.tvdbId === undefined)) {
          return {
            content: [{
              type: "text",
              text:
                "Error: Provide either 'id' (Sonarr ID) or 'tvdbId', but not both",
            }],
            isError: true,
          };
        }

        let result;
        if (args.id !== undefined) {
          // Use Sonarr ID
          result = await sonarrClient.getSeriesById(config, args.id);
        } else if (args.tvdbId !== undefined) {
          // Use TVDB ID
          result = await sonarrClient.getSeriesById(config, {
            tvdbId: args.tvdbId,
          });
        }

        if (!result) {
          return {
            content: [{
              type: "text",
              text: `Series not found with ${
                args.id !== undefined
                  ? `Sonarr ID ${args.id}`
                  : `TVDB ID ${args.tvdbId}`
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

  // sonarr_get_episodes
  if (isToolEnabled("sonarr_get_episodes")) {
    server.registerTool(
      "sonarr_get_episodes",
      {
        title: "Get episodes for a specific series",
        description: "Get episodes for a specific series",
        inputSchema: {
          seriesId: z.number().describe("Series ID to get episodes for"),
          seasonNumber: z.number().optional().describe(
            "Specific season number (optional)",
          ),
          limit: z.number().optional().describe(
            "Maximum number of results to return",
          ),
          skip: z.number().optional().describe(
            "Number of results to skip (for pagination)",
          ),
        },
        outputSchema: SonarrEpisodeListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_episodes", async (args) => {
        const results = await sonarrClient.getEpisodes(
          config,
          args.seriesId,
          args.seasonNumber,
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

  // sonarr_get_calendar
  if (isToolEnabled("sonarr_get_calendar")) {
    server.registerTool(
      "sonarr_get_calendar",
      {
        title: "Get upcoming episodes calendar",
        description: "Get upcoming episodes calendar",
        inputSchema: {
          start: z.string().optional().describe(
            "Start date (ISO format, optional)",
          ),
          end: z.string().optional().describe(
            "End date (ISO format, optional)",
          ),
          includeSeries: z.boolean().optional().default(false).describe(
            "Whether to include series information",
          ),
          includeEpisodeFile: z.boolean().optional().default(false).describe(
            "Whether to include episode file information",
          ),
          limit: z.number().optional().describe(
            "Maximum number of results to return",
          ),
          skip: z.number().optional().describe(
            "Number of results to skip (for pagination)",
          ),
        },
        outputSchema: SonarrEpisodeListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_calendar", async (args) => {
        const results = await sonarrClient.getCalendar(
          config,
          args.start,
          args.end,
          args.includeSeries,
          args.includeEpisodeFile,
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

  // sonarr_get_queue
  if (isToolEnabled("sonarr_get_queue")) {
    server.registerTool(
      "sonarr_get_queue",
      {
        title: "Get the download queue",
        description: "Get the download queue",
        inputSchema: {
          limit: z.number().int().positive().optional().describe(
            "Maximum number of results to return",
          ),
          skip: z.number().int().nonnegative().optional().describe(
            "Number of results to skip (for pagination)",
          ),
        },
        outputSchema: SonarrQueueOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_queue", async (args) => {
        const queue = await sonarrClient.getQueuePage(
          config,
          args.limit,
          args.skip,
        );
        const structured = {
          data: queue.records,
          total: queue.totalRecords,
          returned: queue.records.length,
          skip: args.skip ?? 0,
          limit: args.limit,
        };
        return {
          content: [{
            type: "text",
            text: JSON.stringify(structured, null, 2),
          }],
          structuredContent: structured,
        };
      }),
    );
  }

  // sonarr_get_configuration
  if (isToolEnabled("sonarr_get_configuration")) {
    server.registerTool(
      "sonarr_get_configuration",
      {
        title:
          "Get Sonarr configuration including quality profiles and root folders",
        description:
          "Get Sonarr configuration including quality profiles and root folders",
        inputSchema: {},
        outputSchema: {
          qualityProfiles: z.array(z.record(z.string(), z.unknown())),
          rootFolders: z.array(z.record(z.string(), z.unknown())),
        },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_configuration", async () => {
        const [qualityProfiles, rootFolders] = await Promise.all([
          sonarrClient.getQualityProfiles(config),
          sonarrClient.getRootFolders(config),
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

  // sonarr_get_system_status
  if (isToolEnabled("sonarr_get_system_status")) {
    server.registerTool(
      "sonarr_get_system_status",
      {
        title: "Get Sonarr system status",
        description: "Get Sonarr system status",
        inputSchema: {},
        outputSchema: z.object({}).catchall(z.unknown()),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_system_status", async () => {
        const result = await sonarrClient.getSystemStatus(config);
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

  // sonarr_get_health
  if (isToolEnabled("sonarr_get_health")) {
    server.registerTool(
      "sonarr_get_health",
      {
        title: "Get Sonarr health check results",
        description: "Get Sonarr health check results",
        inputSchema: {},
        outputSchema: {
          data: z.array(z.record(z.string(), z.unknown())),
        },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_health", async () => {
        const results = await sonarrClient.getHealth(config);
        const result = {
          data: results,
        };
        return {
          content: [{
            type: "text",
            text: JSON.stringify(results, null, 2),
          }],
          structuredContent: result,
        };
      }),
    );
  }

  // sonarr_update_series
  if (isToolEnabled("sonarr_update_series")) {
    server.registerTool(
      "sonarr_update_series",
      {
        title: "Update a series' settings in Sonarr",
        description: "Update a series' settings in Sonarr",
        inputSchema: {
          id: z.number().describe("Series ID in Sonarr"),
          series: z.object({}).passthrough().describe(
            "Series object with updated fields",
          ),
        },
        outputSchema: z.object({}).catchall(z.unknown()),
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_update_series", async (args) => {
        const series = { ...args.series, id: args.id } as SonarrSeries;
        const result = await sonarrClient.updateSeries(config, series);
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

  // sonarr_get_episode
  if (isToolEnabled("sonarr_get_episode")) {
    server.registerTool(
      "sonarr_get_episode",
      {
        title: "Get details of a specific episode by ID",
        description: "Get details of a specific episode by ID",
        inputSchema: {
          id: z.number().describe("Episode ID in Sonarr"),
        },
        outputSchema: SonarrEpisodeOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_episode", async (args) => {
        const result = await sonarrClient.getEpisodeById(config, args.id);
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

  // sonarr_refresh_all_series
  if (isToolEnabled("sonarr_refresh_all_series")) {
    server.registerTool(
      "sonarr_refresh_all_series",
      {
        title: "Refresh metadata for all series in the library",
        description: "Refresh metadata for all series in the library",
        inputSchema: {},
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_refresh_all_series", async () => {
        await sonarrClient.refreshAllSeries(config);
        const result = {
          message: "Refresh initiated for all series in the library",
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

  // sonarr_search_episodes
  if (isToolEnabled("sonarr_search_episodes")) {
    server.registerTool(
      "sonarr_search_episodes",
      {
        title: "Search for specific episodes by IDs",
        description: "Search for specific episodes by IDs",
        inputSchema: {
          episodeIds: z.array(z.number()).describe(
            "Array of episode IDs to search for",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_search_episodes", async (args) => {
        await sonarrClient.searchEpisodes(config, args.episodeIds);
        const result = {
          message: `Search initiated for ${args.episodeIds.length} episodes`,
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

  // sonarr_disk_scan
  if (isToolEnabled("sonarr_disk_scan")) {
    server.registerTool(
      "sonarr_disk_scan",
      {
        title: "Rescan all series folders for new/missing files",
        description: "Rescan all series folders for new/missing files",
        inputSchema: {},
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_disk_scan", async () => {
        await sonarrClient.diskScan(config);
        const result = {
          message: "Disk scan initiated for all series folders",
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

  if (isToolEnabled("sonarr_get_wanted_missing")) {
    server.registerTool(
      "sonarr_get_wanted_missing",
      {
        title: "Get episodes that are monitored but not yet downloaded",
        description:
          "Get episodes that are monitored but not yet downloaded. Use this to find episodes that should have been downloaded but are still missing.",
        inputSchema: {
          page: z.number().optional().default(1).describe("Page number"),
          pageSize: z.number().optional().default(20).describe(
            "Number of results per page",
          ),
          sortKey: z.string().optional().default("airDateUtc").describe(
            "Field to sort by",
          ),
          sortDirection: z.enum(["ascending", "descending"]).optional()
            .default("descending").describe("Sort direction"),
          includeSeries: z.boolean().optional().default(false).describe(
            "Whether to include series data in results",
          ),
        },
        outputSchema: SonarrEpisodePageOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_wanted_missing", async (args) => {
        const results = await sonarrClient.getWantedMissing(
          config,
          args.page,
          args.pageSize,
          args.sortKey,
          args.sortDirection,
          args.includeSeries,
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

  if (isToolEnabled("sonarr_get_wanted_cutoff")) {
    server.registerTool(
      "sonarr_get_wanted_cutoff",
      {
        title:
          "Get episodes that have been downloaded but don't meet quality cutoff",
        description:
          "Get episodes that have been downloaded but don't meet the quality cutoff. Use this to find episodes that could be upgraded to better quality.",
        inputSchema: {
          page: z.number().optional().default(1).describe("Page number"),
          pageSize: z.number().optional().default(20).describe(
            "Number of results per page",
          ),
          sortKey: z.string().optional().default("airDateUtc").describe(
            "Field to sort by",
          ),
          sortDirection: z.enum(["ascending", "descending"]).optional()
            .default("descending").describe("Sort direction"),
          includeSeries: z.boolean().optional().default(false).describe(
            "Whether to include series data in results",
          ),
        },
        outputSchema: SonarrEpisodePageOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_wanted_cutoff", async (args) => {
        const results = await sonarrClient.getWantedCutoff(
          config,
          args.page,
          args.pageSize,
          args.sortKey,
          args.sortDirection,
          args.includeSeries,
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

  if (isToolEnabled("sonarr_get_history")) {
    server.registerTool(
      "sonarr_get_history",
      {
        title: "Get download history for episodes",
        description:
          "Get the download history showing grabbed, downloaded, failed, and deleted events. Use eventType to filter (e.g. 'grabbed', 'downloadFolderImported', 'downloadFailed', 'episodeFileDeleted').",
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
            "episodeFileDeleted",
          ]).optional().describe(
            "Filter by event type (grabbed, downloadFolderImported, downloadFailed, episodeFileDeleted)",
          ),
          includeSeries: z.boolean().optional().default(false).describe(
            "Whether to include series data",
          ),
          includeEpisode: z.boolean().optional().default(false).describe(
            "Whether to include episode data",
          ),
        },
        outputSchema: SonarrHistoryPageOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_history", async (args) => {
        const results = await sonarrClient.getHistory(
          config,
          args.page,
          args.pageSize,
          args.sortKey,
          args.sortDirection,
          args.eventType === undefined
            ? undefined
            : SONARR_PAGINATED_HISTORY_EVENT_TYPE_IDS[args.eventType],
          args.includeSeries,
          args.includeEpisode,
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

  if (isToolEnabled("sonarr_get_series_history")) {
    server.registerTool(
      "sonarr_get_series_history",
      {
        title: "Get download history for a specific series",
        description:
          "Get the download history for a specific series, optionally filtered by season.",
        inputSchema: {
          seriesId: z.number().describe("Series ID in Sonarr"),
          seasonNumber: z.number().optional().describe(
            "Filter by season number",
          ),
          eventType: z.string().optional().describe(
            "Filter by event type",
          ),
          includeSeries: z.boolean().optional().default(false).describe(
            "Whether to include series data",
          ),
          includeEpisode: z.boolean().optional().default(false).describe(
            "Whether to include episode data",
          ),
        },
        outputSchema: SonarrHistoryListOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_series_history", async (args) => {
        const results = await sonarrClient.getSeriesHistory(
          config,
          args.seriesId,
          args.seasonNumber,
          args.eventType,
          args.includeSeries,
          args.includeEpisode,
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

  if (isToolEnabled("sonarr_get_releases")) {
    server.registerTool(
      "sonarr_get_releases",
      {
        title: "Browse available releases for an episode",
        description:
          "Search indexers for available releases of a specific episode. Returns a list of releases with quality, size, seeders, and approval status. Use sonarr_grab_release to download a specific release.",
        inputSchema: {
          episodeId: z.number().describe("Episode ID in Sonarr"),
        },
        outputSchema: { data: z.array(z.record(z.string(), z.unknown())) },
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_get_releases", async (args) => {
        const results = await sonarrClient.getReleases(config, args.episodeId);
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

  if (isToolEnabled("sonarr_grab_release")) {
    server.registerTool(
      "sonarr_grab_release",
      {
        title: "Download a specific release for an episode",
        description:
          "Grab (download) a specific release found via sonarr_get_releases. Requires the guid and indexerId from the release.",
        inputSchema: {
          guid: z.string().describe("Release GUID from sonarr_get_releases"),
          indexerId: z.number().describe(
            "Indexer ID from sonarr_get_releases",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { openWorldHint: false },
      },
      wrapToolHandler("sonarr_grab_release", async (args) => {
        await sonarrClient.grabRelease(config, args.guid, args.indexerId);
        const result = { message: "Release grabbed successfully" };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("sonarr_delete_queue_item")) {
    server.registerTool(
      "sonarr_delete_queue_item",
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
      wrapToolHandler("sonarr_delete_queue_item", async (args) => {
        await sonarrClient.deleteQueueItem(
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

  if (isToolEnabled("sonarr_grab_queue_item")) {
    server.registerTool(
      "sonarr_grab_queue_item",
      {
        title: "Force download a queue item",
        description: "Force download a specific item in the queue.",
        inputSchema: {
          id: z.number().describe("Queue item ID"),
        },
        outputSchema: { message: z.string() },
        annotations: { openWorldHint: false },
      },
      wrapToolHandler("sonarr_grab_queue_item", async (args) => {
        await sonarrClient.grabQueueItem(config, args.id);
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

  if (isToolEnabled("sonarr_search_all_missing")) {
    server.registerTool(
      "sonarr_search_all_missing",
      {
        title: "Search for all missing episodes",
        description:
          "Trigger a backlog search for all monitored episodes that are missing. This searches indexers for every missing episode at once.",
        inputSchema: {},
        outputSchema: { message: z.string() },
        annotations: { idempotentHint: true, openWorldHint: false },
      },
      wrapToolHandler("sonarr_search_all_missing", async () => {
        await sonarrClient.searchAllMissing(config);
        const result = {
          message: "Search for all missing episodes initiated successfully",
        };
        return {
          content: [{ type: "text", text: result.message }],
          structuredContent: result,
        };
      }),
    );
  }

  if (isToolEnabled("sonarr_mark_failed")) {
    server.registerTool(
      "sonarr_mark_failed",
      {
        title: "Mark a download history item as failed",
        description:
          "Mark a download as failed, which triggers Sonarr to search for and grab a replacement release.",
        inputSchema: {
          historyId: z.number().describe(
            "History record ID from sonarr_get_history",
          ),
        },
        outputSchema: { message: z.string() },
        annotations: { openWorldHint: false },
      },
      wrapToolHandler("sonarr_mark_failed", async (args) => {
        await sonarrClient.markHistoryFailed(config, args.historyId);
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
