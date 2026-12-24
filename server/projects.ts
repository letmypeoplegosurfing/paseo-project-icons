import { createHash } from "node:crypto";
import type { PluginHandlerContext } from "@getpaseo/plugin/server";
import type { Project } from "../shared/contracts";
import { clearColors } from "../shared/contrast";
import { type Background, ICON_SIZE, type Look } from "../shared/look";
import { COLOR_NAMES, type Hue, nameOf } from "../shared/palette";
import type { Placed } from "../shared/spread";
import { type Icons, withIcons } from "./daemon";
import { draw, HOST_DRAWS } from "./draw";
import { colorsOf, isEmoji } from "./emoji";
import { type Facts, readFacts } from "./facts";
import type { Entry, State, Store } from "./store";
import { candidatesFor, huesFor, otherLooks, paint, pickEmoji } from "./suggest";

export type Paseo = PluginHandlerContext["paseo"];
/** Paseo's API, and the host that the app means. Null if no app asked for the change. */
export interface Caller {
  paseo: Paseo;
  hostId: string | null;
}
type Listed = Awaited<ReturnType<Paseo["projects"]["list"]>>["projects"][number];

/** From top to bottom: projects of this host by ID, and the backgrounds of those on other hosts. */
export type Sidebar = (string | Background)[];

/** What an AI model suggests for a project. */
export interface Advice {
  emoji: string;
  hues: Hue[];
}

interface Failure {
  projectId: string;
  error: string;
}

const MAX_UNDO = 5;
/** Reading the files of all projects again is not needed each time the screen updates. */
const FACTS_AGE_MS = 60_000;
/** Every PNG starts with these bytes, here as base64. */
const PNG_START = "iVBORw0KGgo";

function iconOf(project: Listed): Project["icon"] {
  if (project.projectCustomIconRevision) return "custom";
  // Without a revision it is unknown whether there is a logo. Assume one, to be careful with it.
  return project.projectIconRevision?.startsWith("automatic:none") ? "letter" : "logo";
}

const titleOf = (project: Listed) => project.projectCustomName || project.projectDisplayName;
const revisionOf = (project: Listed) => project.projectCustomIconRevision ?? null;

/** The look of the project's icon, if it still is the one that this plugin set. */
function currentLook(entry: Entry | undefined, project: Listed): Look | null {
  const current = entry?.current;
  return current && current.revision === revisionOf(project) ? current.look : null;
}

function canUndo(entry: Entry | undefined, project: Listed): boolean {
  // After a change made elsewhere, undoing would overwrite that change.
  return entry?.undo.at(-1)?.after === revisionOf(project);
}

export class Projects {
  private readonly facts = new Map<string, { at: number; name: string; facts: Promise<Facts> }>();

  constructor(private readonly store: Store) {}

  async list(
    paseo: Paseo,
    sidebar?: Sidebar,
    advice: Map<string, Advice> = new Map(),
  ): Promise<Project[]> {
    const { projects } = await paseo.projects.list();
    const facts = await Promise.all(projects.map((project) => this.factsOf(project)));
    return this.store.update(async (state) => {
      await this.prune(state, projects);
      this.suggest(state, projects, facts, sidebar ?? byName(projects), advice);
      return projects.map((project, index): Project => {
        const entry = state.projects[project.projectId];
        const { look, matched, source, others } = entry.suggestion!;
        const current = currentLook(entry, project);
        return {
          id: project.projectId,
          name: titleOf(project),
          folder: facts[index].folder,
          icon: iconOf(project),
          look: current,
          hues: huesFor((current ?? look).emoji, candidatesFor(facts[index])),
          canUndo: canUndo(entry, project),
          suggestion: { look, matched, source, others },
        };
      });
    });
  }

  factsOf(project: Listed): Promise<Facts> {
    const name = titleOf(project);
    const known = this.facts.get(project.projectId);
    if (known && known.name === name && Date.now() - known.at < FACTS_AGE_MS) return known.facts;
    const facts = readFacts({ name, rootPath: project.projectRootPath });
    this.facts.set(project.projectId, { at: Date.now(), name, facts });
    return facts;
  }

