import { assertEquals } from "@std/assert";
import { stub } from "@std/testing/mock";
import { createSonarrConfig, deleteQueueItem } from "../mod.ts";

const config = createSonarrConfig("http://localhost", "test-key");
const api = "http://localhost/api/v3/queue";

function stubFetch() {
  return stub(
    globalThis,
    "fetch",
    (_input: string | URL | Request, _init?: RequestInit) =>
      Promise.resolve(Response.json({})),
  );
}

Deno.test("deleteQueueItem - removes from the client by default", async () => {
  using fetchStub = stubFetch();

  await deleteQueueItem(config, 3);

  const [url, init] = fetchStub.calls[0]!.args;
  assertEquals(String(url), `${api}/3?removeFromClient=true`);
  assertEquals(init?.method, "DELETE");
});

Deno.test("deleteQueueItem - sends removeFromClient=false to keep the download", async () => {
  using fetchStub = stubFetch();

  await deleteQueueItem(config, 3, false);

  assertEquals(
    String(fetchStub.calls[0]!.args[0]),
    `${api}/3?removeFromClient=false`,
  );
});
