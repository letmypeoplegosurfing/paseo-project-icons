import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { lookSchema } from "../shared/look";

const savedSuggestionSchema = z.object({
  look: lookSchema,
  matched: z.string().nullable(),
  source: z.enum(["words", "ai"]),
  others: z.array(lookSchema),
  /** Identifies the texts it was made from, so that it is made again when they change. */
  basis: z.string(),
});

const undoStepSchema = z.object({
  /** The revision of the icon that the change led to. Null is the automatic icon. */
  after: z.string().nullable(),
  /** The icon before: a picture file in this folder, or null for the automatic icon. */
  picture: z.string().nullable(),
  look: lookSchema.nullable(),
});

const entrySchema = z.object({
  suggestion: savedSuggestionSchema.optional(),
  /** The look of an icon this plugin made, valid as long as the project has that revision. */
  current: z.object({ look: lookSchema, revision: z.string() }).optional(),
  /** Oldest first. */
  undo: z.array(undoStepSchema).default([]),
});

const stateSchema = z.object({
  projects: z.record(z.string(), entrySchema).default({}),
  /** The projects that are not new. Null while new projects get no icons. */
  known: z.array(z.string()).nullable().default(null),
});

export type Entry = z.infer<typeof entrySchema>;
export type UndoStep = z.infer<typeof undoStepSchema>;
export type State = z.infer<typeof stateSchema>;

const FILE = "state.json";

/** What the plugin remembers, in its own folder on the host: suggestions and the icons before. */
export class Store {
  private state: State | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly folder: string) {}

  /** Runs one change after another, and saves the state if the change succeeded or not. */
  update<T>(change: (state: State) => Promise<T> | T): Promise<T> {
    const run = async () => {
      const state = (this.state ??= await this.load());
      const before = JSON.stringify(state);
      try {
        return await change(state);
      } finally {
        if (JSON.stringify(state) !== before) await this.save(state);
      }
    };
    const result = this.queue.then(run);
    this.queue = result.catch(() => {});
    return result;
  }

  private async load(): Promise<State> {
    const text = await readFile(join(this.folder, FILE), "utf8").catch(() => null);
    if (text === null) return stateSchema.parse({});
    try {
      return stateSchema.parse(JSON.parse(text));
    } catch {
      // Keep the unreadable file: it may be the only record of the icons before.
      const kept = `state-unreadable-${Date.now()}.json`;
      await rename(join(this.folder, FILE), join(this.folder, kept));
      console.error(`The saved state could not be read. It was kept as ${kept}.`);
      return stateSchema.parse({});
    }
  }

  private async save(state: State): Promise<void> {
    await mkdir(this.folder, { recursive: true });
    const temporary = join(this.folder, `${FILE}.new`);
    await writeFile(temporary, JSON.stringify(state));
    await rename(temporary, join(this.folder, FILE));
  }

  async savePicture(data: string): Promise<string> {
    const name = `${randomUUID()}.icon`;
    await mkdir(join(this.folder, "before"), { recursive: true });
    await writeFile(join(this.folder, "before", name), Buffer.from(data, "base64"));
    return name;
  }

  async readPicture(name: string): Promise<string> {
    return (await readFile(join(this.folder, "before", name))).toString("base64");
  }

  async deletePicture(name: string | null): Promise<void> {
    if (name) await rm(join(this.folder, "before", name), { force: true });
  }
}