  /**
   * Adds the missing suggestions. The others stay, so that a new project changes nothing else.
   * Only a colour that somebody else has by now is replaced, if there is a free one.
   */
  private suggest(
    state: State,
    projects: Listed[],
    facts: Facts[],
    sidebar: Sidebar,
    advice: Map<string, Advice>,
  ): void {
    const inUse = new Map<string, Placed>();
    const emoji = new Set<string>();
    sidebar.forEach((item, place) => {
      if (typeof item !== "string") inUse.set(`elsewhere ${place}`, { background: item, place });
    });
    const placeOf = (id: string) => (sidebar.includes(id) ? sidebar.indexOf(id) : undefined);

    const open: { project: Listed; facts: Facts; basis: string }[] = [];
    const kept: ((typeof open)[number] & { look: Look })[] = [];
    projects.forEach((project, index) => {
      const id = project.projectId;
      const entry = (state.projects[id] ??= { undo: [] });
      const { suggestion } = entry;
      const basis = createHash("sha256").update(JSON.stringify(facts[index])).digest("hex").slice(0, 16);
      const isFresh = suggestion && (suggestion.basis === basis || suggestion.source === "ai");
      if (isFresh) emoji.add(suggestion.look.emoji);
      else delete entry.suggestion;
      // Earlier versions of the plugin suggested colours that are no longer in the palette.
      if (!isFresh || advice.has(id) || !nameOf(suggestion.look)) {
        open.push({ project, facts: facts[index], basis });
      } else if (iconOf(project) === "letter") {
        kept.push({ project, facts: facts[index], basis, look: suggestion.look });
      }
      const current = currentLook(entry, project);
      if (current) {
        emoji.add(current.emoji);
        inUse.set(id, { background: current, place: placeOf(id) });
      }
    });
    for (const { look, ...item } of kept) {
      const id = item.project.projectId;
      const used = new Set([...inUse.values()].map(({ background }) => nameOf(background)));
      const colors = colorsOf(look.emoji);
      const suited = colors ? clearColors(colors).map(({ name }) => name) : COLOR_NAMES;
      if (used.has(nameOf(look)) && suited.some((name) => !used.has(name))) open.push(item);
      else inUse.set(id, { background: look, place: placeOf(id) });
    }
    // The order of the list may change, that of the folder names does not.
    open.sort(
      (a, b) =>
        a.facts.folder.localeCompare(b.facts.folder) ||
        a.project.projectId.localeCompare(b.project.projectId),
    );

    const wanted = open.map(({ project, facts: own }) => {
      const id = project.projectId;
      const { suggestion } = state.projects[id];
      const candidates = candidatesFor(own);
      const advised = advice.get(id);
      const known = advised ?? suggestion?.look;
      const picked = known
        ? { emoji: known.emoji, hues: advised?.hues ?? huesFor(known.emoji, candidates), matched: null }
        : pickEmoji(candidates, withoutOwn(emoji, currentLook(state.projects[id], project)));
      emoji.add(picked.emoji);
      return { ...picked, matched: advised ? null : (suggestion?.matched ?? picked.matched), place: placeOf(id) };
    });
    // Projects without an icon are chosen together. Where there is one, nobody sees the suggestion
    // in the sidebar, so it only has to differ from the others.
    const isVisible = (index: number) => iconOf(open[index].project) === "letter";
    const visible = wanted.filter((_, index) => isVisible(index));
    const looks = new Map(paint(visible, [...inUse.values()]).map((look, index) => [visible[index], look]));
    open.forEach(({ project }, index) => {
      const background = looks.get(wanted[index]);
      if (background) inUse.set(project.projectId, { background, place: wanted[index].place });
    });
    open.forEach(({ project, facts: own, basis }, index) => {
      const id = project.projectId;
      const entry = state.projects[id];
      const around = [...inUse].filter(([key]) => key !== id).map(([, placed]) => placed);
      const look = looks.get(wanted[index]) ?? paint([wanted[index]], around)[0];
      entry.suggestion = {
        look,
        matched: wanted[index].matched,
        source: advice.has(id) ? "ai" : (entry.suggestion?.source ?? "words"),
        others: otherLooks(candidatesFor(own), look, around),
        basis,
      };
    });
  }

  async apply(
    caller: Caller,
    items: { projectId: string; look: Look; png?: string }[],
  ): Promise<Failure[]> {
    // Drawing all at once is much faster. Below they come from the cache.
    const looks = items.map(({ look }) => look).filter(({ emoji }) => isEmoji(emoji));
    if (HOST_DRAWS) await draw(looks, ICON_SIZE);
    return this.change(caller, items, async (item, project, entry) => {
      if (!isEmoji(item.look.emoji)) throw new Error("Choose exactly one emoji.");
      const now = currentLook(entry, project);
      if (now && JSON.stringify(now) === JSON.stringify(item.look)) return null;
      const picture = HOST_DRAWS ? (await draw([item.look], ICON_SIZE))[0] : item.png;
      if (!picture?.startsWith(PNG_START)) throw new Error("The picture of the icon is missing.");
      return { picture, look: item.look };
    });
  }

  automatic(caller: Caller, projectIds: string[]): Promise<Failure[]> {
    const items = projectIds.map((projectId) => ({ projectId }));
    return this.change(caller, items, async (_item, project) =>
      revisionOf(project) === null ? null : { picture: null, look: null },
    );
  }

