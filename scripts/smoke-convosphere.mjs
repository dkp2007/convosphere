const functionUrl =
  process.env.CONVOSPHERE_FUNCTION_URL ||
  (process.env.VITE_SUPABASE_URL
    ? `${process.env.VITE_SUPABASE_URL.replace(/\/$/, "")}/functions/v1/convosphere`
    : "");
const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "";
const sessionToken = process.env.CONVOSPHERE_SMOKE_SESSION_TOKEN || "";
const chatId = process.env.CONVOSPHERE_SMOKE_CHAT_ID || "";

async function call(path, args = {}, accessToken = "") {
  if (!functionUrl || !anonKey) {
    throw new Error("Set CONVOSPHERE_FUNCTION_URL or VITE_SUPABASE_URL, plus VITE_SUPABASE_ANON_KEY.");
  }
  const response = await fetch(functionUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      apikey: anonKey,
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ kind: "smoke", path, args }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.error) {
    throw new Error(`${path} failed: ${payload.error || response.statusText}`);
  }
  return payload.result;
}

async function run() {
  const checks = [];

  if (sessionToken) {
    checks.push(["auth.restoreSession", () => call("auth.restoreSession", { sessionToken })]);
    checks.push(["chats.list", () => call("chats.list", { sessionToken })]);
    checks.push(["qrLogin.createQrLoginRequest", () => call("qrLogin.createQrLoginRequest", {
      requesterDeviceId: "smoke",
      requesterDeviceName: "Smoke test",
      requesterOrigin: "smoke",
    })]);
  }

  if (sessionToken && chatId) {
    const clientSendId = `smoke-${Date.now()}`;
    checks.push(["chats.sendMessage", () => call("chats.sendMessage", {
      sessionToken,
      chatId,
      clientSendId,
      content: "Smoke test message",
      messageType: "text",
    })]);
    checks.push(["chats.listMessages", () => call("chats.listMessages", {
      sessionToken,
      chatId,
      limit: 5,
    })]);
  }

  checks.push(["storage.reachability", async () => {
    if (!process.env.VITE_SUPABASE_URL || !anonKey) return { skipped: true };
    const response = await fetch(`${process.env.VITE_SUPABASE_URL.replace(/\/$/, "")}/storage/v1/bucket`, {
      headers: { apikey: anonKey, authorization: `Bearer ${anonKey}` },
    });
    return { ok: response.status < 500, status: response.status };
  }]);

  if (!checks.length) {
    throw new Error("No smoke checks configured. Set CONVOSPHERE_SMOKE_SESSION_TOKEN and optionally CONVOSPHERE_SMOKE_CHAT_ID.");
  }

  for (const [name, check] of checks) {
    const result = await check();
    console.log(`ok ${name}`, JSON.stringify(result).slice(0, 240));
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
