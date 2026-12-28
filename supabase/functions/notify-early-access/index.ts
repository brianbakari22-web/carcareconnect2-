import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string))

serve(async (req) => {
  if (req.headers.get("x-hook-secret") !== Deno.env.get("AUTH_HOOK_SECRET")) {
    return new Response("forbidden", { status: 403 })
  }
  const { email } = await req.json()
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Car Care Connect <onboarding@resend.dev>",
      to: ["brianbakari22@gmail.com"],
      subject: "New Android early-access request",
      html: `<p>New early-access request:</p><p><b>${esc(email)}</b></p><p>Add this address as a tester in the Play Console.</p>`
    })
  })
  return new Response(await r.text(), { status: r.status })
})


