import { z } from "zod";

// Every brief field is Confirmed, Unclear, or Missing.
// Invariant (from the Round 1 PDF, slide 06):
//   - Missing fields carry no value.
//   - Confirmed and Unclear fields must cite a quote from the request.
export const Status = z.enum(["confirmed", "unclear", "missing"]);

export const BriefField = z
  .object({
    key: z.string().min(1),
    status: Status,
    value: z.string().nullable(),
    quote: z.string().nullable(),
    offsets: z
      .tuple([z.number().int().nonnegative(), z.number().int().nonnegative()])
      .nullable(),
  })
  .superRefine((f, ctx) => {
    if (f.status === "missing" && f.value !== null) {
      ctx.addIssue({
        code: "custom",
        message: "A missing field cannot have a value.",
        path: ["value"],
      });
    }
    if (f.status !== "missing" && (f.quote === null || f.quote.length === 0)) {
      ctx.addIssue({
        code: "custom",
        message: "A confirmed or unclear field must cite a quote.",
        path: ["quote"],
      });
    }
  });

export type BriefField = z.infer<typeof BriefField>;
export type Status = z.infer<typeof Status>;

// The six mandatory slots that Quote Readiness is measured against.
export const MANDATORY_KEYS = [
  "pages",
  "features",
  "content_owner",
  "timeline",
  "revisions",
  "definition_of_done",
] as const;

export type MandatoryKey = (typeof MANDATORY_KEYS)[number];
