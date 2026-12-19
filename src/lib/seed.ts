import { addDays, setHours, setMinutes, subDays } from "date-fns";
import { supabase } from "./supabase";
import { isoDate } from "./format";
import { DEFAULT_TEMPLATES } from "./templates";

/**
 * Realistic sample data for first-time use. Every row is marked is_sample = true so it can be
 * removed later from Settings without touching real records. Dates are relative to today.
 */
export async function loadSampleData() {
  const sb = supabase();
  const now = new Date();
  const ago = (days: number, hour = 10, minute = 0) => setMinutes(setHours(subDays(now, days), hour), minute).toISOString();
  const day = (offset: number) => isoDate(addDays(now, offset));
  const id = () => crypto.randomUUID();

  const ins = async (table: string, rows: Record<string, unknown>[]) => {
    if (!rows.length) return;
    // defaultToNull: false lets rows omit columns that have database defaults
    const { error } = await sb.from(table).insert(rows, { defaultToNull: false });
    if (error) throw new Error(`${table}: ${error.message}`);
  };

  // ---------- templates (only if none exist yet)
  const { count: templateCount } = await sb.from("email_templates").select("id", { count: "exact", head: true });
  if (!templateCount) await ins("email_templates", DEFAULT_TEMPLATES.map((t) => ({ ...t })));

  // ---------- businesses
  type B = { key: string; name: string; category: string; contact: string; city: string; stage: string; value: number; source: string; created: number; website?: string; client?: "active" | "inactive" | "former"; wonDaysAgo?: number; notes?: string; lostReason?: string };
  const list: B[] = [
    { key: "rosa", name: "Rosa's Trattoria", category: "Restaurant", contact: "Maria Rossi", city: "Austin, TX", stage: "won", value: 2800, source: "Google Maps", created: 150, client: "active", wonDaysAgo: 128, notes: "Wanted online menu and reservations. Very happy with result, referred two friends." },
    { key: "peak", name: "Peak Plumbing Co.", category: "Plumbing", contact: "Dan Whitaker", city: "Round Rock, TX", stage: "won", value: 2200, source: "Cold Call List", created: 120, client: "active", wonDaysAgo: 96, website: "peakplumbingtx.com", notes: "Old site from 2012, not mobile friendly. Needs emergency call button." },
    { key: "glow", name: "Glow Beauty Studio", category: "Beauty & Spa", contact: "Aisha Khan", city: "Austin, TX", stage: "won", value: 1900, source: "Instagram", created: 95, client: "active", wonDaysAgo: 70, notes: "Booking integration with their existing scheduling tool." },
    { key: "green", name: "GreenLeaf Landscaping", category: "Landscaping", contact: "Tom Brennan", city: "Cedar Park, TX", stage: "won", value: 2400, source: "Referral", created: 70, client: "active", wonDaysAgo: 45, notes: "Referred by Rosa's. Wants a project gallery." },
    { key: "iron", name: "Iron Forge Fitness", category: "Fitness", contact: "Marcus Lee", city: "Austin, TX", stage: "won", value: 3200, source: "Walk-in / Local", created: 48, client: "active", wonDaysAgo: 21, notes: "Membership sign-up page + class schedule." },
    { key: "smile", name: "Bright Smile Dental", category: "Dental", contact: "Dr. Elena Park", city: "Pflugerville, TX", stage: "won", value: 3500, source: "Networking Event", created: 200, client: "former", wonDaysAgo: 180, website: "brightsmiledental.com", notes: "Site delivered, moved to an in-house agency after 3 months." },
    { key: "corner", name: "Corner Café", category: "Café", contact: "Sophie Martin", city: "Austin, TX", stage: "negotiating", value: 1500, source: "Walk-in / Local", created: 20, notes: "Likes the proposal, asking for a small discount on maintenance." },
    { key: "volt", name: "Volt Electric", category: "Electrician", contact: "Ray Gomez", city: "Georgetown, TX", stage: "proposal_sent", value: 2100, source: "Google Maps", created: 26, notes: "Sent proposal for 5-page site + Google Business optimisation." },
    { key: "paws", name: "Happy Paws Grooming", category: "Pet Services", contact: "Linda Chen", city: "Austin, TX", stage: "interested", value: 1600, source: "Facebook", created: 14, notes: "Interested, wants to see examples of other pet businesses." },
    { key: "sparkle", name: "Sparkle Cleaning Services", category: "Cleaning", contact: "Jasmine Ortiz", city: "Leander, TX", stage: "interested", value: 1400, source: "Yelp", created: 18 },
    { key: "auto", name: "Mike's Auto Repair", category: "Auto Repair", contact: "Mike Turner", city: "Austin, TX", stage: "follow_up_needed", value: 1800, source: "Cold Call List", created: 22, website: "mikesautoatx.net", notes: "Said call back after the busy season." },
    { key: "bloom", name: "Bloom Floral Design", category: "Retail", contact: "Hannah Moore", city: "Round Rock, TX", stage: "follow_up_needed", value: 1300, source: "Instagram", created: 16 },
    { key: "summit", name: "Summit Roofing", category: "Construction", contact: "Greg Patel", city: "Cedar Park, TX", stage: "contacted", value: 2600, source: "Google Maps", created: 10 },
    { key: "zen", name: "Zen Yoga Loft", category: "Fitness", contact: "Priya Nair", city: "Austin, TX", stage: "contacted", value: 1500, source: "Walk-in / Local", created: 8 },
    { key: "lens", name: "Golden Hour Photography", category: "Photography", contact: "Chris Evans", city: "Austin, TX", stage: "contacted", value: 1700, source: "Instagram", created: 12, website: "goldenhourphoto.wixsite.com" },
    { key: "bake", name: "Sunrise Bakery", category: "Bakery", contact: "Olivia Brown", city: "Pflugerville, TX", stage: "ready_to_contact", value: 1200, source: "Google Maps", created: 6 },
    { key: "law", name: "Harper & Cole Law", category: "Legal", contact: "James Harper", city: "Austin, TX", stage: "ready_to_contact", value: 3800, source: "Networking Event", created: 5, website: "harpercolelaw.com", notes: "Outdated site, no SSL." },
    { key: "barber", name: "Fade Masters Barbershop", category: "Salon & Barber", contact: "Andre Wilson", city: "Austin, TX", stage: "researching", value: 1100, source: "Google Maps", created: 4 },
    { key: "tax", name: "Clearview Accounting", category: "Accounting", contact: "Nina Russo", city: "Georgetown, TX", stage: "researching", value: 2300, source: "Referral", created: 3 },
    { key: "taco", name: "El Sol Taqueria", category: "Restaurant", contact: "Carlos Reyes", city: "Austin, TX", stage: "new_lead", value: 1400, source: "Walk-in / Local", created: 2 },
    { key: "home", name: "Lakeside Realty", category: "Real Estate", contact: "Karen Scott", city: "Lakeway, TX", stage: "new_lead", value: 3000, source: "Website Form", created: 1 },
    { key: "pizza", name: "Big Slice Pizza", category: "Restaurant", contact: "Tony Russo", city: "Austin, TX", stage: "lost", value: 1500, source: "Cold Call List", created: 60, lostReason: "Went with a cheaper template builder." },
    { key: "nails", name: "Polished Nail Bar", category: "Beauty & Spa", contact: "Kim Nguyen", city: "Round Rock, TX", stage: "lost", value: 1200, source: "Facebook", created: 40, lostReason: "Not interested right now, budget." },
    { key: "vet", name: "Oak Hill Vet Clinic", category: "Medical", contact: "Dr. Sam Foster", city: "Austin, TX", stage: "lost", value: 2800, source: "Google Maps", created: 85, lostReason: "Corporate owner handles websites." },
  ];
  const ids: Record<string, string> = {};
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
  await ins(
    "businesses",
    list.map((b, i) => {
      ids[b.key] = id();
      const created = ago(b.created, 9 + (i % 6));
      const phone = `(512) 555-${String(1000 + i * 137).slice(-4)}`;
      return {
        id: ids[b.key],
        name: b.name,
        category: b.category,
        contact_name: b.contact,
        phone,
        email: `${b.contact.split(" ").at(-1)!.toLowerCase()}@${slug(b.name)}.com`,
        address: `${100 + i * 23} ${["Main St", "Congress Ave", "Oak Blvd", "Lamar Blvd", "Elm St", "Burnet Rd"][i % 6]}`,
        city: b.city,
        website: b.website ? `https://${b.website}` : null,
        facebook: i % 3 === 0 ? `https://facebook.com/${slug(b.name)}` : null,
        instagram: i % 2 === 0 ? `https://instagram.com/${slug(b.name)}` : null,
        notes: b.notes ?? null,
        estimated_value: b.value,
        lead_source: b.source,
        stage: b.stage,
        stage_position: i,
        stage_changed_at: b.wonDaysAgo !== undefined ? ago(b.wonDaysAgo) : ago(Math.max(0, b.created - 3)),
        won_at: b.wonDaysAgo !== undefined ? ago(b.wonDaysAgo, 15) : null,
        lost_at: b.stage === "lost" ? ago(Math.max(0, b.created - 12), 16) : null,
        lost_reason: b.lostReason ?? null,
        client_status: b.client ?? null,
        client_since: b.wonDaysAgo !== undefined ? day(-b.wonDaysAgo) : null,
        is_sample: true,
        created_at: created,
      };
    }),
  );

  // ---------- calls
  type C = [key: string, daysAgo: number, minutes: number, outcome: string, notes: string, followUp?: number];
  const calls: C[] = [
    ["rosa", 145, 6, "spoke_with_owner", "Introduced services. Maria interested in online reservations."],
    ["rosa", 138, 14, "interested", "Walked through mockup. Wants pricing.", -132],
    ["rosa", 129, 9, "deal_closed", "Agreed on $2,800 package with 6 months maintenance."],
    ["peak", 118, 1, "no_answer", "No answer, try mornings."],
    ["peak", 115, 4, "voicemail", "Left voicemail about mobile-friendly redesign."],
    ["peak", 110, 11, "spoke_with_owner", "Dan says most calls come from Google. Wants click-to-call."],
    ["peak", 97, 8, "deal_closed", "Signed. 50% deposit invoice to follow."],
    ["glow", 90, 7, "interested", "Aisha wants booking integration.", -85],
    ["glow", 71, 5, "deal_closed", "Closed at $1,900."],
    ["green", 66, 12, "spoke_with_owner", "Referral from Rosa. Discussed gallery and quote form."],
    ["green", 46, 6, "deal_closed", "Closed. Start next week."],
    ["iron", 44, 3, "call_back_later", "Busy with classes, call after 2pm.", -42],
    ["iron", 41, 16, "interested", "Wants sign-up page and schedule. Sending proposal."],
    ["iron", 22, 9, "deal_closed", "Signed for $3,200."],
    ["corner", 18, 8, "spoke_with_owner", "Sophie liked the demo site."],
    ["corner", 9, 12, "interested", "Negotiating maintenance price.", 1],
    ["volt", 24, 2, "no_answer", "No answer."],
    ["volt", 21, 10, "interested", "Ray asked for a written proposal.", -14],
    ["paws", 12, 7, "interested", "Wants examples of pet business sites.", 2],
    ["sparkle", 15, 5, "spoke_with_owner", "Jasmine curious, asked about pricing.", -1],
    ["auto", 19, 4, "call_back_later", "Busy season. Call back in two weeks.", -2],
    ["bloom", 13, 1, "voicemail", "Left voicemail.", 0],
    ["summit", 7, 3, "spoke_with_owner", "Greg wants to think about it.", 4],
    ["zen", 6, 2, "no_answer", "No answer."],
    ["zen", 5, 1, "voicemail", "Left voicemail.", 3],
    ["lens", 9, 6, "spoke_with_owner", "Uses Wix, open to switching for better SEO.", 5],
    ["pizza", 55, 5, "spoke_with_owner", "Asked for quote."],
    ["pizza", 49, 4, "not_interested", "Going with a template builder."],
    ["nails", 38, 3, "not_interested", "No budget right now."],
    ["vet", 80, 6, "spoke_with_owner", "Office manager, needs approval from corporate."],
    ["vet", 74, 2, "not_interested", "Corporate handles websites."],
    ["smile", 195, 10, "deal_closed", "Signed for full site."],
  ];
  await ins(
    "calls",
    calls.map(([key, d, minutes, outcome, notes, fu], i) => ({
      business_id: ids[key],
      called_at: ago(d, 10 + (i % 7), (i * 13) % 60),
      duration_minutes: minutes,
      phone: list.findIndex((b) => b.key === key) >= 0 ? `(512) 555-${String(1000 + list.findIndex((b) => b.key === key) * 137).slice(-4)}` : null,
      outcome,
      notes,
      follow_up_date: fu !== undefined ? day(fu) : null,
      is_sample: true,
    })),
  );

  // ---------- emails
  type E = [key: string, daysAgo: number, dir: "sent" | "received", subject: string, status: string, body: string, followUp?: number];
  const emails: E[] = [
    ["rosa", 140, "sent", "A modern website for Rosa's Trattoria", "replied", "Hi Maria, following up on our call with a few ideas for an online menu and reservations…"],
    ["rosa", 139, "received", "Re: A modern website for Rosa's Trattoria", "received", "This looks great! What would it cost?"],
    ["peak", 112, "sent", "Mobile-friendly site proposal for Peak Plumbing", "opened", "Hi Dan, as discussed, here's what a modern site could look like…"],
    ["glow", 88, "sent", "Booking-ready website for Glow Beauty Studio", "replied", "Hi Aisha, here's the proposal including online booking…"],
    ["green", 60, "sent", "Proposal: GreenLeaf Landscaping website", "replied", "Hi Tom, thanks for the referral from Maria…"],
    ["iron", 40, "sent", "Iron Forge Fitness website proposal", "replied", "Hi Marcus, attached is the proposal for the membership site…"],
    ["iron", 3, "sent", "Your homepage design is ready for review", "opened", "Hi Marcus, the homepage design is ready. Let me know your thoughts."],
    ["corner", 16, "sent", "Website for Corner Café: pricing", "replied", "Hi Sophie, here are the package options we discussed…"],
    ["corner", 8, "received", "Re: Website for Corner Café: pricing", "received", "Could you do maintenance for $59/month instead of $79?", 1],
    ["volt", 20, "sent", "Proposal: Volt Electric website + Google optimisation", "no_response", "Hi Ray, attached is the written proposal…", -6],
    ["paws", 11, "sent", "Examples of pet business websites", "opened", "Hi Linda, here are three examples of sites I built…", 2],
    ["sparkle", 14, "sent", "Pricing for Sparkle Cleaning website", "sent", "Hi Jasmine, here's an overview of pricing…", -1],
    ["auto", 20, "sent", "A new website for Mike's Auto Repair", "no_response", "Hi Mike, I noticed your current site isn't mobile friendly…"],
    ["bloom", 15, "sent", "A website to showcase Bloom Floral Design", "no_response", "Hi Hannah, love your Instagram work…", 0],
    ["summit", 9, "sent", "Summit Roofing website idea", "opened", "Hi Greg, following our call, here's a quick concept…"],
    ["lens", 10, "sent", "Moving Golden Hour Photography off Wix", "sent", "Hi Chris, here's how a custom site would improve your SEO…"],
    ["law", 2, "sent", "Modernising harpercolelaw.com", "sent", "Hi James, I noticed your site has no SSL certificate…", 5],
    ["peak", 30, "sent", "Payment reminder: invoice INV-1003", "opened", "Hi Dan, a friendly reminder that the remaining balance is due…"],
  ];
  await ins(
    "emails",
    emails.map(([key, d, direction, subject, status, body, fu], i) => {
      const b = list.find((x) => x.key === key)!;
      return {
        business_id: ids[key],
        direction,
        counterpart_email: `${b.contact.split(" ").at(-1)!.toLowerCase()}@${slug(b.name)}.com`,
        subject,
        body,
        sent_at: ago(d, 9 + (i % 8), (i * 7) % 60),
        status,
        follow_up_date: fu !== undefined ? day(fu) : null,
        is_sample: true,
      };
    }),
  );

  // ---------- client services
  const svc = (key: string, name: string, category: string, billing: string, price: number, startDaysAgo: number, active = true, endDaysAgo?: number) => ({
    business_id: ids[key], name, category, billing, price, start_date: day(-startDaysAgo), active,
    end_date: endDaysAgo !== undefined ? day(-endDaysAgo) : null, is_sample: true,
  });
  await ins("client_services", [
    svc("rosa", "Restaurant website (5 pages + reservations)", "website_development", "one_time", 2800, 128),
    svc("rosa", "Website maintenance", "maintenance", "monthly", 79, 100),
    svc("rosa", "Managed hosting", "hosting", "monthly", 25, 100),
    svc("peak", "Service business website", "website_development", "one_time", 2200, 96),
    svc("peak", "Website maintenance", "maintenance", "monthly", 79, 60),
    svc("glow", "Salon website with booking", "website_development", "one_time", 1900, 70),
    svc("glow", "Managed hosting", "hosting", "monthly", 25, 40),
    svc("green", "Landscaping website with gallery", "website_development", "one_time", 2400, 45),
    svc("iron", "Gym website with membership sign-up", "website_development", "one_time", 3200, 21),
    svc("smile", "Dental practice website", "website_development", "one_time", 3500, 180),
    svc("smile", "Website maintenance", "maintenance", "monthly", 99, 150, false, 60),
  ]);

  // ---------- projects
  const P = {
    rosa: id(), peak: id(), glow: id(), green: id(), iron: id(), smile: id(),
  };
  const proj = (pid: string, key: string, name: string, price: number, start: number, deadline: number, status: string, description: string, dev: string) => ({
    id: pid, business_id: ids[key], name, price, start_date: day(-start), deadline: day(deadline), status, description, dev_notes: dev,
    is_sample: true, created_at: ago(start, 11),
  });
  await ins("projects", [
    proj(P.rosa, "rosa", "Rosa's Trattoria website", 2800, 127, -95, "delivered", "5-page restaurant site with online menu and reservation form.", "Next.js + headless CMS for menu. Reservation form emails the restaurant."),
    proj(P.peak, "peak", "Peak Plumbing redesign", 2200, 95, -60, "delivered", "Mobile-first redesign with click-to-call and service area pages.", "Migrated old content. Set up Google Business Profile links."),
    proj(P.glow, "glow", "Glow Beauty Studio site", 1900, 69, -35, "completed", "Salon website with service menu and booking widget.", "Booking via their scheduling tool embed. Waiting on final photos to hand over."),
    proj(P.green, "green", "GreenLeaf Landscaping site", 2400, 44, 6, "client_review", "Portfolio site with project gallery and quote request form.", "Gallery uses lazy-loaded images. Client reviewing copy."),
    proj(P.iron, "iron", "Iron Forge Fitness site", 3200, 20, 18, "development", "Gym website with membership sign-up and class schedule.", "Homepage design approved. Building schedule page."),
    proj(P.smile, "smile", "Bright Smile Dental website", 3500, 180, -150, "delivered", "Practice website with team bios and appointment request form.", "Handed over to their new agency."),
  ]);

  const checklist = (pid: string, items: [string, boolean][]) =>
    items.map(([title, done], i) => ({ project_id: pid, title, done, position: i }));
  const std = (doneCount: number) =>
    ["Kickoff call & requirements", "Collect logo, photos and copy", "Sitemap & wireframes", "Homepage design", "Inner page designs", "Build pages", "Mobile & browser testing", "SEO basics (titles, meta, sitemap)", "Client review", "Launch & DNS", "Handover & training"]
      .map((t, i) => [t, i < doneCount] as [string, boolean]);
  await ins("project_checklist_items", [
    ...checklist(P.rosa, std(11)), ...checklist(P.peak, std(11)), ...checklist(P.glow, std(10)),
    ...checklist(P.green, std(8)), ...checklist(P.iron, std(5)), ...checklist(P.smile, std(11)),
  ]);

  // ---------- tasks
  const task = (title: string, due: number | null, priority: string, kind: string, key?: string, status = "todo", description?: string, project?: string) => ({
    title, due_date: due === null ? null : day(due), priority, kind, business_id: key ? ids[key] : null, status,
    description: description ?? null, project_id: project ?? null, is_sample: true,
  });
  await ins("tasks", [
    task("Call Sophie about maintenance discount", 0, "high", "follow_up", "corner", "todo", "She asked for $59/month. Decide on counter-offer."),
    task("Send pet business examples follow-up", 0, "medium", "follow_up", "paws"),
    task("Follow up with Ray on proposal", -3, "high", "follow_up", "volt", "todo", "No response to proposal email."),
    task("Call Mike after busy season", -2, "medium", "follow_up", "auto"),
    task("Call Jasmine with pricing questions", -1, "urgent", "follow_up", "sparkle"),
    task("Follow up with Hannah (voicemail)", 0, "low", "follow_up", "bloom"),
    task("Collect final photos from Aisha", 1, "medium", "task", "glow", "in_progress", undefined, P.glow),
    task("Apply review feedback for GreenLeaf", 3, "high", "task", "green", "todo", undefined, P.green),
    task("Build class schedule page", 5, "high", "task", "iron", "in_progress", undefined, P.iron),
    task("Research Fade Masters online presence", 2, "low", "task", "barber"),
    task("Prepare proposal for Harper & Cole", 4, "medium", "task", "law"),
    task("Renew domain for Rosa's Trattoria", 12, "medium", "task", "rosa"),
    task("Send invoice reminder to Peak Plumbing", -5, "high", "follow_up", "peak", "done"),
    task("Set up monthly hosting invoices", -10, "medium", "task", undefined, "done"),
    task("Update portfolio page with Glow Beauty", 7, "low", "task"),
  ]);

  // ---------- invoices + items + payments
  type I = { key: string; num: number; issue: number; due: number; status: string; project?: string; items: [string, number, number, string][]; payments: [daysAgo: number, amount: number, method: string][] };
  const invoices: I[] = [
    { key: "smile", num: 1001, issue: 179, due: 165, status: "sent", project: P.smile, items: [["Dental practice website: design & development", 1, 3500, "website_development"]], payments: [[170, 1750, "bank_transfer"], [148, 1750, "bank_transfer"]] },
    { key: "rosa", num: 1002, issue: 127, due: 113, status: "sent", project: P.rosa, items: [["Restaurant website (5 pages)", 1, 2400, "website_development"], ["Online reservation system", 1, 400, "website_development"]], payments: [[124, 1400, "bank_transfer"], [94, 1400, "card"]] },
    { key: "peak", num: 1003, issue: 95, due: 81, status: "sent", project: P.peak, items: [["Website redesign: deposit (50%)", 1, 1100, "website_development"], ["Website redesign: final (50%)", 1, 1100, "website_development"]], payments: [[92, 1100, "bank_transfer"], [28, 1100, "bank_transfer"]] },
    { key: "glow", num: 1004, issue: 69, due: 55, status: "sent", project: P.glow, items: [["Salon website design & build", 1, 1600, "website_development"], ["Booking widget integration", 1, 300, "website_development"]], payments: [[66, 950, "card"], [30, 950, "card"]] },
    { key: "green", num: 1005, issue: 44, due: 30, status: "sent", project: P.green, items: [["Landscaping website: deposit (50%)", 1, 1200, "website_development"], ["Landscaping website: balance (50%)", 1, 1200, "website_development"]], payments: [[41, 1200, "bank_transfer"]] },
    { key: "iron", num: 1006, issue: 20, due: 6, status: "viewed", project: P.iron, items: [["Gym website: deposit (50%)", 1, 1600, "website_development"]], payments: [[17, 1600, "stripe"]] },
    { key: "rosa", num: 1007, issue: 33, due: 19, status: "sent", items: [["Website maintenance (monthly)", 1, 79, "maintenance"], ["Managed hosting (monthly)", 1, 25, "hosting"]], payments: [[25, 104, "card"]] },
    { key: "peak", num: 1008, issue: 25, due: 11, status: "sent", items: [["Website maintenance (monthly)", 1, 79, "maintenance"]], payments: [] },
    { key: "rosa", num: 1009, issue: 3, due: 11, status: "sent", items: [["Website maintenance (monthly)", 1, 79, "maintenance"], ["Managed hosting (monthly)", 1, 25, "hosting"]], payments: [] },
    { key: "iron", num: 1010, issue: 0, due: 14, status: "draft", project: P.iron, items: [["Gym website: final payment (50%)", 1, 1600, "website_development"]], payments: [] },
  ];
  const invIds = invoices.map(() => id());
  await ins(
    "invoices",
    invoices.map((inv, i) => ({
      id: invIds[i], business_id: ids[inv.key], project_id: inv.project ?? null, invoice_number: `INV-${inv.num}`,
      issue_date: day(-inv.issue), due_date: day(-inv.issue + 14), status: inv.status, tax_rate: 0,
      notes: "Payment due within 14 days. Thank you for your business!",
      sent_at: inv.status !== "draft" ? ago(inv.issue, 12) : null, viewed_at: inv.status === "viewed" ? ago(inv.issue - 1, 9) : null,
      is_sample: true, created_at: ago(inv.issue, 11),
    })),
  );
  await ins(
    "invoice_items",
    invoices.flatMap((inv, i) => inv.items.map(([description, quantity, unit_price, category], pos) => ({ invoice_id: invIds[i], description, quantity, unit_price, category, position: pos }))),
  );
  await ins(
    "income",
    invoices.flatMap((inv, i) =>
      inv.payments.map(([d, amount, method]) => ({
        invoice_id: invIds[i], amount, received_on: day(-d), category: inv.items[0]![3], method, reference: `Payment for INV-${inv.num}`, is_sample: true,
      })),
    ),
  );
  // Monthly maintenance/hosting paid outside invoices (e.g. automatic card payments)
  const recurring: Record<string, unknown>[] = [];
  for (let m = 1; m <= 5; m++) {
    recurring.push({ business_id: ids.rosa, amount: 79, received_on: day(-(m * 30) - 5), category: "maintenance", method: "card", reference: "Monthly maintenance (auto-pay)", is_sample: true });
    recurring.push({ business_id: ids.rosa, amount: 25, received_on: day(-(m * 30) - 5), category: "hosting", method: "card", reference: "Monthly hosting (auto-pay)", is_sample: true });
  }
  for (let m = 1; m <= 2; m++) {
    recurring.push({ business_id: ids.glow, amount: 25, received_on: day(-(m * 30) + 8), category: "hosting", method: "card", reference: "Monthly hosting (auto-pay)", is_sample: true });
  }
  recurring.push({ business_id: ids.smile, amount: 99, received_on: day(-120), category: "maintenance", method: "bank_transfer", reference: "Maintenance", is_sample: true });
  recurring.push({ business_id: ids.smile, amount: 99, received_on: day(-90), category: "maintenance", method: "bank_transfer", reference: "Maintenance", is_sample: true });
  recurring.push({ business_id: null, amount: 150, received_on: day(-52), category: "other", method: "paypal", reference: "Logo touch-up for a friend's shop", is_sample: true });
  await ins("income", recurring);

  // ---------- expenses (last ~6 months)
  const exp: Record<string, unknown>[] = [];
  for (let m = 0; m < 6; m++) {
    const base = m * 30;
    exp.push({ amount: 20, spent_on: day(-base - 2), category: "ai_subscriptions", vendor: "Claude Pro", description: "AI assistant subscription", is_recurring: true, is_sample: true });
    exp.push({ amount: 20, spent_on: day(-base - 4), category: "ai_subscriptions", vendor: "ChatGPT Plus", description: "AI assistant subscription", is_recurring: true, is_sample: true });
    exp.push({ amount: 19, spent_on: day(-base - 6), category: "hosting", vendor: "Vercel", description: "Hosting plan", is_recurring: true, is_sample: true });
    exp.push({ amount: 15, spent_on: day(-base - 8), category: "software", vendor: "Figma", description: "Design tool", is_recurring: true, is_sample: true });
    if (m % 2 === 0) exp.push({ amount: 60 + m * 10, spent_on: day(-base - 12), category: "advertising", vendor: "Facebook Ads", description: "Local business ad campaign", is_sample: true });
  }
  exp.push(
    { amount: 12, spent_on: day(-126), category: "domains", vendor: "Namecheap", description: "rosastrattoria.com", is_sample: true },
    { amount: 12, spent_on: day(-94), category: "domains", vendor: "Namecheap", description: "peakplumbingtx.com renewal", is_sample: true },
    { amount: 12, spent_on: day(-68), category: "domains", vendor: "Namecheap", description: "glowbeautystudio.com", is_sample: true },
    { amount: 14, spent_on: day(-43), category: "domains", vendor: "Cloudflare", description: "greenleaflandscaping.com", is_sample: true },
    { amount: 49, spent_on: day(-80), category: "software", vendor: "Envato", description: "Stock photos", is_sample: true },
    { amount: 120, spent_on: day(-35), category: "other", vendor: "Office Depot", description: "Business cards & flyers", is_sample: true },
    { amount: 35, spent_on: day(-15), category: "other", vendor: "Local Chamber", description: "Networking event ticket", is_sample: true },
  );
  await ins("expenses", exp);

  const { data: auth } = await sb.auth.getUser();
  await sb.from("settings").update({ sample_data_loaded: true, next_invoice_number: 1011 }).eq("owner_id", auth.user!.id);
}

/** Deletes rows marked as sample data. Real records you added are kept. */
export async function removeSampleData() {
  const sb = supabase();
  // Order matters: children first. Businesses cascade to calls, emails, projects, invoices and their payments.
  for (const table of ["income", "expenses", "tasks", "invoices", "projects", "client_services", "emails", "calls", "businesses"]) {
    const { error } = await sb.from(table).delete().eq("is_sample", true);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}
