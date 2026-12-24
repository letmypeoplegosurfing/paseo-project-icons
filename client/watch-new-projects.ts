import type { PluginClientContext } from "@getpaseo/plugin/client";
import { checkRpc } from "../shared/contracts";

/** Paseo or a clone may still be filling the folder of a new project. */
const DELAY_MS = 3000;

/** Tells the host when projects change. It decides whether there is something to do. */
export function watchForNewProjects({ paseo, rpc }: PluginClientContext): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    clearTimeout(timer);
    // If the host is away, the next change or start of the app catches up.
    timer = setTimeout(() => void rpc(checkRpc, {}).catch(() => {}), DELAY_MS);
  };
  const stop = paseo.projects.subscribe(check);
  check();
  return () => {
    clearTimeout(timer);
    stop();
  };
}
