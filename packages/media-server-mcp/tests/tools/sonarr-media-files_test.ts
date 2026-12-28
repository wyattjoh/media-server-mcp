import { assert, assertEquals } from "@std/assert";
import { stub } from "@std/testing/mock";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { Client } from "@modelcontextprotocol/client";
import { createSonarrConfig } from "@wyattjoh/sonarr";
import { createSonarrTools } from "../../src/tools/sonarr-tools.ts";
import {
  getToolsForBranches,
  getToolsForProfile,
} from "../../src/tools/tool-categories.ts";

const TOOLS = [
  "sonarr_get_episode_files",
  "sonarr_delete_episode_file",
  "sonarr_delete_episode_files",
];

async function withClient(run: (client: Client) => Promise<void>) {
  const server = new McpServer({ name: "test", version: "1.0.0" });
  createSonarrTools(
    server,
    createSonarrConfig("http://localhost", "test-key"),
    (name) => TOOLS.includes(name),
  );
  const [clientTransport, serverTransport] = InMemoryTransport
    .createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: "test-client", version: "1.0.0" });
  await client.connect(clientTransport);
  try {
    await run(client);
  } finally {
    await client.close();
  }
}

function stubFetch(body: unknown) {
  return stub(
    globalThis,
    "fetch",
    (_input: string | URL | Request, _init?: RequestInit) =>
      Promise.resolve(Response.json(body)),
  );
}

Deno.test("sonarr episode file tools - list and delete", async () => {
  using fetchStub = stubFetch([
    { id: 1, seriesId: 7 },
    { id: 2, seriesId: 7 },
  ]);

  await withClient(async (client) => {
    const listed = await client.callTool({
      name: "sonarr_get_episode_files",
      arguments: { seriesId: 7 },
    });
    assertEquals(listed.structuredContent, {
      data: [{ id: 1, seriesId: 7 }, { id: 2, seriesId: 7 }],
    });

    for (
      const [name, args] of [
        ["sonarr_delete_episode_file", { id: 1 }],
        ["sonarr_delete_episode_files", { episodeFileIds: [1, 2] }],
      ] as const
    ) {
      const result = await client.callTool({ name, arguments: args });
      assertEquals(result.isError, undefined);
    }
  });

  assertEquals(
    fetchStub.calls.map((call) => call.args[1]?.method ?? "GET"),
    ["GET", "DELETE", "GET", "DELETE"],
  );
});

for (
  const [label, files, expected] of [
    [
      "a mixed list",
      [{ id: 1, seriesId: 7 }, { id: 2, seriesId: 8 }],
      "series IDs 7, 8",
    ],
    ["an unknown ID", [{ id: 1, seriesId: 7 }], "not found: 2"],
  ] as const
) {
  Deno.test(`sonarr_delete_episode_files - refuses ${label}`, async () => {
    using fetchStub = stubFetch(files);

    await withClient(async (client) => {
      const result = await client.callTool({
        name: "sonarr_delete_episode_files",
        arguments: { episodeFileIds: [1, 2] },
      });
      assertEquals(result.isError, true);
      assert(JSON.stringify(result.content).includes(expected));
    });

    assertEquals(
      fetchStub.calls.map((call) => call.args[1]?.method ?? "GET"),
      ["GET"],
    );
  });
}

Deno.test("sonarr episode file tools - reject missing IDs before any request", async () => {
  using fetchStub = stubFetch({});

  await withClient(async (client) => {
    const listed = await client.callTool({
      name: "sonarr_get_episode_files",
      arguments: {},
    });
    assertEquals(listed.isError, true);

    const deleted = await client.callTool({
      name: "sonarr_delete_episode_files",
      arguments: { episodeFileIds: [] },
    });
    assertEquals(deleted.isError, true);
  });

  assertEquals(fetchStub.calls.length, 0);
});

Deno.test("sonarr episode file tools - annotations and branches", async () => {
  await withClient(async (client) => {
    const { tools } = await client.listTools();
    for (const tool of tools) {
      const isDelete = tool.name.includes("_delete_");
      assertEquals(tool.annotations?.destructiveHint === true, isDelete);
      if (isDelete) assert(tool.description?.includes("removed from disk"));
    }
  });

  const managed = getToolsForBranches(["library-management"]);
  const defaults = getToolsForProfile("default");
  for (const name of TOOLS) {
    assert(managed.includes(name));
    assert(!defaults.includes(name));
  }
});
