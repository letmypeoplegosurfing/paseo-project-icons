import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { questionAbout, takeAnswer } from "./server/ask";
import { ownHostId, paseoHome } from "./server/daemon";
import { draw, HOST_DRAWS } from "./server/draw";
import { EMOJI } from "./server/emoji";
import { forgetNewProjects, giveIconsToNewProjects } from "./server/new-projects";
import { type Paseo, Projects } from "./server/projects";
import { Store } from "./server/store";
import {
  answerRpc,
  applyRpc,
  automaticRpc,
  checkRpc,
  drawRpc,
  emojiRpc,
  hostRpc,
  projectsRpc,
  questionRpc,
  undoRpc,
} from "./shared/contracts";
import { iconSettings } from "./shared/settings";

/** Paseo or a clone may still be filling the folder of a new project. */
const NEW_PROJECT_DELAY_MS = 3000;

export default function contribute(server: PluginServerContext) {
  const store = new Store(join(paseoHome(), "plugin-data", "paseo-project-icons"));
  const projects = new Projects(store);

  server.handle(hostRpc, async () => ({ hostId: await ownHostId(), draws: HOST_DRAWS }));
  server.handle(projectsRpc, async ({ sidebar }, { paseo }) => ({
    projects: await projects.list(paseo, sidebar),
  }));
  server.handle(drawRpc, async ({ looks, size }) => ({
    images: (await draw(looks, size)).map((picture) => `data:image/png;base64,${picture}`),
  }));
  server.handle(applyRpc, async ({ hostId, items }, { paseo }) => ({
    failed: await projects.apply({ paseo, hostId }, items),
  }));
  server.handle(automaticRpc, async ({ hostId, projectIds }, { paseo }) => ({
    failed: await projects.automatic({ paseo, hostId }, projectIds),
  }));
  server.handle(undoRpc, async ({ hostId, projectIds }, { paseo }) => ({
    failed: await projects.undo({ paseo, hostId }, projectIds),
  }));
  server.handle(emojiRpc, () => ({ emoji: EMOJI }));
  server.handle(questionRpc, async ({ projectIds }, { paseo }) => ({
    prompt: await questionAbout(paseo, projects, projectIds),
  }));
  server.handle(answerRpc, async ({ projectIds, answer, sidebar }, { paseo }) => ({
    count: await takeAnswer(paseo, projects, { projectIds, answer, sidebar }),
  }));

  const settings = server.registerSettings(iconSettings);
  const checkNewProjects = async (paseo: Paseo) => {
    const state = await settings.read();
    if (state.status !== "ready") return;
    // Only a Mac can do it, because no app needs to be open that could draw instead.
    if (state.values.newProjects && HOST_DRAWS) await giveIconsToNewProjects(paseo, { projects, store });
    else await forgetNewProjects(store);
  };
  server.handle(checkRpc, async (_input, { paseo }) => {
    await checkNewProjects(paseo);
    return {};
  });
  // Projects that the command line or an agent adds while no app is open.
  server.addHook("workspace.create.after", async (_event, { paseo }) => {
    await wait(NEW_PROJECT_DELAY_MS);
    await checkNewProjects(paseo);
  });

  return () => {};
}
