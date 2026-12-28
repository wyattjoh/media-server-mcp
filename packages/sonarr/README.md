# @wyattjoh/sonarr

A TypeScript client library for the Sonarr API, providing a clean and type-safe interface for managing TV series.

## Features

- 📺 Complete Sonarr API v3 support
- 📝 Full TypeScript support with comprehensive types
- 🔍 Advanced filtering and sorting capabilities
- ⚡ Functional programming approach (no classes)
- 🛡️ Built-in validation error handling
- 📅 Episode and season management
- 🔧 Configurable with environment variables

## Installation

```bash
deno add @wyattjoh/sonarr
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
const searchResults = await searchSeries(config, { term: "Breaking Bad" });

// Get all series with filtering
const series = await getSeries(config, {
  filters: { monitored: true },
  sort: { field: "title", direction: "asc" },
});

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

## License

MIT
