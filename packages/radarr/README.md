# @wyattjoh/radarr

A TypeScript client library for the Radarr API, providing a clean and type-safe interface for managing movies.

## Features

- 🎬 Complete Radarr API v3 support
- 📝 Full TypeScript support with comprehensive types
- 🔍 Advanced filtering and sorting capabilities
- ⚡ Functional programming approach (no classes)
- 🛡️ Built-in validation error handling

## Installation

```bash
deno add jsr:@wyattjoh/radarr
```

## Quick Start

```typescript
import {
  addMovie,
  createRadarrConfig,
  getMovies,
  searchMovie,
} from "@wyattjoh/radarr";

// Create configuration
const config = createRadarrConfig(
  "http://localhost:7878",
  "your-api-key",
);

// Search for movies
const searchResults = await searchMovie(config, "Inception");
console.log(searchResults.data[0]?.title);

// Get all movies with filtering and sorting. The second and third arguments
// are the pagination limit and skip.
const movies = await getMovies(
  config,
  undefined,
  undefined,
  { hasFile: true },
  { field: "title", direction: "asc" },
);
console.log(movies.total, movies.data[0]?.title);

// Add a movie
await addMovie(config, {
  tmdbId: 27205,
  title: "Inception",
  year: 2010,
  qualityProfileId: 1,
  rootFolderPath: "/movies",
  minimumAvailability: "released",
  monitored: true,
  tags: [],
  searchForMovie: false,
});
```

## Parsing Release Titles

`parseTitle` calls `GET /api/v3/parse`. `parsedMovieInfo` is absent when the
title cannot be parsed, and `movie` is absent when no movie in your library
matches. Pass a non-blank title: Radarr returns an empty response otherwise.

```typescript
import { createRadarrConfig, parseTitle } from "@wyattjoh/radarr";

const config = createRadarrConfig("http://localhost:7878", "your-api-key");

const result = await parseTitle(
  config,
  "Inception.2010.1080p.BluRay.x264-GROUP",
);
console.log(result.parsedMovieInfo?.year, result.movie?.title);
```

## Movie files

```typescript
import {
  createRadarrConfig,
  deleteMovieFile,
  deleteMovieFiles,
  getMovieFile,
  getMovieFiles,
} from "@wyattjoh/radarr";

const config = createRadarrConfig("http://localhost:7878", "your-api-key");

const files = await getMovieFiles(config, { movieIds: [1] });
const file = await getMovieFile(config, files[0].id);

// Deletes remove the files from disk (or move them to the recycle bin).
await deleteMovieFile(config, file.id);
// All IDs in one call must belong to the same movie.
await deleteMovieFiles(config, [2, 3]);
```

## License

MIT
