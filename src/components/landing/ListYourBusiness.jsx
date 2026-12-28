import { useEffect } from "react"
import useIsMobile from "../../lib/useIsMobile"

const WA_LINK = "https://wa.me/254113858966?text=" + encodeURIComponent("Hi, I would like to list my business on Car Care Connect.")

const WHO = [
  "Garages and mechanics",
  "Car washes",
  "Tyre shops",
  "Auto electricians",
  "Panel beaters and auto glass",
  "Parts dealers and accessories shops",
  "Drivers for pickups and parts deliveries",
]

const STEPS = [
  { n: "1", title: "Create your account", text: "Sign up free as a service provider. Add your business name, your town and your location." },
  { n: "2", title: "We review it", text: "We review every account before it appears in search, within 2 business days. You get a notification in the app when it is done." },
  { n: "3", title: "Add your services", text: "Set your prices, opening hours and days off. Customers can then find and book you." },
]

const BENEFITS = [
  { title: "A public business page", text: "Customers find you in search and see your services, hours and town." },
  { title: "Control of your time", text: "Set your weekly hours, block days off and cap daily bookings." },
  { title: "Booking notifications", text: "Get alerted in the app as soon as a customer books." },
  { title: "A QR code for your shop", text: "Print it and let walk-in customers open your page in seconds." },
]

export default function ListYourBusiness() {
  const isMobile = useIsMobile()

  useEffect(() => {
    const prev = document.title
    document.title = "List your business | Car Care Connect"
    return () => { document.title = prev }
  }, [])

  const wrap = { maxWidth: 960, margin: "0 auto", padding: isMobile ? "0 1.25rem" : "0 2rem" }
  const h2 = { fontFamily: "Syne,sans-serif", fontSize: isMobile ? 22 : 28, fontWeight: 800, color: "#0f172a", margin: "0 0 1.5rem" }
  const btnPrimary = { display: "inline-block", background: "#e6821e", color: "#fff", fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 15, padding: "14px 28px", borderRadius: 100, textDecoration: "none" }
  const btnGhost = { display: "inline-block", background: "transparent", color: "#fff", border: "1.5px solid rgba(255,255,255,0.5)", fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 15, padding: "13px 28px", borderRadius: 100, textDecoration: "none" }

  return (
    <div style={{ fontFamily: "'DM Sans',sans-serif", color: "#0f172a", background: "#fff", minHeight: "100vh" }}>
      <header style={{ borderBottom: "1px solid #eef0f3" }}>
        <div style={{ ...wrap, display: "flex", alignItems: "center", justifyContent: "space-between", height: 60 }}>
          <a href="/" style={{ fontFamily: "Syne,sans-serif", fontWeight: 800, fontSize: 17, color: "#0f172a", textDecoration: "none" }}>Car Care Connect</a>
          <a href="/auth" style={{ fontSize: 13, fontWeight: 600, color: "#e6821e", textDecoration: "none" }}>Sign in</a>
        </div>
      </header>

      <section style={{ background: "linear-gradient(135deg,#0f172a,#1e293b)", color: "#fff", padding: isMobile ? "3rem 0" : "5rem 0" }}>
        <div style={wrap}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#e6821e", marginBottom: 12 }}>For businesses</div>
          <h1 style={{ fontFamily: "Syne,sans-serif", fontSize: isMobile ? 30 : 46, fontWeight: 800, lineHeight: 1.15, margin: "0 0 1rem", maxWidth: 680 }}>List your business on Car Care Connect</h1>
          <p style={{ fontSize: isMobile ? 15 : 17, lineHeight: 1.7, color: "rgba(255,255,255,0.8)", maxWidth: 620, margin: "0 0 2rem" }}>
            Get found by vehicle owners looking for a garage, car wash, tyre shop, auto electrician or parts near them. Free to list. We take a commission only on jobs that are completed.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <a href="/auth" style={btnPrimary}>Create your business account</a>
            <a href={WA_LINK} target="_blank" rel="noopener noreferrer" style={btnGhost}>Chat on WhatsApp</a>
          </div>
        </div>
      </section>

      <section style={{ padding: isMobile ? "2.5rem 0" : "4rem 0" }}>
        <div style={wrap}>
          <h2 style={h2}>Who can join</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {WHO.map(w => (
              <span key={w} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 100, padding: "8px 16px", fontSize: 14, color: "#334155" }}>{w}</span>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding: isMobile ? "2.5rem 0" : "4rem 0", background: "#f8fafc" }}>
        <div style={wrap}>
          <h2 style={h2}>How it works</h2>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3,1fr)", gap: 16 }}>
            {STEPS.map(s => (
              <div key={s.n} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "1.5rem" }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#e6821e", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Syne,sans-serif", fontWeight: 800, marginBottom: 12 }}>{s.n}</div>
                <div style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 16, marginBottom: 6 }}>{s.title}</div>
                <div style={{ fontSize: 14, lineHeight: 1.65, color: "#475569" }}>{s.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding: isMobile ? "2.5rem 0" : "4rem 0" }}>
        <div style={wrap}>
          <h2 style={h2}>What you get</h2>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2,1fr)", gap: 16 }}>
            {BENEFITS.map(b => (
              <div key={b.title} style={{ border: "1px solid #e2e8f0", borderRadius: 16, padding: "1.25rem 1.5rem" }}>
                <div style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{b.title}</div>
                <div style={{ fontSize: 14, lineHeight: 1.65, color: "#475569" }}>{b.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding: isMobile ? "2.5rem 0" : "4rem 0", background: "#0f172a", color: "#fff", textAlign: "center" }}>
        <div style={wrap}>
          <h2 style={{ ...h2, color: "#fff", margin: "0 0 0.75rem" }}>Ready to get started?</h2>
          <p style={{ fontSize: 15, color: "rgba(255,255,255,0.75)", margin: "0 0 1.75rem" }}>Signing up takes a few minutes. Questions first? Message us on WhatsApp.</p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <a href="/auth" style={btnPrimary}>Create your business account</a>
            <a href={WA_LINK} target="_blank" rel="noopener noreferrer" style={btnGhost}>Chat on WhatsApp</a>
          </div>
        </div>
      </section>

      <footer style={{ padding: "1.5rem 0", borderTop: "1px solid #eef0f3" }}>
        <div style={{ ...wrap, display: "flex", gap: 16, fontSize: 12, color: "#64748b", flexWrap: "wrap" }}>
          <span>Car Care Connect</span>
          <a href="/privacy" style={{ color: "#64748b" }}>Privacy</a>
          <a href="/terms" style={{ color: "#64748b" }}>Terms</a>
        </div>
      </footer>
    </div>
  )
}
