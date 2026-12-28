# @wyattjoh/sonarr

A TypeScript client library for the Sonarr API, providing a clean and type-safe interface for managing TV series.

## Features

- 📺 Complete Sonarr API v3 support
- 📝 Full TypeScript support with comprehensive types
- 🔍 Advanced filtering and sorting capabilities
- ⚡ Functional programming approach (no classes)
- 🛡️ Built-in validation error handling
- 📅 Episode and season management

## Installation

```bash
deno add jsr:@wyattjoh/sonarr
```

## Quick Start

```typescript
import {
  addSeries,
  createSonarrConfig,
  getSeries,
  searchSeries,
} from "@wyattjoh/sonarr";

// Create configuration
const config = createSonarrConfig(
  "http://localhost:8989",
  "your-api-key",
);

// Search for TV series
const searchResults = await searchSeries(config, "Breaking Bad");
console.log(searchResults.data[0]?.title);

// Get all series with filtering and sorting. The second and third arguments
// are the pagination limit and skip.
const series = await getSeries(
  config,
  undefined,
  undefined,
  { monitored: true },
  { field: "title", direction: "asc" },
);
console.log(series.total, series.data[0]?.title);

// Add a series
await addSeries(config, {
  tvdbId: 81189,
  title: "Breaking Bad",
  qualityProfileId: 1,
  rootFolderPath: "/tv",
  seasons: [
    { seasonNumber: 1, monitored: true },
    { seasonNumber: 2, monitored: true },
  ],
  languageProfileId: 1,
  monitored: true,
  seasonFolder: true,
  seriesType: "standard",
  tags: [],
  addOptions: {
    ignoreEpisodesWithFiles: false,
    ignoreEpisodesWithoutFiles: false,
    searchForMissingEpisodes: false,
  },
});
```

## Parsing Release Titles

`parseTitle` calls `GET /api/v3/parse`. `parsedEpisodeInfo` is absent when the
title cannot be parsed, and `series` is absent when no series in your library
matches. The optional third argument is a file path, which Sonarr parses instead
of the title. Pass a non-blank title: Sonarr returns an empty response otherwise.

```typescript
import { createSonarrConfig, parseTitle } from "@wyattjoh/sonarr";

const config = createSonarrConfig("http://localhost:8989", "your-api-key");

const result = await parseTitle(
  config,
  "Breaking.Bad.S01E01.1080p.BluRay.x264-GROUP",
);
console.log(result.parsedEpisodeInfo?.seasonNumber, result.series?.title);
```

## Episode files

```typescript
import {
  createSonarrConfig,
  deleteEpisodeFile,
  deleteEpisodeFiles,
  getEpisodeFile,
  getEpisodeFiles,
} from "@wyattjoh/sonarr";

const config = createSonarrConfig("http://localhost:8989", "your-api-key");

const files = await getEpisodeFiles(config, { seriesId: 1 });
const file = await getEpisodeFile(config, files[0].id);

// Deletes remove the files from disk (or move them to the recycle bin).
await deleteEpisodeFile(config, file.id);
// All IDs in one call must belong to the same series.
await deleteEpisodeFiles(config, [2, 3]);
```

## License

MIT
