import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getEventByIdOrSlug,
  getEventRevisions,
  recordDepositHold,
} from "@/lib/store";
import {
  buildBaseUrl,
  computeBeoTotals,
  formatCurrency,
} from "@/lib/beo-logic";

export const dynamic = "force-dynamic";

const depositBodySchema = z.object({
  payerName: z.string().optional(),
  forceDemo: z.boolean().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const event = await getEventByIdOrSlug(id);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = depositBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid deposit request" },
        { status: 400 }
      );
    }

    const totals = computeBeoTotals(event);
    if (totals.depositAmount <= 0) {
      return NextResponse.json(
        { error: "No deposit is required for this event." },
        { status: 400 }
      );
    }

    const payerName = parsed.data.payerName?.trim() || event.clientName;
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();

    // Real Stripe Checkout when STRIPE_SECRET_KEY is configured
    if (stripeKey && !parsed.data.forceDemo) {
      const baseUrl = buildBaseUrl(req);
      const currency = (event.currency || "USD").toLowerCase();
      const unitAmount = Math.round(totals.depositAmount * 100);

      const form = new URLSearchParams();
      form.set("mode", "payment");
      form.set("line_items[0][price_data][currency]", currency);
      form.set("line_items[0][price_data][unit_amount]", String(unitAmount));
      form.set(
        "line_items[0][price_data][product_data][name]",
        `${event.eventName} — ${totals.depositPercent}% Room Deposit Hold`
      );
      form.set(
        "line_items[0][price_data][product_data][description]",
        `${event.beoNumber} · ${totals.headcount} covers at ${event.venueName}`
      );
      form.set("line_items[0][quantity]", "1");
      form.set(
        "success_url",
        `${baseUrl}/e/${event.slug}?deposit=success&session_id={CHECKOUT_SESSION_ID}`
      );
      form.set("cancel_url", `${baseUrl}/e/${event.slug}?deposit=cancelled`);
      form.set("metadata[event_id]", event.id);
      form.set("metadata[beo_number]", event.beoNumber);
      form.set("metadata[payer_name]", payerName);
      if (event.clientEmail) form.set("customer_email", event.clientEmail);

      const stripeRes = await fetch(
        "https://api.stripe.com/v1/checkout/sessions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form.toString(),
        }
      );

      const session = (await stripeRes.json()) as {
        url?: string;
        id?: string;
        error?: { message?: string };
      };
      if (!stripeRes.ok || !session.url) {
        return NextResponse.json(
          {
            error:
              session.error?.message || "Could not create Stripe Checkout session",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        mode: "stripe_live",
        checkoutUrl: session.url,
        sessionId: session.id,
      });
    }

    // Stripe Test Mode Demo (zero-credential evaluator experience)
    const ref = `cs_test_demo_${crypto.randomBytes(6).toString("hex")}`;
    const amountLabel = formatCurrency(totals.depositAmount, event.currency);
    const result = await recordDepositHold(event.id, {
      mode: "held_demo",
      reference: ref,
      payerName,
      amountLabel,
    });
    if (!result) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    const revisions = await getEventRevisions(result.event.id);
    return NextResponse.json({
      mode: "stripe_demo",
      event: result.event,
      revision: result.revision,
      revisions,
      totals: computeBeoTotals(result.event),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Deposit failed" },
      { status: 500 }
    );
  }
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const url = new URL(req.url);
    const sessionId = url.searchParams.get("session_id")?.trim();
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();

    const event = await getEventByIdOrSlug(id);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (
      sessionId &&
      stripeKey &&
      event.depositStatus !== "held_stripe"
    ) {
      const stripeRes = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
        {
          headers: { Authorization: `Bearer ${stripeKey}` },
        }
      );
      if (stripeRes.ok) {
        const session = (await stripeRes.json()) as {
          payment_status?: string;
          metadata?: { payer_name?: string };
        };
        if (session.payment_status === "paid") {
          const totals = computeBeoTotals(event);
          const result = await recordDepositHold(event.id, {
            mode: "held_stripe",
            reference: sessionId,
            payerName: session.metadata?.payer_name || event.clientName,
            amountLabel: formatCurrency(totals.depositAmount, event.currency),
          });
          if (result) {
            return NextResponse.json({
              ok: true,
              verified: true,
              event: result.event,
              totals: computeBeoTotals(result.event),
            });
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      stripeConfigured: Boolean(stripeKey),
      event,
      totals: computeBeoTotals(event),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to verify deposit" },
      { status: 500 }
    );
  }
}
