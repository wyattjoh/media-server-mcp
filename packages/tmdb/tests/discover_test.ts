import { assertEquals } from "@std/assert";
import { createTMDBConfig, discoverMovies, discoverTV } from "../mod.ts";

async function captureQuery(
  request: () => Promise<unknown>,
): Promise<Record<string, string>> {
  let url: URL | undefined;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (input: string | URL | Request): Promise<Response> => {
    url = new URL(input instanceof Request ? input.url : input);
    return Promise.resolve(Response.json({ results: [] }));
  };

  try {
    await request();
  } finally {
    globalThis.fetch = originalFetch;
  }

  return Object.fromEntries(url?.searchParams ?? []);
}

const config = createTMDBConfig("test-api-key");

Deno.test("discoverMovies - sends range filters under TMDB names", async () => {
  const query = await captureQuery(() =>
    discoverMovies(config, {
      release_date_gte: "2020-01-01",
      release_date_lte: "2020-12-31",
      vote_average_gte: 0,
      vote_average_lte: 9.5,
      vote_count_gte: 100,
      with_runtime_gte: 90,
      with_runtime_lte: 120,
      with_genres: "28,12",
    })
  );

  assertEquals(query, {
    "release_date.gte": "2020-01-01",
    "release_date.lte": "2020-12-31",
    "vote_average.gte": "0",
    "vote_average.lte": "9.5",
    "vote_count.gte": "100",
    "with_runtime.gte": "90",
    "with_runtime.lte": "120",
    with_genres: "28,12",
  });
});

Deno.test("discoverTV - sends range filters under TMDB names", async () => {
  const query = await captureQuery(() =>
    discoverTV(config, {
      first_air_date_gte: "2020-01-01",
      first_air_date_lte: "2020-12-31",
      vote_average_gte: 0,
      vote_average_lte: 9.5,
      vote_count_gte: 100,
      with_runtime_gte: 20,
      with_runtime_lte: 60,
      with_networks: "213",
    })
  );

  assertEquals(query, {
    "first_air_date.gte": "2020-01-01",
    "first_air_date.lte": "2020-12-31",
    "vote_average.gte": "0",
    "vote_average.lte": "9.5",
    "vote_count.gte": "100",
    "with_runtime.gte": "20",
    "with_runtime.lte": "60",
    with_networks: "213",
  });
});

Deno.test("discover - omits undefined options", async () => {
  // Untyped callers can pass explicit undefined despite exactOptionalPropertyTypes.
  const options = { page: 2, vote_average_gte: undefined } as object;

  assertEquals(
    await captureQuery(() => discoverMovies(config, options)),
    { page: "2" },
  );
  assertEquals(
    await captureQuery(() => discoverTV(config, options)),
    { page: "2" },
  );
});
