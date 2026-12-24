import type { PluginClientContext } from "@getpaseo/plugin/client";
import { useSyncExternalStore } from "react";
import { hostRpc } from "../shared/contracts";

/** The way to one host. */
export interface HostCalls extends Pick<PluginClientContext, "paseo" | "rpc"> {
  /** The host draws icons itself. Otherwise the app has to, which phones cannot. */
  draws: boolean;
}

interface Shared {
  hosts: ReadonlyMap<string, HostCalls>;
  listeners: Set<() => void>;
}

// Paseo loads this plugin once for each connected host that has it, and each installation can
// call its own host only. All of them run in the same app, so they share their calls here, and
// one page can show every host. Installations that speak differently do not see each other:
// raise the number when shared/contracts.ts changes.
const KEY = Symbol.for("paseo-project-icons/1");
const RETRY_MS = 3000;

function shared(): Shared {
  const place = globalThis as { [KEY]?: Shared };
  return (place[KEY] ??= { hosts: new Map(), listeners: new Set() });
}

function setHosts(hosts: Map<string, HostCalls>): void {
  const all = shared();
  all.hosts = hosts;
  for (const listener of all.listeners) listener();
}

/** Offers the calls of this installation until the returned function is called. */
export function shareCalls({ paseo, rpc }: PluginClientContext): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let remove = () => {};
  let isStopped = false;
  const start = async () => {
    try {
      const { hostId, draws } = await rpc(hostRpc, {});
      if (isStopped) return;
      const calls = { paseo, rpc, draws };
      setHosts(new Map(shared().hosts).set(hostId, calls));
      remove = () => {
        // After a reload, the next installation may already have taken the place.
        if (shared().hosts.get(hostId) !== calls) return;
        const others = new Map(shared().hosts);
        others.delete(hostId);
        setHosts(others);
      };
    } catch {
      // The host may just have been disconnected.
      if (!isStopped) timer = setTimeout(() => void start(), RETRY_MS);
    }
  };
  void start();
  return () => {
    isStopped = true;
    clearTimeout(timer);
    remove();
  };
}

function subscribe(listener: () => void): () => void {
  const { listeners } = shared();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The hosts on which this plugin runs, by ID. */
export function useHostCalls(): ReadonlyMap<string, HostCalls> {
  return useSyncExternalStore(subscribe, () => shared().hosts);
}
