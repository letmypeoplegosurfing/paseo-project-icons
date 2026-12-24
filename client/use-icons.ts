import { useHosts, useProjects } from "@getpaseo/plugin/client";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { applyRpc, automaticRpc, type Project, projectsRpc, undoRpc } from "../shared/contracts";
import { type Background, ICON_SIZE, type Look } from "../shared/look";
import { errorText } from "./error-text";
import { type HostCalls, useHostCalls } from "./hosts";
import { drawInApp } from "./web";

/** Few enough to stay well below the time limit of a call. */
const BATCH = 20;
/** How long the first answer of one host may hold up the question to the next. */
const PATIENCE_MS = 700;

export const projectsKey = (hostId: string) => ["projects", hostId];
/** Two hosts may use the same ID for different projects. */
export const keyOf = (project: { hostId: string; id: string }) => `${project.hostId}\n${project.id}`;

export type HostProject = Project & { hostId: string };

export interface IconHost {
  id: string;
  label: string;
  /**
   * `offline`: the app has no connection to the host.
   * `missing`: this plugin does not run there, or in a version that does not fit this one.
   */
  state: "ready" | "loading" | "failed" | "missing" | "offline";
  calls: HostCalls | undefined;
  projects: HostProject[];
  error: string;
  retry(): void;
}

/** The background of the icon or, as long as there is only a letter, of the suggested one. */
export function shownBackground({ look, icon, suggestion }: Project): Background | null {
  return look ?? (icon === "letter" ? suggestion.look : null);
}

export interface IconHosts {
  hosts: IconHost[];
  /** The keys of all projects from top to bottom, as far as that is known. */
  sidebar: string[];
  /** The same as a host wants to have it, see shared/contracts.ts. */
  sidebarFor(hostId: string): (string | Background)[];
}

/** All hosts of the app with their projects, up to date with changes made anywhere. */
export function useIconHosts(): IconHosts {
  const queries = useQueryClient();
  const calls = useHostCalls();
  const hosts = useHosts();
  // Paseo does not tell plugins the order of its sidebar. Unless the user moved projects, new ones
  // are added below, sorted by name. As a rule, a host was added with all that it had by then.
  const rankOf = (hostId: string) => hosts.findIndex(({ serverId }) => serverId === hostId);
  const refs = useProjects({
    orderBy: (a, b) => rankOf(a.hostId) - rankOf(b.hostId) || a.displayName.localeCompare(b.displayName),
  });
  const order = useRef(refs);
  order.current = refs;
  const turn = useRef<Promise<unknown>>(Promise.resolve());

  const sidebarFor = (hostId: string) => {
    const others = new Map(
      hosts.flatMap(({ serverId }) =>
        (queries.getQueryData<HostProject[]>(projectsKey(serverId)) ?? []).map((project) => [
          keyOf(project),
          shownBackground(project),
        ]),
      ),
    );
    return order.current.flatMap((ref) => {
      if (ref.hostId === hostId) return ref.id;
      const background = others.get(keyOf(ref));
      return background ? { from: background.from, to: background.to } : [];
    });
  };

  const load = async (hostId: string, { rpc }: HostCalls): Promise<HostProject[]> => {
    const ask = async () => {
      const { projects } = await rpc(projectsRpc, { sidebar: sidebarFor(hostId) });
      return projects.map((project) => ({ ...project, hostId })).sort(byName);
    };
    if (queries.getQueryData(projectsKey(hostId))) return ask();
    // At first one after another, so that each host suggests something else than those before.
    const answer = turn.current.then(ask);
    turn.current = Promise.race([
      answer.catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, PATIENCE_MS)),
    ]);
    return answer;
  };

  const results = useQueries({
    queries: hosts.map(({ serverId, status }) => ({
      queryKey: projectsKey(serverId),
      queryFn: () => load(serverId, calls.get(serverId)!),
      enabled: status === "online" && calls.has(serverId),
    })),
  });

  useEffect(() => {
    const stops = [...calls].map(([hostId, { paseo }]) => {
      const refresh = () => void queries.invalidateQueries({ queryKey: projectsKey(hostId) });
      let timer: ReturnType<typeof setTimeout> | undefined;
      // Changing many icons sends one event for each.
      const stop = paseo.projects.subscribe(() => {
        clearTimeout(timer);
        timer = setTimeout(refresh, 300);
      });
      return () => {
        clearTimeout(timer);
        stop();
      };
    });
    return () => stops.forEach((stop) => stop());
  }, [calls, queries]);

  return {
    sidebar: refs.map(keyOf),
    sidebarFor,
    hosts: hosts.map(({ serverId, label, status }, index): IconHost => {
      const { data, error, refetch } = results[index];
      const own = calls.get(serverId);
      return {
        id: serverId,
        label,
        state:
          status !== "online" ? "offline" : !own ? "missing" : data ? "ready" : error ? "failed" : "loading",
        calls: own,
        projects: data ?? [],
        error: error ? errorText(error) : "",
        retry: () => void refetch(),
      };
    }),
  };
}

