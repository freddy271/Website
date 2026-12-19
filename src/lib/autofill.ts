import { z } from "zod";
import { BUSINESS_CATEGORIES, LEAD_SOURCES } from "./constants";

/**
 * What the AI returns when it reads a business's web page or screenshot.
 * Every field is a string; "" means "not found". Shared by the API route and the lead form.
 */
export const autofillSchema = z.object({
  name: z.string().describe("Business name"),
  category: z.enum(["", ...BUSINESS_CATEGORIES] as [string, ...string[]]).describe("Closest category from the list, or \"\""),
  contact_name: z.string().describe("Owner or main contact person's name"),
  phone: z.string().describe("Main business phone number, formatted for display"),
  email: z.string().describe("Main business email address"),
  address: z.string().describe("Street address only, without the city"),
  city: z.string().describe("City (and state/region if shown)"),
  website: z.string().describe("The business's own website URL. Empty if they have none"),
  facebook: z.string().describe("Facebook page URL"),
  instagram: z.string().describe("Instagram profile URL"),
  linkedin: z.string().describe("LinkedIn page URL"),
  other_social: z.string().describe("One other listing URL such as Google Maps, Yelp or TikTok"),
  lead_source: z.enum(["", ...LEAD_SOURCES] as [string, ...string[]]).describe("Where this lead came from, if obvious from the source (e.g. a Google Maps or Yelp listing), else \"\""),
  notes: z.string().describe(
    "2-5 short lines for a web designer's sales pitch: what the business does, hours or services if shown, and what is weak or missing in their online presence (no website, outdated design, no online booking, not mobile-friendly, missing contact info). Plain text, one point per line starting with '- '.",
  ),
});

export type AutofillResult = z.infer<typeof autofillSchema>;

export type AutofillRequest = { kind: "url"; url: string } | { kind: "image"; mediaType: string; data: string };

export const AUTOFILL_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
