import { assertEquals, assertRejects } from "@std/assert";
import { stub } from "@std/testing/mock";
import {
  createRadarrConfig,
  deleteMovieFile,
  deleteMovieFiles,
  getMovieFile,
  getMovieFiles,
} from "../mod.ts";

const config = createRadarrConfig("http://localhost", "test-key");
const api = "http://localhost/api/v3/moviefile";

function stubFetch(body: unknown) {
  return stub(
    globalThis,
    "fetch",
    (_input: string | URL | Request, _init?: RequestInit) =>
      Promise.resolve(Response.json(body)),
  );
}

Deno.test("getMovieFiles - lists by movie IDs or file IDs", async () => {
  using fetchStub = stubFetch([{ id: 1 }]);

  assertEquals((await getMovieFiles(config, { movieIds: [7, 8] }))[0]?.id, 1);
  await getMovieFiles(config, { movieFileIds: [1, 2] });

  assertEquals(fetchStub.calls.map((call) => String(call.args[0])), [
    `${api}?movieId=7&movieId=8`,
    `${api}?movieFileIds=1&movieFileIds=2`,
  ]);
});

Deno.test("getMovieFiles - requires a filter before any request", async () => {
  using fetchStub = stubFetch([]);

  await assertRejects(() => getMovieFiles(config, {}), Error, "required");
  await assertRejects(
    () => getMovieFiles(config, { movieFileIds: [] }),
    Error,
    "required",
  );
  assertEquals(fetchStub.calls.length, 0);
});

Deno.test("getMovieFile and deleteMovieFile - use the file ID", async () => {
  using fetchStub = stubFetch({ id: 3 });

  assertEquals((await getMovieFile(config, 3)).id, 3);
  await deleteMovieFile(config, 3);

  assertEquals(
    fetchStub.calls.map((call) => [
      String(call.args[0]),
      call.args[1]?.method ?? "GET",
    ]),
    [[`${api}/3`, "GET"], [`${api}/3`, "DELETE"]],
  );
});

Deno.test("deleteMovieFiles - sends the IDs in the body", async () => {
  using fetchStub = stubFetch({});

  await deleteMovieFiles(config, [1, 2]);

  const [url, init] = fetchStub.calls[0]!.args;
  assertEquals(String(url), `${api}/bulk`);
  assertEquals(init?.method, "DELETE");
  assertEquals(JSON.parse(String(init?.body)), { movieFileIds: [1, 2] });
});

Deno.test("deleteMovieFiles - rejects an empty list before any request", async () => {
  using fetchStub = stubFetch({});

  await assertRejects(() => deleteMovieFiles(config, []), Error, "At least");
  assertEquals(fetchStub.calls.length, 0);
});
