import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";
import { backgroundSchema, lookSchema } from "./look";
import { HUE_NAMES } from "./palette";

const projectIds = z.array(z.string()).max(1000);
/** The host that the app talks to. The server part changes icons on this host only. */
const hostId = z.string();

/**
 * What the sidebar shows, from top to bottom: projects of this host by their ID, and those of
 * other hosts by the background of their icon. New suggestions differ from all of them.
 */
const sidebar = z.array(z.union([z.string(), backgroundSchema])).max(5000).optional();

const suggestionSchema = z.object({
  look: lookSchema,
  /** The word that led to the emoji. Null: nothing fitted and the emoji is a neutral one. */
  matched: z.string().nullable(),
  source: z.enum(["words", "ai"]),
  /** Other looks that fit, best first. */
  others: z.array(lookSchema),
});

const projectSchema = z.object({
  id: z.string(),
  name: z.string(),
  folder: z.string(),
  /**
   * `letter`: Paseo's coloured letter. `logo`: a picture that Paseo found in the project.
   * `custom`: a picture that somebody chose, here or in Paseo's project settings.
   */
  icon: z.enum(["letter", "logo", "custom"]),
  /** The look of the current icon, if this plugin made it. */
  look: lookSchema.nullable(),
  /** Hues of the palette that suit the emoji of the icon or else of the suggestion, best first. */
  hues: z.array(z.enum(HUE_NAMES)),
  canUndo: z.boolean(),
  suggestion: suggestionSchema,
});

export type Suggestion = z.infer<typeof suggestionSchema>;
export type Project = z.infer<typeof projectSchema>;

/** The host that answers. The app part of an installation cannot ask Paseo which one it is. */
export const hostRpc = defineRpc({
  name: "host.get",
  input: z.object({}),
  output: z.object({
    hostId,
    /** The host draws icons itself. Otherwise the app has to, which phones cannot. */
    draws: z.boolean(),
  }),
});

/** All projects of the host with their icons and suggestions. */
export const projectsRpc = defineRpc({
  name: "projects.list",
  input: z.object({ sidebar }),
  output: z.object({ projects: z.array(projectSchema) }),
});

/** Pictures of looks as data URIs, for previews. Only for hosts that draw icons themselves. */
export const drawRpc = defineRpc({
  name: "icons.draw",
  input: z.object({ looks: z.array(lookSchema).max(100), size: z.number().int().min(16).max(256) }),
  output: z.object({ images: z.array(z.string()) }),
});

const failures = z.object({
  failed: z.array(z.object({ projectId: z.string(), error: z.string() })),
});

export const applyRpc = defineRpc({
  name: "icons.apply",
  input: z.object({
    hostId,
    items: z
      .array(
        z.object({
          projectId: z.string(),
          look: lookSchema,
          /** The picture as base64 PNG, from apps that draw it themselves. */
          png: z.string().max(700_000).optional(),
        }),
      )
      .max(50),
  }),
  output: failures,
});

/** Goes back to the icon that Paseo picks. */
export const automaticRpc = defineRpc({
  name: "icons.automatic",
  input: z.object({ hostId, projectIds }),
  output: failures,
});

export const undoRpc = defineRpc({
  name: "icons.undo",
  input: z.object({ hostId, projectIds }),
  output: failures,
});

/** Looks for new projects, and gives them icons if the setting is on. */
export const checkRpc = defineRpc({
  name: "new-projects.check",
  input: z.object({}),
  output: z.object({}),
});

/**
 * Emoji, group number, English name, Korean name, search words, main colours. Each colour has four
 * hexadecimal digits: red, green, blue, and its share of the emoji, above all of the outline.
 */
export const emojiRowSchema = z.tuple([
  z.string(),
  z.number(),
  z.string(),
  z.string(),
  z.string(),
  z.string(),
]);
export type EmojiRow = z.infer<typeof emojiRowSchema>;

export const emojiRpc = defineRpc({
  name: "emoji.list",
  input: z.object({}),
  output: z.object({ emoji: z.array(emojiRowSchema) }),
});

const askedIds = z.array(z.string()).min(1).max(100);

/** The question for an AI model about some projects. */
export const questionRpc = defineRpc({
  name: "ai.question",
  input: z.object({ projectIds: askedIds }),
  output: z.object({ prompt: z.string() }),
});

/** Turns the answer of the model into suggestions. The projects are those of the question. */
export const answerRpc = defineRpc({
  name: "ai.answer",
  input: z.object({ projectIds: askedIds, answer: z.string().max(200_000), sidebar }),
  output: z.object({ count: z.number() }),
});
