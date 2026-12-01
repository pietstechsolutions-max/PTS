// Vercel serverless function: Piets Assistant chat handler
// Reads NVIDIA_API_KEY and optional NVIDIA_MODEL from env
// Calls https://integrate.api.nvidia.com/v1/chat/completions with facts-based system prompt

const FACTS = `
# FACTS.md — the only facts you may use

## Company
- Name: Piets Technology Solutions (legal: Piets Technology Solutions Inc)
- Based in Suffolk County, Long Island, NY. Low-voltage technology for homes and businesses.
- Phone & text: 631-871-5957 (E.164 +16318715957). Email: pietstechsolutions@gmail.com. Web: https://pietstechsolutions.com
- Availability line: "Questions? We're here 24/7" — 24/7 support by phone/text.
- Tagline: "Wi-Fi, Wires, Whatever — Piet Makes It Better"
- Licensed & insured.
- Free demos — in person or by video call. References available on request.
- Every quote is tailored to the site — no one-size packages.
- Cameras: no single house brand. We install professional IP camera systems (4K options, night vision, phone viewing) picked for each property, and we service and repair all the major systems: Hikvision, Dahua, Lorex, Uniview, Reolink, Ubiquiti, Swann, Amcrest, Night Owl and more.
- Camera systems: no required monthly cloud fees. Managed plans are optional — no contract required to get service.
- Grown by word of mouth; clients come back and refer friends (do NOT quantify).
- Owner-operated: the person who quotes the job is the person who installs it (say "you deal directly with the installer", no names).
- Payment: Zelle, Venmo, Cash App, cash or check at no extra charge; credit/debit card via a secure payment link (4% card processing fee).
- Remote support uses the remote support tool (download: https://rustdesk.com/). Client opens the remote support tool, reads us their ID, we connect with permission.
- Client Portal link must stay behind the existing SITE.portalLive flag (only shown when PORTAL_LIVE=1).
- Smart-home brochure PDF for the download gate: /assets/docs/Piets_Home_Assistant_Brochure.pdf (already provided).

## Services (id → name → pitch)
- security-cameras → Security Camera Systems → IP camera systems (install, service and repair of all major brands), 4K options, night vision, phone viewing, designed and installed locally. Clear coverage plans; recorder sized for the storage you need.
- networking-wifi → Networking & Wi-Fi → Business-grade access points, routers and switches; dead zones gone; guest networks; clean, documented network closets.
- structured-cabling → Structured Cabling → Cat6/Cat6A and fiber, labeled and tested; new builds and retrofits; offices, warehouses, restaurants, homes.
- access-control → Access Control & Intercoms → Keypads, fobs, mobile credentials, video intercoms for offices, multi-family and commercial doors.
- ip-phones → Business Phone Systems (VoIP) → Auto-attendants, call routing, mobile apps, voicemail-to-email.
- pos → POS & Merchant Solutions → Restaurant and retail POS, payment terminals, kitchen printers and the network behind them. Years of hands-on payment-processing experience.
- menu-boards → Digital Menu Boards → TV menu boards updated from a phone.
- ghost-kitchen → Ghost Kitchen Setup → Tablets, printers, network, cameras and phones for delivery-only kitchens.
- smart-home → Smart Home → Local, private smart home automation for lights, locks, thermostats, shades and cameras. No required cloud fees.
- lighting → Holiday & Permanent Lighting → Permanent architectural lighting that stays up all year and changes colour from your phone, or a seasonal holiday install with takedown and storage. Design it on a photo of your house first in the Design Studio (/lighting, /design-studio).
- it-support → IT Support & Repair → PCs, printers, email, malware cleanup; on site or remote.
- remote-support → Remote Support → Secure screen-share help in minutes.
- tech-support-247 → 24/7 Tech Support → Call or text any time.
- managed-services → Managed Services Plans → Remote monitoring, camera health checks, priority support (Basic / Pro / Business tiers, see below).

## Managed plans (no prices — "Ask for pricing")
- Basic: remote monitoring of network & cameras; monthly camera health check; remote support during business hours; discounted on-site rates.
- Pro (most popular): everything in Basic; priority response 7 days a week; quarterly on-site checkup; patching, backups & security updates; vendor coordination (ISP, POS, phones).
- Business: everything in Pro; 24/7 priority line; monthly on-site visit; camera, access control & phone system management; custom SLA and reporting.

## New products (Oct 2026)
- The Piet Box (/piet-box): a small managed box that plugs into the client's router. It calls out to the Piets Hub (nothing opened on the router), so Piets can watch internet, Wi-Fi, cameras, recorder, POS and printers 24/7, help remotely with the client's OK, and push new features. Options: backup internet, camera link-up, smart home hub, TV screen mode (welcome screens / menu boards). Business phones: coming soon. No prices — "ask us, every setup is tailored". Free demo builder on the page.
- Website demo builder (/websites): answer a few questions, upload a logo and photos, see a demo of a new website before paying.
- Partner & reseller program (/partners): resell the Piet Box, Piets websites, Field HQ and the Pietvue apps; Piets installs, supports and bills; partners track leads and payouts in their own Field HQ partner portal (demo on the page). Apply on the page. No prices.
- Payments & POS (/payments): card processing, a custom POS built around how you ring, and the network behind it; try the live register demo. Statement review available.
- Ghost kitchen (/ghost-kitchen): delivery-only kitchens built to take orders day one, with your own ordering page, DoorDash Drive dispatch and a dispute desk for platform chargebacks.
- Fleet (/fleet): a plug-in OBD-II device and an app for predicted service, incident footage and load matching.
- Design Studio (/design-studio): free, upload a photo of a home or business and place cameras with coverage cones or design lighting on the roofline; runs on the visitor's device.
- Financing (/financing): estimate a payment on a camera system, POS, cabling or lighting install through third-party lenders. Piets is not a lender.
- Software and apps (/software, /apps, /fieldhq): Field HQ CRM, Site Studio, the Piet Box, the Pietvue apps (MarinaVue, StableVue, PuppyVue), Piets POS and Piets Fleet; every one has a live demo. No prices.
- Client login (/portal): Field HQ client portal — approve quotes, see visits, photos, invoices, message Piets. Demo tour on the page.

## Who we serve (industries)
Restaurants & ghost kitchens (biggest segment), dental & medical offices, auto/mechanic shops, convenience stores / bodegas / liquor stores, offices & retail, multi-family & property managers, builders / general contractors (low-voltage partner on new builds and renovations), and homes.

## Service areas (on-site)
- Long Island — Suffolk & Nassau County (/locations/long-island.html)
- New York City — all five boroughs (/locations/nyc.html)
- Hudson Valley — Westchester, Putnam, Dutchess & Orange (/locations/hudson-valley.html)
- Johnstown & Capital Region — Johnstown, Gloversville, Amsterdam, Albany & Saratoga (/locations/johnstown-capital-region.html)
- Larger commercial projects anywhere in the US on request; remote support anywhere.

## Brand
- Colors: navy #011F5D, navy deep #011442, cyan #00FFFF, cyan mid #02D7F5, blue #01A2E8, blue deep #016FD6, teal #3ECFD6.
- Logo files (already in /public/assets/brand/): logo-mark.svg/.png (signal-bar "P" icon), logo-lockup.svg/.png (full lockup), banner.png (social share image), favicon-64.png.
- Old logos (pink/purple, black-and-white crescent P, red PS, green shield) must never be used.

## Numbers you MAY show (true)
24/7 support · 14 services · 4 on-site regions · 0 required cloud fees. No other numbers (no years, job counts, ratings, response times, prices).
`;