const byName = (a: Project, b: Project) => a.name.localeCompare(b.name);

export type Change =
  | { kind: "apply"; items: { project: HostProject; look: Look }[] }
  | { kind: "automatic" | "undo"; projects: HostProject[] };

/** Changes icons on all hosts at the same time. */
export function useChangeIcons(hosts: IconHost[]) {
  const queries = useQueryClient();
  const [busy, setBusy] = useState<string[]>([]);

  const changeOn = async ({ id: hostId, calls }: IconHost, change: Change): Promise<Map<string, string>> => {
    const errors = new Map<string, string>();
    const items: { project: HostProject; look?: Look }[] =
      change.kind === "apply" ? change.items : change.projects.map((project) => ({ project }));
    const own = items.filter(({ project }) => project.hostId === hostId);
    const send = (part: typeof own) => {
      if (!calls) throw new Error("The host is not connected.");
      if (change.kind !== "apply") {
        const input = { hostId, projectIds: part.map(({ project }) => project.id) };
        return calls.rpc(change.kind === "undo" ? undoRpc : automaticRpc, input);
      }
      return calls.rpc(applyRpc, {
        hostId,
        items: part.map(({ project, look }) => ({
          projectId: project.id,
          look: look!,
          // The part after "data:image/png;base64,".
          png: calls.draws ? undefined : drawInApp(look!, ICON_SIZE)?.split(",")[1],
        })),
      });
    };
    for (let start = 0; start < own.length; start += BATCH) {
      const part = own.slice(start, start + BATCH);
      try {
        const { failed } = await send(part);
        for (const { projectId, error } of failed) errors.set(keyOf({ hostId, id: projectId }), error);
      } catch (error) {
        for (const { project } of part) errors.set(keyOf(project), errorText(error));
      }
    }
    return errors;
  };

  /** Resolves with the keys of the projects that changed and the first error, if any. */
  const change = async (wanted: Change): Promise<{ changed: string[]; error: string | null }> => {
    const keys = (wanted.kind === "apply" ? wanted.items.map(({ project }) => project) : wanted.projects).map(keyOf);
    const involved = hosts.filter(({ id }) => keys.some((key) => key.startsWith(`${id}\n`)));
    const errors = new Map<string, string>();
    await Promise.all(
      involved.map(async (host) => {
        setBusy((others) => [...others, host.id]);
        const failed = await changeOn(host, wanted);
        for (const [key, error] of failed) {
          errors.set(key, hosts.length > 1 ? `${host.label}: ${error}` : error);
        }
        await queries.invalidateQueries({ queryKey: projectsKey(host.id) });
        setBusy((others) => others.filter((id) => id !== host.id));
      }),
    );
    return { changed: keys.filter((key) => !errors.has(key)), error: [...errors.values()][0] ?? null };
  };

  return { change, isBusy: (hostId: string) => busy.includes(hostId) };
}
