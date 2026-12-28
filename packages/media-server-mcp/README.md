# @wyattjoh/media-server-mcp

The main Model Context Protocol (MCP) server that provides AI assistants with tools to manage Radarr, Sonarr, and Plex media servers, and access TMDB data.

## Installation

### JSR (Recommended)

Add to your MCP servers configuration:

#### Stdio Mode (Default)

```json
{
  "mcpServers": {
    "media-server": {
      "command": "deno",
      "args": ["run", "--allow-all", "jsr:@wyattjoh/media-server-mcp"],
      "env": {
        "RADARR_URL": "http://localhost:7878",
        "RADARR_API_KEY": "your-radarr-api-key",
        "SONARR_URL": "http://localhost:8989",
        "SONARR_API_KEY": "your-sonarr-api-key",
        "TMDB_API_KEY": "your-tmdb-api-key",
        "PLEX_URL": "http://localhost:32400",
        "PLEX_API_KEY": "your-plex-api-key"
      }
    }
  }
}
```

#### SSE Mode (HTTP Server-Sent Events)

For HTTP-based MCP connections using Server-Sent Events. **Note: SSE mode requires authentication for security.**

SSE mode runs as an HTTP server that you start yourself, not as a command launched by the MCP client:

```bash
RADARR_URL="http://localhost:7878" \
RADARR_API_KEY="your-radarr-api-key" \
SONARR_URL="http://localhost:8989" \
SONARR_API_KEY="your-sonarr-api-key" \
TMDB_API_KEY="your-tmdb-api-key" \
PLEX_URL="http://localhost:32400" \
PLEX_API_KEY="your-plex-api-key" \
MCP_AUTH_TOKEN="your-secure-auth-token" \
deno run --allow-all jsr:@wyattjoh/media-server-mcp --sse
```

Point the client at `http://localhost:3000/sse` with the header `Authorization: Bearer your-secure-auth-token`.

Or specify a custom port:

```bash
deno run --allow-all jsr:@wyattjoh/media-server-mcp --sse --port 4000
```

## Command Line Options

The server supports the following command line options:

- `--sse` - Run the deprecated legacy SSE transport instead of stdio
- `--http` - Run dual-era Streamable HTTP, supporting MCP 2026-07-28 and the 2025-era stateless compatibility path
- `-p, --port <port>` - Port to run an HTTP server on (default: 3000)
- `--host <host>` - Host to bind the Streamable HTTP server to (default: `0.0.0.0`); ignored in SSE mode
- `--debug` - Enable debug logging
- `--help` - Show help information
- `--version` - Show version information

### Examples

```bash
# Run in stdio mode (default)
deno run --allow-all jsr:@wyattjoh/media-server-mcp

# Run in Streamable HTTP mode on the default port (without MCP_AUTH_TOKEN, bind to loopback)
deno run --allow-all jsr:@wyattjoh/media-server-mcp --http --host 127.0.0.1

# Run the legacy SSE transport on a custom port
deno run --allow-all jsr:@wyattjoh/media-server-mcp --sse --port 8080
```

## Media File Tools

- `radarr_get_movie_files`, `radarr_delete_movie_file`, `radarr_delete_movie_files`
- `sonarr_get_episode_files`, `sonarr_delete_episode_file`, `sonarr_delete_episode_files`

These belong to the `library-management` branch. The delete tools remove files from disk and are not executable in Code Mode.

## Plex Tools

- `plex_search`
- `plex_get_libraries`, `plex_get_library_items`, `plex_get_metadata`
- `plex_get_accounts`, `plex_get_playback_history`, `plex_get_watch_history`
- `plex_get_collections`, `plex_get_collection_items`, `plex_create_collection`, `plex_add_to_collection`, `plex_remove_from_collection`, `plex_delete_collection`
- `plex_get_capabilities`, `plex_refresh_library`

These tools search and browse libraries, report playback history, manage collections, and report server information. `plex_search` belongs to the `discovery-add` branch, which the default profile enables. `plex_get_capabilities` and `plex_refresh_library` belong to `system-maintenance`, and the rest to `library-management`. The refresh, create, add, remove, and delete tools are not executable in Code Mode.

## SSE Mode Endpoints

When running in SSE mode, the following HTTP endpoints are available:

