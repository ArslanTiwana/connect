import { z } from "zod";
import { wholeRupees } from "../../../welfare";

// Validate the original digits before conversion. Never round a submitted amount.
export const rupees = z
  .string()
  .trim()
  .regex(wholeRupees, "Enter whole rupees only.")
  .transform((v) => BigInt(v));
export const positiveAmount = rupees.refine(
  (v) => v > 0n,
  "Enter at least PKR 1.",
);
