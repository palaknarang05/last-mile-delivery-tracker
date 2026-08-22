# System Design Write-up

## Rate Calculation Engine

The rate engine (`backend/utils/rateEngine.js`) is designed around one
principle: **no business number lives in code**. Every rate, surcharge, and
threshold comes from a `RateCard` document that the admin edits through the
UI. The only constant in the code is the volumetric-weight divisor (5000),
which is an industry-standard packaging convention, not a business decision.

The calculation is a five-step pure function: detect both zones, compute
volumetric weight as `(L×B×H)/5000`, take the chargeable weight as the
maximum of actual weight, volumetric weight, and the rate card's configured
minimum floor, look up the correct per-kg rate (intra- or inter-zone,
B2B or B2C), and add a COD surcharge if applicable (flat or percentage,
again admin-configured). The breakdown — not just the total — is stored on
the order at creation time. This is a deliberate snapshot: if an admin later
edits the rate card, historical orders keep the numbers that were actually
charged, so the order remains auditable against the rate card version that
produced it. A separate `/orders/quote` endpoint reuses the exact same
function without persisting anything, which is what lets the frontend show
the customer a full price breakdown before they confirm — the same code
path computes both the preview and the final charge, so the two can never
drift out of sync.

## Zone Detection Approach

Zones are modelled as admin-defined documents, each holding a list of
pincodes it covers (`Zone.pincodes`). Detecting an address's zone is a
single indexed lookup: find the zone whose `pincodes` array contains the
address's pincode. This is intentionally simple rather than geo-polygon
based — pincode-to-zone mapping is how most Indian logistics rate cards are
actually built, it's trivial for an admin to maintain from a spreadsheet,
and it makes zone membership a discrete, auditable fact rather than a fuzzy
geometric calculation. If a pincode isn't covered by any active zone, order
creation fails fast with a clear error rather than silently defaulting to
some zone and mis-billing the customer. The trade-off is that this approach
can't handle sub-pincode precision (e.g. splitting one large pincode across
two zones); if that granularity were needed, the same lookup interface
(`detectZone(pincode)`) could be swapped for a geo-polygon or lat/lng-based
implementation without touching any calling code, since every consumer only
depends on the function's contract, not its internals.

## Auto-Assignment Logic

Agent assignment (`backend/utils/assignAgent.js`) runs in two layers.
First, it filters to agents who are `role: 'agent'`, `isAvailable: true`,
and whose home `zone` matches the order's pickup zone — this is the primary
notion of "nearest," since an agent's assigned zone is itself a proxy for
their operating area. If no one is free in that zone, the pool widens to
every available agent org-wide rather than leaving the order unassigned.
Second, within that candidate pool, agents are ranked: if the order carries
a live pickup coordinate and a candidate agent has reported a live
`currentLocation`, true haversine distance breaks ties precisely; agents
with no location run to the back of that comparison so unknown distance
never beats known distance. The final tie-break is current workload — the
number of orders a candidate already has in an active state
(`Picked Up | In Transit | Out for Delivery`) — so that when several agents
are equally "near," work spreads across the team instead of stacking on
whoever happens to sort first. This two-tier design (zone-first, then
distance/load) keeps assignment fast (no external geocoding calls needed
for the common case) while leaving room to lean harder on GPS as agents
adopt live location reporting.

## Failed Delivery Handling

The status lifecycle is enforced server-side via an explicit transition
table (`Created → Picked Up → In Transit → Out for Delivery → Delivered`,
with `Failed` reachable from any active state). An agent can only push a
transition listed for the order's current status; admins can override
directly, but every override is still written to the same append-only
`trackingHistory` array, tagged `[ADMIN OVERRIDE]`, so the audit trail never
has gaps or edits — it only ever grows. When an order is marked `Failed`,
the reason is captured and an email fires immediately. The customer's only
next action is `POST /orders/:id/reschedule`, which requires the order to
be in `Failed` state, sets a new `rescheduledDate`, transitions the order to
`Rescheduled`, and — critically — re-runs the exact same auto-assignment
function used at initial dispatch. This reuse matters: a rescheduled order
isn't a special case with its own logic, it's just a normal order re-entering
the assignment step, which means the original agent may or may not be
reselected depending on current availability and load, exactly as it would
for any new order.
