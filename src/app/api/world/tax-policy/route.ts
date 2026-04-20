import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import {
  getTaxPolicy,
  updateTaxPolicy,
} from "@/server/world/repository";
import type { GovernmentRegime } from "@/types/world";

const VALID_REGIMES = new Set<GovernmentRegime>(["democracy", "monarchy", "autocracy"]);

export async function GET(req: NextRequest) {
  const session = await getSession(req);
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    return NextResponse.json(getTaxPolicy());
  } catch (error) {
    console.error("[/api/world/tax-policy][GET]", error);
    return NextResponse.json({ error: "Failed to load tax policy" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session.accessToken) {
    return NextResponse.json({ error: "Unauthorized — sign in with GitHub" }, { status: 401 });
  }

  try {
    const body = await req.json() as {
      laborTaxPerHour?: number;
      regime?: GovernmentRegime;
    };

    const patch: {
      laborTaxPerHour?: number;
      regime?: GovernmentRegime;
    } = {};

    if (body.laborTaxPerHour !== undefined) {
      if (!Number.isInteger(body.laborTaxPerHour) || body.laborTaxPerHour < 0 || body.laborTaxPerHour > 8) {
        return NextResponse.json({ error: "laborTaxPerHour must be an integer between 0 and 8" }, { status: 400 });
      }
      patch.laborTaxPerHour = body.laborTaxPerHour;
    }

    if (body.regime !== undefined) {
      if (!VALID_REGIMES.has(body.regime)) {
        return NextResponse.json({ error: "Invalid regime" }, { status: 400 });
      }
      patch.regime = body.regime;
    }

    return NextResponse.json(updateTaxPolicy(patch));
  } catch (error) {
    console.error("[/api/world/tax-policy][POST]", error);
    return NextResponse.json({ error: "Failed to update tax policy" }, { status: 500 });
  }
}