  /**
   * Changes icons one after another and remembers what was there before. `next` returns the new
   * icon, or null if there is nothing to change.
   */
  private change<Item extends { projectId: string }>(
    caller: Caller,
    items: Item[],
    next: (
      item: Item,
      project: Listed,
      entry: Entry,
    ) => Promise<{ picture: string | null; look: Look | null } | null>,
  ): Promise<Failure[]> {
    return this.edit(caller, items, async (item, project, entry, icons) => {
      const change = await next(item, project, entry);
      if (!change) return null;
      const before = project.projectCustomIconRevision ? await icons.read(project.projectId) : null;
      const picture = before === null ? null : await this.store.savePicture(before);
      const look = currentLook(entry, project);
      try {
        await icons.write(project.projectId, change.picture);
      } catch (error) {
        await this.store.deletePicture(picture);
        throw error;
      }
      return async (revision) => {
        // Older steps lead back from an icon that was replaced elsewhere, so they no longer fit.
        const kept = canUndo(entry, project) ? MAX_UNDO - 1 : 0;
        while (entry.undo.length > kept) {
          await this.store.deletePicture(entry.undo.shift()!.picture);
        }
        entry.undo.push({ after: revision, picture, look });
        setCurrent(entry, change.look, revision);
      };
    });
  }

  /** Brings back the icons from before the last change. */
  undo(caller: Caller, projectIds: string[]): Promise<Failure[]> {
    const items = projectIds.map((projectId) => ({ projectId }));
    return this.edit(caller, items, async (_item, project, entry, icons) => {
      const step = entry.undo.at(-1);
      if (!step || !canUndo(entry, project)) throw new Error("There is nothing to undo.");
      const picture = step.picture === null ? null : await this.store.readPicture(step.picture);
      await icons.write(project.projectId, picture);
      return async (revision) => {
        entry.undo.pop();
        await this.store.deletePicture(step.picture);
        // The picture is the one from before, but Paseo gives it a new revision.
        const previous = entry.undo.at(-1);
        if (previous) previous.after = revision;
        setCurrent(entry, step.look, revision);
      };
    });
  }

  /** The common part of all changes. `edit` returns what to remember once the revision is known. */
  private async edit<Item extends { projectId: string }>(
    { paseo, hostId }: Caller,
    items: Item[],
    edit: (
      item: Item,
      project: Listed,
      entry: Entry,
      icons: Icons,
    ) => Promise<((revision: string | null) => Promise<void>) | null>,
  ): Promise<Failure[]> {
    if (items.length === 0) return [];
    return this.store.update(async (state) => {
      const listed = new Map((await paseo.projects.list()).projects.map((one) => [one.projectId, one]));
      const failed: Failure[] = [];
      const done: { projectId: string; remember: (revision: string | null) => Promise<void> }[] = [];
      await withIcons(hostId, async (icons) => {
        for (const item of items) {
          const { projectId } = item;
          const project = listed.get(projectId);
          try {
            if (!project) throw new Error("The project was not found.");
            const entry = (state.projects[projectId] ??= { undo: [] });
            const remember = await edit(item, project, entry, icons);
            if (remember) done.push({ projectId, remember });
          } catch (error) {
            failed.push({ projectId, error: error instanceof Error ? error.message : String(error) });
          }
        }
      });
      if (done.length === 0) return failed;
      const after = new Map((await paseo.projects.list()).projects.map((one) => [one.projectId, one]));
      for (const { projectId, remember } of done) {
        const project = after.get(projectId);
        if (project) await remember(revisionOf(project));
      }
      return failed;
    });
  }

  /** Forgets projects that Paseo no longer has. */
  private async prune(state: State, projects: Listed[]): Promise<void> {
    // An empty list may also mean that Paseo has not read its projects yet.
    if (projects.length === 0) return;
    const ids = new Set(projects.map((project) => project.projectId));
    for (const [id, entry] of Object.entries(state.projects)) {
      if (ids.has(id)) continue;
      for (const step of entry.undo) await this.store.deletePicture(step.picture);
      delete state.projects[id];
    }
  }
}

/** The order of the sidebar, unless the user moved projects there. */
function byName(projects: Listed[]): Sidebar {
  return [...projects]
    .sort((a, b) => titleOf(a).localeCompare(titleOf(b)) || a.projectId.localeCompare(b.projectId))
    .map((project) => project.projectId);
}

/** A project may get the emoji again that its icon already has. */
function withoutOwn(emoji: Set<string>, own: Look | null): Set<string> {
  return new Set([...emoji].filter((one) => one !== own?.emoji));
}

function setCurrent(entry: Entry, look: Look | null, revision: string | null): void {
  if (look && revision) entry.current = { look, revision };
  else delete entry.current;
}
