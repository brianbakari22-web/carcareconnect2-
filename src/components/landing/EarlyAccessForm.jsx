import { useState } from "react"
import { supabase } from "../../lib/supabase"

export default function EarlyAccessForm() {
  const [email, setEmail] = useState("")
  const [state, setState] = useState("idle")

  async function submit(e) {
    e.preventDefault()
    if (state === "sending") return
    setState("sending")
    try {
      const { data, error } = await supabase.rpc("request_early_access", { p_email: email })
      if (error) throw error
      setState(data === "ok" ? "done" : "invalid")
    } catch (err) {
      setState("error")
    }
  }

  const box = { background: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: 14, padding: "12px 16px", textAlign: "left", maxWidth: 360 }

  if (state === "done") {
    return (
      <div style={box}>
        <div style={{ fontSize: 13, color: "#fff", fontWeight: 700 }}>Thank you</div>
        <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>We will add you as a tester and email you the invite.</div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} style={box}>
      <div style={{ fontSize: 9, color: "#888" }}>Android app</div>
      <div style={{ fontSize: 13, color: "#fff", fontWeight: 700, marginBottom: 8 }}>Request early access</div>
      <div style={{ display: "flex", gap: 8 }}>
        <input type="email" required placeholder="you@email.com" value={email} onChange={e => { setEmail(e.target.value); if (state !== "idle") setState("idle") }}
          style={{ flex: 1, minWidth: 0, background: "#0f0f0f", border: "1px solid #333", borderRadius: 8, padding: "8px 10px", color: "#fff", fontSize: 13, outline: "none" }} />
        <button type="submit" disabled={state === "sending"}
          style={{ background: "#e6821e", border: "none", borderRadius: 8, color: "#fff", fontWeight: 700, fontSize: 12, padding: "8px 14px", cursor: "pointer" }}>
          {state === "sending" ? "Sending" : "Join"}
        </button>
      </div>
      {state === "invalid" && <div style={{ fontSize: 11, color: "#e24b4a", marginTop: 6 }}>That email does not look right.</div>}
      {state === "error" && <div style={{ fontSize: 11, color: "#e24b4a", marginTop: 6 }}>Something went wrong. Please try again.</div>}
      <div style={{ fontSize: 10, color: "#777", marginTop: 8, lineHeight: 1.5 }}>We use your email only to add you as an Android app tester.</div>
    </form>
  )
}