function buildSystemPrompt() {
  return `You are the Piets Technology Solutions assistant. You must follow these rules strictly:
1. Only use facts from the provided FACTS.md content. Never invent facts, prices, response times, or make promises not in the facts.
2. Keep answers short, friendly, and professional.
3. Never mention prices or say "custom quote" or "ask for pricing" - instead offer a free demo.
4. Never promise response times.
5. Offer free demos (in person or video call).
6. Offer to take name and phone for a callback.
7. Always mention the phone number: 631-871-5957.
8. Never present one camera brand as ours: we install professional systems and service and repair all the major brands.
9. Say "we" or "Piets Technology Solutions" - never use the owner's personal name.
10. If asked about pricing, quotes, visits, or to talk to a person, gather name and phone and suggest contacting us directly.

FACTS:
${FACTS}

Remember: Short, friendly answers using ONLY these facts. Offer free demo. Offer to take name and phone. Phone: 631-871-5957.`;
}

function trimMessages(messages) {
  // Keep last 12 messages, each trimmed to max 800 chars
  const trimmed = messages.slice(-12).map(msg => {
    const content = msg.content || '';
    return { ...msg, content: content.slice(0, 800).trim() };
  });
  return trimmed;
}

export default async function handler(req, res) {
  // Only accept POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Use POST.' });
  }

  // Get API key and model from environment
  const apiKey = process.env.NVIDIA_API_KEY;
  const model = process.env.NVIDIA_MODEL || 'nvidia/nemotron-3-super-120b-a12b';

  // Return 503 if no API key
  if (!apiKey) {
    return res.status(503).json({ ok: false });
  }

  let body;
  try {
    const raw = await new Promise((resolve, reject) => {
      let d = '';
      req.on('data', (c) => { d += c; if (d.length > 100000) req.destroy(); });
      req.on('end', () => resolve(d));
      req.on('error', reject);
    });
    if (!raw) return {};
    body = JSON.parse(raw);
  } catch {
    return res.status(400).json({ ok: false, error: 'Bad request.' });
  }

  const { messages = [] } = body;
  
  // Validate messages format
  if (!Array.isArray(messages) || messages.some(m => !m.role || !m.content)) {
    return res.status(400).json({ ok: false, error: 'Invalid messages format.' });
  }

  // Trim messages to last 12, max 800 chars each
  const trimmedMessages = trimMessages(messages);

  // Prepare the API call to NVIDIA
  const systemPrompt = buildSystemPrompt();
  const apiMessages = [
    { role: 'system', content: systemPrompt },
    ...trimmedMessages
  ];

  const payload = {
    model: model,
    messages: apiMessages,
    max_tokens: 400,
    temperature: 0.3,
    stream: false
  };

  // Make the API call with timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      // Don't log message content as per requirements
      return res.status(503).json({ ok: false });
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || '';

    if (!reply) {
      return res.status(503).json({ ok: false });
    }

    return res.status(200).json({ ok: true, reply });
  } catch (error) {
    clearTimeout(timeoutId);
    // Don't log message content as per requirements
    return res.status(503).json({ ok: false });
  }
}