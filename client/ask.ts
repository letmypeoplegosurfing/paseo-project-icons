import { ANSWER_FORMAT } from "../shared/ask";
import { answerRpc, questionRpc } from "../shared/contracts";
import type { Background } from "../shared/look";
import type { HostCalls } from "./hosts";

const TIMEOUT_MS = 3 * 60_000;

/**
 * Asks a model for suggestions, as an agent of Paseo in a workspace of its own that no list
 * shows. The folder of the workspace is empty and the agent may use no tools, so it sees only
 * what the question says. Returns the number of new suggestions.
 *
 * This runs in the app because Paseo 0.22 gives the server part of a plugin no workspaces
 * without a project, and a project would appear in the sidebar.
 */
export async function ask(
  { paseo, rpc }: HostCalls,
  {
    projectIds,
    model,
    sidebar,
  }: { projectIds: string[]; model: string; sidebar: (string | Background)[] },
  signal: AbortSignal,
): Promise<number> {
  const { prompt } = await rpc(questionRpc, { projectIds });
  if (signal.aborted) return 0;
  const workspace = await paseo.workspaces.create({
    source: { kind: "managed_directory" },
    title: "Project Icons",
    background: true,
  });
  // Archiving also ends the agent. Without `force`, Paseo keeps a workspace whose agent still runs.
  let archived: Promise<unknown> | undefined;
  const archive = () => (archived ??= workspace.archive({ force: true }).catch((error) => console.warn(error)));
  signal.addEventListener("abort", archive);
  try {
    if (signal.aborted) return 0;
    const agent = await workspace.agents.create({
      config: { provider: model, toolPolicy: { preapproved: [], unmatched: "deny" } },
      title: "Project Icons",
      prompt,
      outputSchema: ANSWER_FORMAT,
      background: true,
    });
    const { status, lastMessage, error } = await agent.waitForFinish(TIMEOUT_MS);
    if (signal.aborted) return 0;
    if (status !== "idle" || !lastMessage) {
      throw new Error(error ?? "The model gave no answer in time.");
    }
    return (await rpc(answerRpc, { projectIds, answer: lastMessage, sidebar })).count;
  } finally {
    signal.removeEventListener("abort", archive);
    await archive();
  }
}