- `GET /sse` - Server-Sent Events stream for MCP communication
- `POST /messages?sessionId=<uuid>` - Client-to-server message endpoint
- `GET /health` - Health check endpoint

### SSE Mode Authentication

SSE mode requires Bearer token authentication for security. All HTTP endpoints except `/health` require a valid Authorization header:

```bash
Authorization: Bearer your-secure-auth-token
```

**Authentication Requirements:**

- Set the `MCP_AUTH_TOKEN` environment variable when running in SSE mode
- Include the Bearer token in all HTTP requests to `/sse` and `/messages` endpoints
- The `/health` endpoint remains unauthenticated for monitoring purposes
- Missing or invalid tokens result in 401 Unauthorized responses

**Example authenticated request:**

```bash
# Connect to SSE endpoint with authentication
curl -H "Authorization: Bearer your-secure-auth-token" \
     "http://localhost:3000/sse"
```

### SSE Mode Usage Notes

- **HTTP Implementation**: SSE mode uses Node.js's built-in `http` module for maximum compatibility with the MCP SDK's SSE transport
- **Deprecated Transport**: SSE mode uses the MCP SDK's SSE transport, which is deprecated in favor of Streamable HTTP in newer MCP versions
- **Session Management**: Each client connection requires a unique session ID (UUID)
- **CORS Support**: The server includes CORS headers for browser-based clients, including Authorization header support
- **Connection Testing**: Use the `/health` endpoint to verify server status and active sessions

## Environment Variables

The following environment variables can be configured:

### Service Configuration (at least one required)

- `RADARR_URL` - Radarr server URL (e.g., `http://localhost:7878`)
- `RADARR_API_KEY` - Radarr API key (found in Settings → General → Security)
- `SONARR_URL` - Sonarr server URL (e.g., `http://localhost:8989`)
- `SONARR_API_KEY` - Sonarr API key (found in Settings → General → Security)
- `TMDB_API_KEY` - TMDB API key (get free account at [TMDB](https://www.themoviedb.org/))
- `PLEX_URL` - Plex server URL (e.g., `http://localhost:32400`)
- `PLEX_API_KEY` - Plex authentication token (X-Plex-Token)

### Security Configuration

- `MCP_AUTH_TOKEN` - Required for SSE mode and for Streamable HTTP bound to a non-loopback host. Bearer token for HTTP authentication.
- `MCP_ALLOWED_ORIGINS` - Optional comma-separated list of browser Origin hostnames allowed in Streamable HTTP mode. Defaults to `localhost,127.0.0.1,[::1]`; requests without an `Origin` header remain allowed for non-browser MCP clients.

### Example Environment Setup

```bash
# Service URLs and API keys
export RADARR_URL="http://localhost:7878"
export RADARR_API_KEY="your-radarr-api-key"
export SONARR_URL="http://localhost:8989" 
export SONARR_API_KEY="your-sonarr-api-key"
export TMDB_API_KEY="your-tmdb-api-key"
export PLEX_URL="http://localhost:32400"
export PLEX_API_KEY="your-plex-api-key"

# Authentication token (required for SSE and remote HTTP bindings)
export MCP_AUTH_TOKEN="$(openssl rand -base64 32)"

# Optional browser clients served from non-local origins
export MCP_ALLOWED_ORIGINS="mcp.example.com"

# Run in SSE mode
deno run --allow-all jsr:@wyattjoh/media-server-mcp --sse
```

## Dependencies

This package uses the following client libraries:

- [@wyattjoh/radarr](../radarr/) - Radarr API client
- [@wyattjoh/sonarr](../sonarr/) - Sonarr API client
- [@wyattjoh/tmdb](../tmdb/) - TMDB API client
- [@wyattjoh/plex](../plex/) - Plex API client

## Development

```bash
# Run development server (stdio mode)
deno task dev

# Run development server (Streamable HTTP mode)
deno task dev:http

# Run development server (legacy SSE mode)
deno task dev:sse

# Run production server (stdio mode)
deno task start

# Run production server (Streamable HTTP mode)
deno task start:http

# Run production server (legacy SSE mode)
deno task start:sse

# Run tests
deno test --allow-run=deno --allow-net --allow-env

# Type check
deno check

# Lint
deno lint

# Format code
deno fmt
```

## License

MIT
