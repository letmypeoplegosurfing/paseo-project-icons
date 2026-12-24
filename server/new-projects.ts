import type { Paseo, Projects } from "./projects";
import type { Store } from "./store";

/** Gives icons to the projects that were added since the setting was switched on. */
export async function giveIconsToNewProjects(
  paseo: Paseo,
  { projects, store }: { projects: Projects; store: Store },
): Promise<void> {
  const listed = await projects.list(paseo);
  const known = await store.update((state) => (state.known ??= listed.map(({ id }) => id)));
  const added = listed.filter(({ id }) => !known.includes(id));
  if (added.length === 0) return;
  // A logo of the project or a picture that somebody chose stays.
  const items = added
    .filter(({ icon }) => icon === "letter")
    .map(({ id, suggestion }) => ({ projectId: id, look: suggestion.look }));
  const failed = await projects.apply({ paseo, hostId: null }, items);
  for (const { projectId, error } of failed) console.error(`No icon for ${projectId}: ${error}`);
  await store.update((state) => {
    state.known?.push(...added.map(({ id }) => id));
  });
}

/** Called while the setting is off. When it is on again, what exists by then is not new. */
export function forgetNewProjects(store: Store): Promise<void> {
  return store.update((state) => {
    state.known = null;
  });
}
