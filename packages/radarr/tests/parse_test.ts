import { assertEquals } from "@std/assert";
import { createRadarrConfig, parseTitle } from "../mod.ts";

async function withMockedFetch<T>(
  body: unknown,
  run: () => Promise<T>,
): Promise<{ result: T; request: Request }> {
  const originalFetch = globalThis.fetch;
  let request: Request | undefined;
  globalThis.fetch = (input, init) => {
    request = new Request(input, init);
    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  };

  try {
    const result = await run();
    return { result, request: request! };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

const config = createRadarrConfig("http://localhost:7878", "test-key");

Deno.test("parseTitle - encodes the title and sends the API key", async () => {
  const { request } = await withMockedFetch(
    {},
    () => parseTitle(config, "Law & Order? #1 [1080p]"),
  );

  assertEquals(
    request.url,
    "http://localhost:7878/api/v3/parse?title=Law%20%26%20Order%3F%20%231%20%5B1080p%5D",
  );
  assertEquals(request.method, "GET");
  assertEquals(request.headers.get("X-Api-Key"), "test-key");
});

Deno.test("parseTitle - returns the parsed result", async () => {
  const body = {
    id: 0,
    title: "Inception.2010.1080p.BluRay.x264-GROUP",
    parsedMovieInfo: { movieTitles: ["Inception"], year: 2010 },
    movie: { id: 1, title: "Inception" },
    customFormatScore: 0,
  };
  const { result } = await withMockedFetch(
    body,
    () => parseTitle(config, body.title),
  );

  assertEquals<unknown>(result, body);
});

Deno.test("parseTitle - returns an unmatched title without movie", async () => {
  const body = { id: 0, title: "not a release", customFormatScore: 0 };
  const { result } = await withMockedFetch(
    body,
    () => parseTitle(config, body.title),
  );

  assertEquals(result.title, body.title);
  assertEquals(result.movie, undefined);
  assertEquals(result.parsedMovieInfo, undefined);
});
