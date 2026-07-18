import { NextResponse } from "next/server";
import { getSupabaseClient, getSessionClient, getServiceRoleClient } from "@/lib/supabase";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const contractNo = (body.contract_no || "").trim();

  if (!contractNo) {
    return NextResponse.json(
      { valid: false, customer_name: null, error: "กรุณากรอกเลขที่สัญญา" },
      { status: 400 }
    );
  }

  const publicClient = getSupabaseClient();
  const { data, error } = await publicClient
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

  // Establish a real Supabase Auth session for this browser, tagged with
  // this contract_no, so every later request can be scoped by RLS instead
  // of trusting whatever contract_no the client happens to send.
  const sessionClient = await getSessionClient();
  const { data: signInData, error: signInError } = await sessionClient.auth.signInAnonymously();

  if (signInError || !signInData?.user) {
    return NextResponse.json(
      { valid: false, customer_name: null, error: "เริ่มเซสชันไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }

  const serviceClient = getServiceRoleClient();
  const { error: identityError } = await serviceClient
    .from("customer_identities")
    .insert({ auth_uid: signInData.user.id, contract_no: contractNo });

  if (identityError) {
    return NextResponse.json(
      { valid: false, customer_name: null, error: "เริ่มเซสชันไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }

  // Force a fresh token so it picks up the contract_no claim from the
  // custom access token hook now that the identity mapping row exists.
  const { error: refreshError } = await sessionClient.auth.refreshSession();
  if (refreshError) {
    return NextResponse.json(
      { valid: false, customer_name: null, error: "เริ่มเซสชันไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    valid: true,
    customer_name: data.customer_name,
    error: null,
  });
}
