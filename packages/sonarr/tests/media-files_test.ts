import { assertEquals, assertRejects } from "@std/assert";
import { stub } from "@std/testing/mock";
import {
  createSonarrConfig,
  deleteEpisodeFile,
  deleteEpisodeFiles,
  getEpisodeFile,
  getEpisodeFiles,
} from "../mod.ts";

const config = createSonarrConfig("http://localhost", "test-key");
const api = "http://localhost/api/v3/episodefile";

function stubFetch(body: unknown) {
  return stub(
    globalThis,
    "fetch",
    (_input: string | URL | Request, _init?: RequestInit) =>
      Promise.resolve(Response.json(body)),
  );
}

Deno.test("getEpisodeFiles - lists by series ID or file IDs", async () => {
  using fetchStub = stubFetch([{ id: 1 }]);

  assertEquals((await getEpisodeFiles(config, { seriesId: 7 }))[0]?.id, 1);
  await getEpisodeFiles(config, { episodeFileIds: [1, 2] });

  assertEquals(fetchStub.calls.map((call) => String(call.args[0])), [
    `${api}?seriesId=7`,
    `${api}?episodeFileIds=1&episodeFileIds=2`,
  ]);
});

Deno.test("getEpisodeFiles - requires a filter before any request", async () => {
  using fetchStub = stubFetch([]);

  await assertRejects(() => getEpisodeFiles(config, {}), Error, "required");
  await assertRejects(
    () => getEpisodeFiles(config, { episodeFileIds: [] }),
    Error,
    "required",
  );
  assertEquals(fetchStub.calls.length, 0);
});

Deno.test("getEpisodeFile and deleteEpisodeFile - use the file ID", async () => {
  using fetchStub = stubFetch({ id: 3 });

  assertEquals((await getEpisodeFile(config, 3)).id, 3);
  await deleteEpisodeFile(config, 3);

  assertEquals(
    fetchStub.calls.map((call) => [
      String(call.args[0]),
      call.args[1]?.method ?? "GET",
    ]),
    [[`${api}/3`, "GET"], [`${api}/3`, "DELETE"]],
  );
});

Deno.test("deleteEpisodeFiles - sends the IDs in the body", async () => {
  using fetchStub = stubFetch({});

  await deleteEpisodeFiles(config, [1, 2]);

  const [url, init] = fetchStub.calls[0]!.args;
  assertEquals(String(url), `${api}/bulk`);
  assertEquals(init?.method, "DELETE");
  assertEquals(JSON.parse(String(init?.body)), { episodeFileIds: [1, 2] });
});

Deno.test("deleteEpisodeFiles - rejects an empty list before any request", async () => {
  using fetchStub = stubFetch({});

  await assertRejects(() => deleteEpisodeFiles(config, []), Error, "At least");
  assertEquals(fetchStub.calls.length, 0);
});
