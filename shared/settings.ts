import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const iconSettings = defineSettings({
  id: "project-icons",
  scope: "host",
  version: 1,
  schema: z.object({
    /** Give each new project an icon without asking. */
    newProjects: z.boolean().default(false),
    /** The model asked last, as `provider/model`. Empty until the first question. */
    model: z.string().default(""),
  }),
});
