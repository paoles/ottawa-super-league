import { z } from "zod";

export const scoreSubmissionSchema = z.object({
  roundDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  course: z.enum(["East", "North", "West", "South"]),
  players: z
    .array(
      z.object({
        playerId: z.number().int().positive(),
        score: z.number().int().min(20).max(90),
        tee: z.enum(["White", "Blue"]),
      })
    )
    .min(1, "At least one player is required")
    .max(4, "Maximum 4 players per group")
    .refine(
      (entries) => new Set(entries.map((e) => e.playerId)).size === entries.length,
      "Each player can only be entered once"
    ),
  // Set once the user confirms this is another round on the same nine that day.
  allowRepeat: z.boolean().optional(),
});

export type ScoreSubmission = z.infer<typeof scoreSubmissionSchema>;

export const playerCreateSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  isSocial: z.boolean(),
  isActive: z.boolean(),
  isCommissioner: z.boolean(),
  // Uploaded photos are site-relative ("/players/name.jpg"); full URLs also work.
  photoUrl: z
    .string()
    .regex(/^\/(?!\/)\S+$/, "Enter a full URL or a path like /players/name.jpg")
    .or(z.string().url("Enter a full URL or a path like /players/name.jpg"))
    .or(z.literal(""))
    .optional(),
});

export const playerUpdateSchema = playerCreateSchema;

export const publicPlayerCreateSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
});

export const seasonActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("end"), year: z.number().int() }),
  z.object({ action: z.literal("reopen"), year: z.number().int() }),
  z.object({
    action: z.literal("start"),
    year: z.number().int(),
    commissionerId: z.number().int().positive(),
    activePlayerIds: z
      .array(z.number().int().positive())
      .min(1, "Select at least one player"),
  }),
  z.object({ action: z.literal("cancel"), year: z.number().int() }),
]);

export type SeasonAction = z.infer<typeof seasonActionSchema>;

export const scoreUpdateSchema = z.object({
  roundDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  course: z.enum(["East", "North", "West", "South"]),
  tee: z.enum(["White", "Blue"]),
  score: z.number().int().min(20).max(90),
});

// Sent as form data alongside the optional photo, so the year arrives as text.
export const championSchema = z.object({
  tournament: z.string().trim().min(2, "Enter the tournament name").max(60),
  year: z
    .string()
    .regex(/^20\d{2}$/, "Enter a four-digit year")
    .transform(Number),
  name: z.string().trim().min(2, "Enter the winner's name").max(100),
});
