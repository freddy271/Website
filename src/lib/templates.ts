import type { Business, EmailTemplate, Settings } from "./types";

/** Default email templates created for every new account. Placeholders in {{double_braces}} are filled in automatically. */
export const DEFAULT_TEMPLATES: Pick<EmailTemplate, "name" | "category" | "subject" | "body">[] = [
  {
    name: "Initial website offer",
    category: "initial_offer",
    subject: "A modern website for {{business_name}}",
    body: `Hi {{contact_name}},

My name is {{my_name}} and I build professional websites for local businesses in {{city}}.

I came across {{business_name}} and noticed {{observation}}. A modern, mobile-friendly website could help more customers find you on Google and contact you directly.

I'd love to show you a quick mockup of what your new site could look like, at no cost and with no obligation. Would you have 10 minutes this week for a short call?

Best regards,
{{my_name}}
{{my_business}}
{{my_phone}}`,
  },
  {
    name: "Follow-up after no response",
    category: "follow_up",
    subject: "Following up: website for {{business_name}}",
    body: `Hi {{contact_name}},

I wanted to follow up on my earlier message about a new website for {{business_name}}.

Most of my clients see more calls and bookings within the first few months of launching. I'd be happy to put together a free mockup so you can see the difference before deciding anything.

Is this something you'd be open to? A simple "yes" or "not now" is perfectly fine.

Thanks,
{{my_name}}
{{my_phone}}`,
  },
  {
    name: "Interested business response",
    category: "interested",
    subject: "Next steps for your new website, {{contact_name}}",
    body: `Hi {{contact_name}},

Thanks for your interest! I'm excited to work on a website for {{business_name}}.

To prepare an accurate proposal, could you send me:
- Your logo (if you have one)
- A few photos of your work, team or location
- Any websites you like the look of
- The main things you want customers to do on the site (call, book, request a quote…)

Once I have these I'll send a proposal and a design preview within a few days.

Best,
{{my_name}}`,
  },
  {
    name: "Pricing proposal",
    category: "pricing",
    subject: "Website proposal for {{business_name}}",
    body: `Hi {{contact_name}},

As promised, here is my proposal for the new {{business_name}} website:

Website design & development: {{price}}
- Custom, mobile-friendly design
- Up to 5 pages
- Contact / quote request form
- Basic SEO setup and Google Business Profile link
- Delivered in about 2–3 weeks

Optional monthly care plan: maintenance, updates and hosting.

Payment: 50% deposit to start, 50% on launch.

Let me know if you have any questions, or if you'd like to move ahead.

Best regards,
{{my_name}}
{{my_business}}`,
  },
  {
    name: "Project completion",
    category: "completion",
    subject: "Your new website is live! 🎉",
    body: `Hi {{contact_name}},

Great news: the new {{business_name}} website is now live at {{website}}.

Everything has been tested on desktop and mobile. I've also included a short guide on how to request changes.

If you're happy with the result, a short Google review would mean a lot to me. And if you know other business owners who need a website, I'd be grateful for the referral.

Thank you for trusting me with this project!

{{my_name}}`,
  },
  {
    name: "Payment reminder",
    category: "payment_reminder",
    subject: "Friendly reminder: invoice {{invoice_number}}",
    body: `Hi {{contact_name}},

I hope all is well! This is a friendly reminder that invoice {{invoice_number}} for {{amount_due}} was due on {{due_date}}.

If you've already sent the payment, please ignore this message. Otherwise, you can pay using the details on the invoice.

Let me know if you have any questions.

Thanks,
{{my_name}}
{{my_business}}`,
  },
];

export const PLACEHOLDERS: { key: string; description: string }[] = [
  { key: "business_name", description: "Business name" },
  { key: "contact_name", description: "Contact's first name" },
  { key: "city", description: "Business city" },
  { key: "website", description: "Business website" },
  { key: "price", description: "Estimated deal value" },
  { key: "my_name", description: "Your name (Settings)" },
  { key: "my_business", description: "Your agency name (Settings)" },
  { key: "my_phone", description: "Your phone (Settings)" },
  { key: "invoice_number", description: "Invoice number" },
  { key: "amount_due", description: "Invoice balance" },
  { key: "due_date", description: "Invoice due date" },
  { key: "observation", description: "Left for you to fill in" },
];

/** Replaces {{placeholders}} with real values. Unknown placeholders are left in place so you notice them. */
export function fillTemplate(text: string, vars: Record<string, string | null | undefined>) {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) => {
    const v = vars[key];
    return v ? v : match;
  });
}

export function templateVars(opts: {
  business?: Business | null;
  settings?: Settings | null;
  money?: (n: number) => string;
  extra?: Record<string, string>;
}) {
  const { business: b, settings: s, money = (n) => String(n) } = opts;
  return {
    business_name: b?.name,
    contact_name: b?.contact_name?.split(" ")[0],
    city: b?.city,
    website: b?.website,
    price: b && b.estimated_value ? money(b.estimated_value) : undefined,
    my_name: s?.owner_name,
    my_business: s?.business_name,
    my_phone: s?.phone,
    ...opts.extra,
  };
}
