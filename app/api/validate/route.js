import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const contractNo = (body.contract_no || "").trim();

  if (!contractNo) {
    return NextResponse.json(
      { valid: false, customer_name: null, error: "กรุณากรอกเลขที่สัญญา" },
      { status: 400 }
    );
  }

  const client = getSupabaseClient();
  const { data, error } = await client
    .from("contracts")
    .select("contract_no, customer_name")
    .eq("contract_no", contractNo)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { valid: false, customer_name: null, error: `Database error: ${error.message}` },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json({
      valid: false,
      customer_name: null,
      error: "ไม่พบเลขที่สัญญานี้ในระบบ",
    });
  }

  return NextResponse.json({
    valid: true,
    customer_name: data.customer_name,
    error: null,
  });
}
