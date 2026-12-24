import { HUE_NAMES } from "./palette";

/** The form of the answer as JSON Schema, for models that can be held to one. */
export const ANSWER_FORMAT = {
  type: "object",
  properties: {
    icons: {
      type: "array",
      items: {
        type: "object",
        properties: {
          project: { type: "integer" },
          emoji: { type: "string" },
          color: { type: "string", enum: HUE_NAMES },
        },
        required: ["project", "emoji", "color"],
        additionalProperties: false,
      },
    },
  },
  required: ["icons"],
  additionalProperties: false,
};
