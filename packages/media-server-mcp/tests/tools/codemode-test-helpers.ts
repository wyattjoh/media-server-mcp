import { executeCodeMode } from "../../src/tools/codemode-executor.ts";

// Far above the real limit, so a busy machine cannot time these tests out.
export const TEST_EXECUTION_TIMEOUT_MS = 30_000;

export function executeWithTestTimeout(
  source: string,
  input: unknown,
  selectedTools?: Parameters<typeof executeCodeMode>[2],
  callTool?: Parameters<typeof executeCodeMode>[3],
  signal?: AbortSignal,
): Promise<unknown> {
  return executeCodeMode(
    source,
    input,
    selectedTools,
    callTool,
    signal,
    TEST_EXECUTION_TIMEOUT_MS,
  );
}
