import { useState, useEffect } from "react"
import { supabase } from "../../lib/supabase"
import GlobalSearch from "./GlobalSearch"
import { VehicleIcon, ServicesIcon, SettingsIcon, TruckDriverIcon, MarketplaceIcon, GOServiceIcon, DiscoverIcon, SearchIcon, VehicleReportIcon, PowerIcon, MechanicIcon, CheckIcon, LoyaltyIcon, ProfileIcon, WalletIcon, TowingIcon, ShieldIcon } from "../../lib/cccIcons"

const NAV_LINKS = ["Services", "Marketplace", "Providers", "GO Service", "FAQ"]

const ROLES = [
  { key:"customer", icon:"vehicle", title:"Vehicle Owners", tagline:"Book, track, relax.", desc:"Find verified mechanics near you, get 24/7 emergency help, order genuine parts and track every job live.", color:"#e6821e", bg:"#fff8f0", border:"#e6821e25", img:"https://images.unsplash.com/photo-1611448746128-7c39e03b71e4?w=600&q=80", cta:"Book a service", path:"/auth", perks:["Verified mechanics","Live GPS tracking","M-Pesa payments","Service guarantee"] },
  { key:"provider", icon:"services", title:"Garages and Shops", tagline:"List. Earn. Grow.", desc:"Reach thousands of vehicle owners across Kenya. Manage bookings, dispatch mechanics and receive instant payments.", color:"#378add", bg:"#eff6ff", border:"#378add25", img:"https://images.unsplash.com/photo-1551522435-b2347f669045?w=600&q=80", cta:"List your business", path:"/auth", perks:["Keep up to 95%","Free to register","Real-time bookings","Mechanic management"] },
  { key:"mechanic", icon:"settings", title:"Mechanics", tagline:"Get jobs. Get paid.", desc:"Receive job assignments from your garage, track your earnings, upload before and after photos and grow your reputation.", color:"#1d9e75", bg:"#f0fdf4", border:"#1d9e7525", img:"https://images.unsplash.com/photo-1702146713858-8e7d1cc29fe8?w=600&q=80", cta:"Join as mechanic", path:"/mechanic-login", perks:["Assigned jobs","Earnings dashboard","Photo documentation","Parts requests"] },
  { key:"driver", icon:"driver", title:"Drivers", tagline:"Drive. Deliver. Earn.", desc:"Accept vehicle pickup and parts delivery jobs across Kenya. GPS-guided routes, earnings tracking and a PANIC button for safety.", color:"#8b5cf6", bg:"#faf5ff", border:"#8b5cf625", img:"https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=600&q=80", cta:"Become a driver", path:"/auth", perks:["Earn per delivery","GPS navigation","PANIC button","Performance tracking"] },
  { key:"dealer", icon:"marketplace", title:"Parts Dealers", tagline:"List parts. Sell more.", desc:"Sell genuine and aftermarket parts online. Manage inventory, fulfill orders and reach mechanics and vehicle owners across Kenya.", color:"#f59e0b", bg:"#fefce8", border:"#f59e0b25", img:"https://images.unsplash.com/photo-1487754180451-c456f719a1fc?w=600&q=80", cta:"List your parts", path:"/auth", perks:["Keep 95%","Inventory management","Order fulfillment","Delivery network"] },
]

const SERVICES = [
  { icon:"services", name:"Mechanic booking", desc:"Verified garages near you" },
  { icon:"emergency", name:"GO Emergency", desc:"24/7 roadside help" },
  { icon:"vehicle", name:"Concierge", desc:"Car pickup and return" },
  { icon:"marketplace", name:"Parts marketplace", desc:"Genuine parts delivered" },
  { icon:"discover", name:"Car wash", desc:"Book a wash near you" },
  { icon:"search", name:"Diagnostics", desc:"OBD scan and fault codes" },
  { icon:"towing", name:"Tyre service", desc:"Supply, fit and balance" },
  { icon:"power", name:"Auto electrical", desc:"Wiring, battery, alternator" },
  { icon:"discover", name:"Painting", desc:"Respray and touch-up" },
  { icon:"mechanic", name:"Body repair", desc:"Dent removal and panels" },
  { icon:"check", name:"Inspection", desc:"Pre-purchase vehicle check" },
  { icon:"loyalty", name:"Loyalty rewards", desc:"Earn on every booking" },
]

const TESTIMONIALS = [
  { initials:"JM", color:"#e6821e", name:"James M.", role:"Vehicle owner · Nairobi", text:"Used CCC to book a mechanic late at night. The process was seamless — found a verified garage, paid via M-Pesa and had my car sorted by morning. Incredible service." },
  { initials:"PK", color:"#378add", name:"Peter K.", role:"Garage owner Nakuru", text:"CCC has tripled my monthly bookings. The dashboard is clean, payments are instant and I can manage all my mechanics from one place." },
  { initials:"AM", color:"#1d9e75", name:"Amina M.", role:"Mechanic Mombasa", text:"I get job notifications instantly. The before and after photo system helps me show my work quality. My reputation has grown massively." },
  { initials:"DK", color:"#8b5cf6", name:"David K.", role:"Driver Kisumu", text:"I earn daily doing vehicle pickups and parts deliveries. The GPS is accurate and the PANIC button gives me confidence on the road." },
  { initials:"SW", color:"#f59e0b", name:"Sarah W.", role:"Parts dealer Eldoret", text:"My parts shop went online and I now sell to mechanics across Kenya. Inventory management is seamless and payments are always on time." },
  { initials:"TN", color:"#e24b4a", name:"Tom N.", role:"Vehicle owner Thika", text:"The GO Service saved me on the Thika highway at night. Mechanic arrived in 18 minutes and fixed my tyre. Absolutely brilliant." },
]

const FAQS = [
  { q:"How do I book a service?", a:"Search for a provider near you, select a service, pick a time and confirm. You will receive a notification once the provider confirms your booking." },
  { q:"What is GO Service?", a:"GO Service is 24/7 emergency roadside assistance. A certified mechanic comes to your exact GPS location when your car breaks down anywhere in Kenya. Just KES 500 callout fee." },
  { q:"Is payment secure?", a:"All payments are processed securely via M-Pesa (Daraja API) · CBK Regulated - regulated by the Central Bank of Kenya." },
  { q:"How do I register my business?", a:"Sign up, choose your business type and add your services or inventory. Our team verifies your profile before you go live. Registration is completely free." },
  { q:"How do mechanics get jobs?", a:"Mechanics are assigned jobs by their garage manager through the CCC platform. They receive real-time notifications and can track earnings from their own dashboard." },
  { q:"Can I track my mechanic?", a:"Yes. Once your booking is confirmed you can track your mechanic or driver live on the map inside the app in real time." },
  { q:"How does parts delivery work?", a:"Browse the parts marketplace, pay via M-Pesa or card, choose pickup or delivery. CCC drivers deliver parts across Kenya." },
  { q:"What is the Service Guarantee?", a:"If you are not satisfied with a completed service, file a claim within 7 days. We investigate and issue a full service voucher if the claim is approved." },
]

// PROVIDERS loaded dynamically from commission_rates table
const PROVIDER_META = {
  garage:       { icon:"services", type:"Garage / Mechanic", color:"#e6821e", desc:"Shop standard bookings" },
  parts_dealer: { icon:"marketplace", type:"Parts Dealer",      color:"#378add", desc:"Lowest platform fee" },
  tyre_shop:    { icon:"towing", type:"Tyre Shop",          color:"#8b5cf6", desc:"Tyre sales and fitting" },
  car_wash:     { icon:"discover", type:"Car Wash",           color:"#1d9e75", desc:"Wash queue management" },
  auto_electrician: { icon:"power", type:"Auto Electrician", color:"#f59e0b", desc:"Electrical service bookings" },
  panel_beater: { icon:"mechanic", type:"Panel Beater",       color:"#e24b4a", desc:"Bodywork bookings" },
}

export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false)
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768)
  useEffect(() => {
    const fn = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener("resize", fn)
    return () => window.removeEventListener("resize", fn)
  }, [])
  const [openFaq, setOpenFaq] = useState(null)
  const [activeRole, setActiveRole] = useState(0)
  const [roleCycle, setRoleCycle] = useState(true)

  useEffect(() => {
    if (!roleCycle) return
    const t = setInterval(() => setActiveRole(prev => (prev + 1) % ROLES.length), 5000)
    return () => clearInterval(t)
  }, [roleCycle])

  const [providers, setProviders] = useState(
    Object.entries(PROVIDER_META).map(([key,m])=>({ ...m, key, keep:"..." }))
  )
  const nav = (path) => window.location.href = path

  useEffect(() => {
    // Exact keys from commission_rates table
    const RATE_KEYS = {
      garage:            "garage_shop_standard",
      parts_dealer:      "parts_dealer",
      tyre_shop:         "tyre_shop",
      car_wash:          "car_wash_standard_wash",
      auto_electrician:  "auto_electrician_shop_standard",
      panel_beater:      "panel_beater_shop_standard",
    }
    supabase.from("commission_rates")
      .select("provider_type,provider_rate")
      .in("provider_type", Object.values(RATE_KEYS))
      .then(({ data, error }) => {
        if (error) { console.error("commission_rates error:", error); return }
        if (!data || !data.length) { console.log("No commission_rates data returned"); return }
        setProviders(prev => prev.map(p => {
          const dbKey = RATE_KEYS[p.key]
          const row = data.find(r => r.provider_type === dbKey)
          const rate = row ? Math.round(row.provider_rate * 100) : null
          return { ...p, keep: rate ? rate + "%" : "—" }
        }))
      })
  }, [])

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 20)
    window.addEventListener("scroll", fn)
    return () => window.removeEventListener("scroll", fn)
  }, [])

  const EB = { fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.12em", color:"#e6821e", display:"block", marginBottom:8 }
  const H2 = { fontFamily:"Syne,sans-serif", fontSize:"clamp(26px,4vw,40px)", fontWeight:800, letterSpacing:"-1px" }
  const BP = { background:"#e6821e", border:"none", borderRadius:12, color:"#fff", fontFamily:"DM Sans,sans-serif", fontSize:15, fontWeight:700, padding:"14px 28px", cursor:"pointer", display:"inline-flex", alignItems:"center", gap:8 }
  const BO = { background:"#fff", border:"2px solid #e0e0e0", borderRadius:12, color:"#0f172a", fontFamily:"DM Sans,sans-serif", fontSize:14, fontWeight:600, padding:"13px 26px", cursor:"pointer", display:"inline-flex", alignItems:"center", gap:8 }
  const role = ROLES[activeRole]
  const dynamicRoles = ROLES.map(r => {
    const match = providers.find(p => p.key === r.key)
    if (!match?.keep || match.keep === "—") return r
    return { ...r, perks: r.perks.map(perk => /^Keep/.test(perk) ? `Keep up to ${match.keep}` : perk) }
  })
  const displayRole = dynamicRoles[activeRole]

  return (
    <div style={{ fontFamily:"DM Sans,sans-serif", background:"#fff", color:"#0f172a", overflowX:"hidden" }}>
      <style>{`
        @import url("https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@400;500;600;700&display=swap");
        *{box-sizing:border-box;margin:0;padding:0;}
        html{scroll-behavior:smooth;}
        @media(max-width:768px){
          .lp-hide-mobile{display:none!important;}
          .lp-full-mobile{grid-template-columns:1fr!important;}
          .lp-hero-grid{grid-template-columns:1fr!important;gap:2rem!important;}
          .lp-stats-grid{grid-template-columns:repeat(2,1fr)!important;}
          .lp-steps-grid{grid-template-columns:1fr!important;gap:1.5rem!important;}
          .lp-footer-grid{grid-template-columns:1fr!important;gap:1.5rem!important;}
          .lp-role-grid{grid-template-columns:1fr!important;}
          .lp-role-img{height:260px!important;}
          .lp-role-pad{padding:1.5rem!important;}
          .lp-test-grid{grid-template-columns:1fr!important;}
        }
        .lp-card{background:#fff;border-radius:20px;border:1.5px solid #f0f0f0;padding:1.75rem;transition:all 0.25s;}
        .lp-card:hover{border-color:#e6821e30;box-shadow:0 12px 40px rgba(0,0,0,0.08);transform:translateY(-4px);}
        .svc-card{background:#f9f9f9;border-radius:16px;padding:1.5rem 1.25rem;text-align:center;border:1.5px solid transparent;transition:all 0.2s;cursor:pointer;}
        .svc-card:hover{background:#fff8f0;border-color:#e6821e;transform:translateY(-4px);box-shadow:0 8px 24px rgba(230,130,30,0.12);}
        .role-tab{background:#f8f8f8;border:1.5px solid transparent;border-radius:100px;padding:8px 18px;font-size:13px;font-weight:600;color:#888;cursor:pointer;transition:all 0.2s;white-space:nowrap;font-family:DM Sans,sans-serif;}
        .role-tab.on{background:#e6821e;color:#fff;border-color:#e6821e;}
        .faq-item{border:1.5px solid #f0f0f0;border-radius:14px;margin-bottom:8px;overflow:hidden;cursor:pointer;}
        .faq-item:hover{border-color:#e6821e30;}
        .prov-card{background:#fff;border:1.5px solid #f0f0f0;border-radius:18px;padding:1.5rem;text-align:center;transition:all 0.2s;cursor:pointer;}
        .prov-card:hover{transform:translateY(-4px);box-shadow:0 8px 28px rgba(0,0,0,0.08);}
        .town{background:#f8f8f8;border:1px solid #f0f0f0;border-radius:100px;padding:7px 16px;font-size:12px;color:#555;font-weight:500;display:inline-block;margin:4px;}
        .wa-float{position:fixed;bottom:28px;right:22px;background:#25d366;border-radius:50%;width:56px;height:56px;display:flex;align-items:center;justify-content:center;font-size:26px;box-shadow:0 4px 20px rgba(37,211,102,0.5);text-decoration:none;z-index:999;}
        @keyframes fadeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        .fade-in{animation:fadeIn 0.4s ease forwards;}
        .role-img{width:100%;height:100%;object-fit:cover;object-position:center 30%;display:block;transition:transform 0.4s ease;}
        .role-img-wrap:hover .role-img{transform:scale(1.03);}
      `}</style>

      <nav style={{ position:"fixed",top:0,left:0,right:0,zIndex:100,background:scrolled?"rgba(255,255,255,0.97)":"rgba(255,255,255,0.92)",backdropFilter:"blur(16px)",borderBottom:"1px solid #f0f0f0",transition:"all 0.3s" }}>
        <div style={{ height:52,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 1.25rem" }}>
          <div style={{ fontFamily:"Syne,sans-serif",fontSize:18,fontWeight:800,letterSpacing:"-0.5px",cursor:"pointer",flexShrink:0 }} onClick={()=>nav("/")}>Car<span style={{color:"#e6821e"}}>Care</span> Connect</div>
          <div style={{ display:"flex",gap:6,flexShrink:0 }}>
            <button onClick={()=>nav("/auth")} style={{ background:"none",border:"1.5px solid #e0e0e0",borderRadius:100,color:"#0f172a",fontSize:12,fontWeight:600,padding:"5px 12px",cursor:"pointer",fontFamily:"DM Sans,sans-serif",whiteSpace:"nowrap" }}>Sign in</button>
            <button onClick={()=>nav("/auth")} style={{ background:"#e6821e",border:"none",borderRadius:100,color:"#fff",fontSize:12,fontWeight:700,padding:"6px 12px",cursor:"pointer",fontFamily:"DM Sans,sans-serif",whiteSpace:"nowrap" }}>Get started</button>
          </div>
        </div>
        <div style={{ display:"flex",overflowX:"auto",WebkitOverflowScrolling:"touch",scrollbarWidth:"none",msOverflowStyle:"none",borderTop:"1px solid #f5f5f5",padding:"0 0.5rem" }}>
          {[["Services","services"],["Marketplace","marketplace"],["Providers","providers"],["GO Service","go-service"],["FAQ","faq"]].map(([label,id])=>(
            <button key={id} onClick={()=>document.getElementById(id)?.scrollIntoView({behavior:"smooth",block:"start"})}
              style={{ background:"none",border:"none",borderBottom:"2px solid transparent",color:"#475569",fontSize:12,fontWeight:600,padding:"7px 14px",cursor:"pointer",fontFamily:"DM Sans,sans-serif",whiteSpace:"nowrap",flexShrink:0,transition:"all 0.15s" }}
              onMouseEnter={e=>{e.currentTarget.style.color="#e6821e";e.currentTarget.style.borderBottomColor="#e6821e"}}
              onMouseLeave={e=>{e.currentTarget.style.color="#475569";e.currentTarget.style.borderBottomColor="transparent"}}>
              {label}
            </button>
          ))}
        </div>
      </nav>

      <section style={{ paddingTop:100,minHeight:"95vh",display:"flex",alignItems:"center",background:"linear-gradient(160deg,#fff8f0 0%,#fff 55%,#f0f9ff 100%)",position:"relative",overflow:"hidden" }}>
        <div style={{ position:"absolute",top:-100,right:-200,width:700,height:700,borderRadius:"50%",background:"radial-gradient(circle,rgba(230,130,30,0.07) 0%,transparent 70%)",pointerEvents:"none" }}/>
        <div className="lp-hero-grid" style={{ maxWidth:1200,margin:"0 auto",padding:isMobile?"2rem 1.25rem":"4rem 2rem",width:"100%",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"4rem",alignItems:"center" }}>
          <div>
            <div style={{ display:"inline-flex",alignItems:"center",gap:6,background:"#fff",border:"1px solid #e6821e30",borderRadius:100,padding:"5px 14px",marginBottom:"1.5rem",fontSize:11,color:"#e6821e",fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",boxShadow:"0 2px 12px rgba(230,130,30,0.1)" }}>
              <span style={{ width:6,height:6,borderRadius:"50%",background:"#4ade80",display:"inline-block" }}/>
              Kenya Automotive Marketplace
            </div>
            <h1 style={{ fontFamily:"Syne,sans-serif",fontSize:"clamp(38px,5vw,64px)",fontWeight:800,lineHeight:1.04,letterSpacing:"-2.5px",marginBottom:"1.25rem" }}>
              One platform.<br/><em style={{ color:"#e6821e",fontStyle:"normal" }}>Every road.</em><br/>All of Kenya.
            </h1>
            <p style={{ fontSize:17,color:"#475569",lineHeight:1.75,marginBottom:"2rem",maxWidth:460 }}>Whether you own a car, run a garage, wrench for a living, drive for income or sell parts - Car Care Connect is your business platform.</p>
            <div style={{ maxWidth:460,marginBottom:"1.5rem" }}><GlobalSearch variant="web" /></div>
            <div style={{ display:"flex",gap:12,flexWrap:"wrap",marginBottom:"2rem" }}>
              <button style={BP} onClick={()=>nav("/auth")}>Get started free</button>
              <button style={BO} onClick={()=>nav("/auth")}>Browse services</button>
            </div>
            <div style={{ display:"flex",gap:16,flexWrap:"wrap" }}>
              {["Vehicle owners","Garages and shops","Mechanics","Drivers","Parts dealers"].map(l=>(
                <div key={l} style={{ display:"flex",alignItems:"center",gap:5,fontSize:12,color:"#888" }}>
                  <span style={{ display:"flex" }}><CheckIcon size={13} color="#16a34a"/></span>{l}
                </div>
              ))}
            </div>
          </div>
          <div className="lp-hide-mobile" style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gridTemplateRows:"1fr 1fr",gap:12,height:480 }}>
            <div className="role-img-wrap" style={{ borderRadius:20,overflow:"hidden",gridRow:"1 / 3",position:"relative",boxShadow:"0 12px 40px rgba(0,0,0,0.1)" }}>
              <img className="role-img" src="https://images.unsplash.com/photo-1702146713858-8e7d1cc29fe8?w=600&q=80" alt="Mechanic"/>
              <div style={{ position:"absolute",bottom:0,left:0,right:0,background:"linear-gradient(to top,rgba(0,0,0,0.7) 0%,transparent 60%)",padding:"1rem" }}>
                <div style={{ fontSize:10,fontWeight:700,color:"rgba(255,255,255,0.7)",textTransform:"uppercase",letterSpacing:"0.08em" }}>Mechanics</div>
                <div style={{ fontFamily:"Syne,sans-serif",fontSize:14,fontWeight:700,color:"#fff" }}>Get jobs. Get paid.</div>
              </div>
            </div>
            <div className="role-img-wrap" style={{ borderRadius:20,overflow:"hidden",position:"relative",boxShadow:"0 8px 24px rgba(0,0,0,0.08)" }}>
              <img className="role-img" src="https://images.unsplash.com/photo-1611448746128-7c39e03b71e4?w=400&q=80" alt="Vehicle owner"/>
              <div style={{ position:"absolute",bottom:0,left:0,right:0,background:"linear-gradient(to top,rgba(230,130,30,0.85) 0%,transparent 60%)",padding:"0.75rem" }}>
                <div style={{ fontFamily:"Syne,sans-serif",fontSize:12,fontWeight:700,color:"#fff" }}>Vehicle owners</div>
              </div>
            </div>
            <div className="role-img-wrap" style={{ borderRadius:20,overflow:"hidden",position:"relative",boxShadow:"0 8px 24px rgba(0,0,0,0.08)" }}>
              <img className="role-img" src="https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=400&q=80" alt="Driver"/>
              <div style={{ position:"absolute",bottom:0,left:0,right:0,background:"linear-gradient(to top,rgba(139,92,246,0.85) 0%,transparent 60%)",padding:"0.75rem" }}>
                <div style={{ fontFamily:"Syne,sans-serif",fontSize:12,fontWeight:700,color:"#fff" }}>Drivers</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="lp-stats-grid" style={{ background:"#e6821e",display:"grid",gridTemplateColumns:"repeat(5,1fr)" }}>
        {[{v:"5 roles",l:"All served"},{v:"24/7",l:"Emergency"},{v:"100%",l:"Verified"},{v:"KES 500",l:"GO callout"},{v:"15+ towns",l:"Across Kenya"}].map((s,i)=>(
          <div key={s.l} style={{ padding:"1.25rem 1rem",textAlign:"center",borderRight:i<4?"1px solid rgba(255,255,255,0.2)":"none" }}>
            <div style={{ fontFamily:"Syne,sans-serif",fontSize:22,fontWeight:800,color:"#fff" }}>{s.v}</div>
            <div style={{ fontSize:10,color:"rgba(255,255,255,0.75)",marginTop:3,textTransform:"uppercase",letterSpacing:"0.06em" }}>{s.l}</div>
          </div>
        ))}
      </div>

      <section style={{ padding:isMobile?"2.5rem 1.25rem":"5rem 2rem",background:"#f8fafc" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:"3rem" }}>
            <span style={EB}>Built for everyone</span>
            <h2 style={H2}>One platform. Every role.</h2>
            <p style={{ fontSize:15,color:"#64748b",marginTop:8 }}>Whether you own a car or own a garage - CCC is your home.</p>
          </div>
          <div style={{ display:"flex",gap:8,justifyContent:"center",flexWrap:"wrap",marginBottom:"2.5rem" }}>
            {ROLES.map((r,i)=>(
              <button key={r.key} className={"role-tab"+(activeRole===i?" on":"")} onClick={()=>{ setActiveRole(i); setRoleCycle(false) }}>{r.icon} {r.title}</button>
            ))}
          </div>
          <div key={activeRole} className="fade-in lp-role-grid" style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:"3rem",alignItems:"center",background:"#fff",borderRadius:24,overflow:"hidden",border:"1.5px solid "+role.border,boxShadow:"0 8px 40px rgba(0,0,0,0.06)" }}>
            <div className="role-img-wrap lp-role-img" style={{ height:400,overflow:"hidden" }}>
              <img className="role-img" src={role.img} alt={role.title} style={{ width:"100%",height:"100%",objectFit:"cover",objectPosition:"center 30%" }}/>
            </div>
            <div className="lp-role-pad" style={{ padding:"2.5rem 2.5rem 2.5rem 0" }}>
              <div style={{ display:"inline-flex",alignItems:"center",gap:8,background:role.bg,border:"1px solid "+role.border,borderRadius:100,padding:"5px 14px",marginBottom:"1.25rem" }}>
                <span style={{ fontSize:16, display:"flex" }}>{role.icon==="vehicle"?<VehicleIcon size={16} color="currentColor"/>:
                 role.icon==="services"?<ServicesIcon size={16} color="currentColor"/>:
                 role.icon==="settings"?<SettingsIcon size={16} color="currentColor"/>:
                 role.icon==="driver"?<TruckDriverIcon size={16} color="currentColor"/>:
                 role.icon==="marketplace"?<MarketplaceIcon size={16} color="currentColor"/>:
                 role.icon==="emergency"?<GOServiceIcon size={16} color="#e24b4a"/>:
                 role.icon==="discover"?<DiscoverIcon size={16} color="currentColor"/>:
                 role.icon==="search"?<SearchIcon size={16} color="currentColor"/>:
                 role.icon==="towing"?<TowingIcon size={16} color="currentColor"/>:
                 role.icon==="power"?<PowerIcon size={16} color="currentColor"/>:
                 role.icon==="mechanic"?<MechanicIcon size={16} color="currentColor"/>:
                 role.icon==="check"?<CheckIcon size={16} color="currentColor"/>:
                 role.icon==="loyalty"?<LoyaltyIcon size={16} color="currentColor"/>:
                 <ServicesIcon size={16} color="currentColor"/>}</span>
                <span style={{ fontSize:11,fontWeight:700,color:role.color,textTransform:"uppercase",letterSpacing:"0.08em" }}>{role.title}</span>
              </div>
              <h3 style={{ fontFamily:"Syne,sans-serif",fontSize:"clamp(24px,3vw,36px)",fontWeight:800,letterSpacing:"-0.5px",marginBottom:"0.75rem",lineHeight:1.1 }}>{role.tagline}</h3>
              <p style={{ fontSize:15,color:"#475569",lineHeight:1.75,marginBottom:"1.75rem" }}>{role.desc}</p>
              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:"1.75rem" }}>
                {displayRole.perks.map(p=>(
                  <div key={p} style={{ display:"flex",alignItems:"center",gap:8,fontSize:13,color:"#0f172a",fontWeight:500 }}>
                    <span style={{ width:8,height:8,borderRadius:"50%",background:role.color,flexShrink:0 }}/>
                    {p}
                  </div>
                ))}
              </div>
              <button onClick={()=>nav(role.path)} style={{ ...BP,background:role.color,fontSize:14 }}>{role.cta} and get started</button>
            </div>
          </div>
          <div style={{ display:"flex",justifyContent:"center",gap:8,marginTop:"1.5rem" }}>
            {ROLES.map((r,i)=>(
              <div key={i} onClick={()=>setActiveRole(i)} style={{ width:activeRole===i?24:8,height:8,borderRadius:100,background:activeRole===i?ROLES[i].color:"#e0e0e0",transition:"all 0.3s",cursor:"pointer" }}/>
            ))}
          </div>
        </div>
      </section>

      <section id="services" style={{ padding:isMobile?"2.5rem 1.25rem":"5rem 2rem",background:"#fff" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:"3rem" }}>
            <span style={EB}>Services</span>
            <h2 style={H2}>Everything your car needs</h2>
            <p style={{ fontSize:15,color:"#64748b",marginTop:8 }}>Book any service from verified providers across Kenya</p>
          </div>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12 }}>
            {SERVICES.map(s=>(
              <div key={s.name} className="svc-card" onClick={()=>nav("/auth")}>
                <div style={{ marginBottom:10 }}>{s.icon==="vehicle"?<VehicleIcon size={28} color="currentColor"/>:
                 s.icon==="services"?<ServicesIcon size={28} color="currentColor"/>:
                 s.icon==="settings"?<SettingsIcon size={28} color="currentColor"/>:
                 s.icon==="driver"?<TruckDriverIcon size={28} color="currentColor"/>:
                 s.icon==="marketplace"?<MarketplaceIcon size={28} color="currentColor"/>:
                 s.icon==="emergency"?<GOServiceIcon size={28} color="#e24b4a"/>:
                 s.icon==="discover"?<DiscoverIcon size={28} color="currentColor"/>:
                 s.icon==="search"?<SearchIcon size={28} color="currentColor"/>:
                 s.icon==="towing"?<TowingIcon size={28} color="currentColor"/>:
                 s.icon==="power"?<PowerIcon size={28} color="currentColor"/>:
                 s.icon==="mechanic"?<MechanicIcon size={28} color="currentColor"/>:
                 s.icon==="check"?<CheckIcon size={28} color="currentColor"/>:
                 s.icon==="loyalty"?<LoyaltyIcon size={28} color="currentColor"/>:
                 <ServicesIcon size={28} color="currentColor"/>}</div>
                <div style={{ fontWeight:700,fontSize:13,color:"#0f172a",marginBottom:4 }}>{s.name}</div>
                <div style={{ fontSize:11,color:"#94a3b8",lineHeight:1.5 }}>{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="providers" style={{ padding:isMobile?"2.5rem 1.25rem":"5rem 2rem",background:"#f8fafc" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:"3rem" }}>
            <span style={EB}>For businesses</span>
            <h2 style={H2}>List your business. Earn more.</h2>
            <p style={{ fontSize:15,color:"#64748b",marginTop:8 }}>No monthly fees. You pay only when you earn.</p>
          </div>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:"2.5rem" }}>
            {providers.map(p=>(
              <div key={p.type} className="prov-card">
                <div style={{ marginBottom:12 }}>{p.icon==="vehicle"?<VehicleIcon size={32} color="currentColor"/>:
                 p.icon==="services"?<ServicesIcon size={32} color="currentColor"/>:
                 p.icon==="settings"?<SettingsIcon size={32} color="currentColor"/>:
                 p.icon==="driver"?<TruckDriverIcon size={32} color="currentColor"/>:
                 p.icon==="marketplace"?<MarketplaceIcon size={32} color="currentColor"/>:
                 p.icon==="emergency"?<GOServiceIcon size={32} color="#e24b4a"/>:
                 p.icon==="discover"?<DiscoverIcon size={32} color="currentColor"/>:
                 p.icon==="search"?<SearchIcon size={32} color="currentColor"/>:
                 p.icon==="towing"?<TowingIcon size={32} color="currentColor"/>:
                 p.icon==="power"?<PowerIcon size={32} color="currentColor"/>:
                 p.icon==="mechanic"?<MechanicIcon size={32} color="currentColor"/>:
                 p.icon==="check"?<CheckIcon size={32} color="currentColor"/>:
                 p.icon==="loyalty"?<LoyaltyIcon size={32} color="currentColor"/>:
                 <ServicesIcon size={32} color="currentColor"/>}</div>
                <div style={{ fontWeight:700,fontSize:14,color:"#0f172a",marginBottom:4 }}>{p.type}</div>
                <div style={{ fontFamily:"Syne,sans-serif",fontSize:28,fontWeight:800,color:p.color,marginBottom:4 }}>{p.keep}</div>
                <div style={{ fontSize:11,color:"#94a3b8",marginBottom:4 }}>you keep</div>
                <div style={{ fontSize:11,color:"#64748b" }}>{p.desc}</div>
              </div>
            ))}
          </div>
          <div style={{ textAlign:"center" }}>
            <button style={BP} onClick={()=>nav("/auth")}>Register your business free</button>
          </div>
        </div>
      </section>

      <section id="go-service" style={{ position:"relative",overflow:"hidden" }}>
        <img src="https://images.unsplash.com/photo-1639927676452-984f8210befc?w=1400&q=85" alt="GO Service" style={{ width:"100%",height:460,objectFit:"cover",objectPosition:"center 40%",display:"block" }}/>
        <div style={{ position:"absolute",inset:0,background:"linear-gradient(to right,rgba(0,0,0,0.88) 0%,rgba(0,0,0,0.4) 55%,rgba(0,0,0,0) 100%)" }}/>
        <div style={{ position:"absolute",inset:0,display:"flex",alignItems:"center",padding:"2rem 2rem" }}>
          <div style={{ maxWidth:520 }}>
            <span style={{ display:"inline-block",background:"#e24b4a",borderRadius:8,padding:"4px 12px",fontSize:10,fontWeight:700,color:"#fff",marginBottom:16,letterSpacing:"0.08em" }}>GO SERVICE 24/7 EMERGENCY</span>
            <h2 style={{ fontFamily:"Syne,sans-serif",fontSize:"clamp(28px,4vw,48px)",fontWeight:800,color:"#fff",marginBottom:16,lineHeight:1.08 }}>Broke down anywhere in Kenya? We come to you.</h2>
            <p style={{ fontSize:15,color:"rgba(255,255,255,0.8)",lineHeight:1.75,marginBottom:"1.5rem" }}>A certified mechanic is dispatched within 15 minutes of your request. Highway, town centre, or home — we come to you across Kenya. Just KES 500 callout fee.</p>
            <div style={{ display:"flex",gap:8,flexWrap:"wrap",marginBottom:"1.75rem" }}>
              {["Flat tyre","Dead battery","Out of fuel","Overheating","Towing"].map(t=>(
                <span key={t} style={{ background:"rgba(255,255,255,0.1)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:100,padding:"6px 14px",fontSize:12,color:"rgba(255,255,255,0.9)" }}>{t}</span>
              ))}
            </div>
            <button style={{ background:"#e24b4a",border:"none",borderRadius:12,color:"#fff",fontFamily:"Syne,sans-serif",fontSize:15,fontWeight:700,padding:"14px 28px",cursor:"pointer" }} onClick={()=>nav("/auth")}>Request GO Service</button>
          </div>
        </div>
      </section>

      <section id="marketplace" style={{ padding:isMobile?"2.5rem 1.25rem":"5rem 2rem",background:"#fff" }}>
        <div style={{ maxWidth:1000,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:"3rem" }}>
            <span style={EB}>Marketplace</span>
            <h2 style={H2}>Find the right provider</h2>
            <p style={{ fontSize:15,color:"#64748b",marginTop:8 }}>Search verified mechanics, garages, parts dealers and more across Kenya</p>
          </div>
          <div style={{ maxWidth:680,margin:"0 auto 2rem" }}>
            <div style={{ background:"#f8fafc",border:"2px solid #f0f0f0",borderRadius:16,padding:"10px 10px 10px 16px",display:"flex",alignItems:"center",gap:8,boxShadow:"0 4px 20px rgba(0,0,0,0.04)",marginBottom:10 }}>
              <span style={{ display:"flex", flexShrink:0 }}><SearchIcon size={16} color="#cbd5e1"/></span>
              <input type="text" placeholder="Search mechanics, parts, services..." style={{ flex:1,border:"none",outline:"none",background:"transparent",fontSize:14,color:"#0f172a",fontFamily:"DM Sans,sans-serif",minWidth:0 }} onKeyDown={e=>{ if(e.key==="Enter") nav("/auth") }}/>
              <button style={{ ...BP,padding:"10px 16px",fontSize:13,borderRadius:10,flexShrink:0 }} onClick={()=>nav("/auth")}>Search</button>
            </div>
            <div style={{ display:"flex",alignItems:"center",gap:6,fontSize:13,color:"#64748b",cursor:"pointer",justifyContent:"center" }} onClick={()=>nav("/auth")}>
              <span>Pin</span> Use my current location
            </div>
          </div>
          <div style={{ display:"flex",gap:8,flexWrap:"wrap",justifyContent:"center",marginBottom:"2rem" }}>
            {["Mechanics","GO Emergency","Parts","Concierge","Car Wash","Tyres","Auto Electrical","Panel Beaters"].map(c=>(
              <div key={c} onClick={()=>nav("/auth")} style={{ background:"#f8fafc",border:"1.5px solid #f0f0f0",borderRadius:100,padding:isMobile?"6px 12px":"8px 18px",cursor:"pointer",fontFamily:"DM Sans,sans-serif",fontSize:isMobile?11:13,fontWeight:600,color:"#475569",transition:"all 0.2s" }}
                onMouseEnter={e=>{e.currentTarget.style.borderColor="#e6821e";e.currentTarget.style.color="#e6821e";e.currentTarget.style.background="#fff8f0"}}
                onMouseLeave={e=>{e.currentTarget.style.borderColor="#f0f0f0";e.currentTarget.style.color="#475569";e.currentTarget.style.background="#f8fafc"}}>
                {c}
              </div>
            ))}
          </div>
          <div style={{ background:"linear-gradient(135deg,#fff8f0 0%,#fff 100%)",border:"2px solid #e6821e20",borderRadius:24,padding:isMobile?"2rem 1.25rem":"4rem 2rem",textAlign:"center",position:"relative",overflow:"hidden" }}>
            <div style={{ position:"absolute",top:-40,right:-40,width:200,height:200,borderRadius:"50%",background:"rgba(230,130,30,0.06)",pointerEvents:"none" }}/>
            <div style={{ position:"absolute",bottom:-60,left:-40,width:240,height:240,borderRadius:"50%",background:"rgba(230,130,30,0.04)",pointerEvents:"none" }}/>
            <div style={{ position:"relative",zIndex:1 }}>
              <div style={{ display:"flex",gap:12,justifyContent:"center",marginBottom:"1.5rem" }}>
                {["services","marketplace","discover","power"].map((ic,i)=>(
                  <div key={i} style={{ width:52,height:52,borderRadius:14,background:"#fff",border:"1.5px solid #f0f0f0",display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 4px 12px rgba(0,0,0,0.06)" }}>{ic==="vehicle"?<VehicleIcon size={24} color="currentColor"/>:
                 ic==="services"?<ServicesIcon size={24} color="currentColor"/>:
                 ic==="settings"?<SettingsIcon size={24} color="currentColor"/>:
                 ic==="driver"?<TruckDriverIcon size={24} color="currentColor"/>:
                 ic==="marketplace"?<MarketplaceIcon size={24} color="currentColor"/>:
                 ic==="emergency"?<GOServiceIcon size={24} color="#e24b4a"/>:
                 ic==="discover"?<DiscoverIcon size={24} color="currentColor"/>:
                 ic==="search"?<SearchIcon size={24} color="currentColor"/>:
                 ic==="towing"?<TowingIcon size={24} color="currentColor"/>:
                 ic==="power"?<PowerIcon size={24} color="currentColor"/>:
                 ic==="mechanic"?<MechanicIcon size={24} color="currentColor"/>:
                 ic==="check"?<CheckIcon size={24} color="currentColor"/>:
                 ic==="loyalty"?<LoyaltyIcon size={24} color="currentColor"/>:
                 ic==="profile"?<ProfileIcon size={24} color="currentColor"/>:
                 ic==="wallet"?<WalletIcon size={24} color="currentColor"/>:
                 <ServicesIcon size={24} color="currentColor"/>}</div>
                ))}
              </div>
              <h3 style={{ fontFamily:"Syne,sans-serif",fontSize:"clamp(22px,3vw,34px)",fontWeight:800,color:"#0f172a",marginBottom:"0.75rem",letterSpacing:"-0.5px" }}>
                Verified providers across Kenya,<br/>ready to serve you.
              </h3>
              <p style={{ fontSize:15,color:"#64748b",lineHeight:1.75,maxWidth:500,margin:"0 auto 2rem" }}>
                From Nairobi to Mombasa, Kisumu to Eldoret — sign up to discover mechanics,
                garages, parts dealers, car washes and more near you. Real providers. Real reviews.
              </p>
              <div style={{ display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap",marginBottom:"2rem",flexDirection:isMobile?"column":"row",alignItems:"center" }}>
                <button style={{ ...BP,width:isMobile?"100%":"auto" }} onClick={()=>nav("/auth")}>Discover providers near me</button>
                <button style={{ ...BO,width:isMobile?"100%":"auto" }} onClick={()=>nav("/auth")}>List your business free</button>
              </div>
              <div style={{ display:"flex",gap:isMobile?12:24,justifyContent:"center",flexWrap:"wrap" }}>
                {[["Verified businesses only"],["Real ratings and reviews"],["Live GPS tracking"],["M-Pesa payments"]].map(([l])=>(
                  <div key={l} style={{ display:"flex",alignItems:"center",gap:5,fontSize:isMobile?11:13,color:"#888" }}>
                    <span style={{ color:"#16a34a",fontWeight:700 }}>ok</span>{l}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section style={{ padding:isMobile?"2.5rem 1.25rem":"5rem 2rem",background:"#f8fafc" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:"3rem" }}>
            <span style={EB}>Stories from the road</span>
            <h2 style={H2}>Built for every Kenyan.</h2>
            <p style={{ fontSize:14,color:"#64748b",marginTop:8 }}>From vehicle owners to mechanics, garages to parts dealers — this is what Car Care Connect looks like in action.</p>
          </div>
          <div className="lp-test-grid" style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16 }}>
            {TESTIMONIALS.map(t=>(
              <div key={t.name} className="lp-card">
                <div style={{ display:"flex",gap:2,marginBottom:12 }}>{[1,2,3,4,5].map(i=><span key={i} style={{ color:"#f59e0b",fontSize:14 }}>★</span>)}</div>
                <p style={{ fontSize:13,color:"#475569",lineHeight:1.75,marginBottom:"1.25rem",fontStyle:"italic" }}>{t.text}</p>
                <div style={{ display:"flex",alignItems:"center",gap:10 }}>
                  <div style={{ width:40,height:40,borderRadius:"50%",background:t.color,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"Syne,sans-serif",fontSize:13,fontWeight:800,color:"#fff",flexShrink:0 }}>{t.initials}</div>
                  <div>
                    <div style={{ fontWeight:700,fontSize:13,color:"#0f172a" }}>{t.name}</div>
                    <div style={{ fontSize:11,color:"#94a3b8" }}>{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding:isMobile?"2.5rem 1.25rem":"5rem 2rem",background:"#fff" }}>
        <div style={{ maxWidth:900,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:"3.5rem" }}>
            <span style={EB}>How it works</span>
            <h2 style={H2}>Up and running in minutes</h2>
          </div>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:0,position:"relative" }}>
            <div style={{ position:"absolute",top:36,left:"16.66%",right:"16.66%",height:2,background:"#e6821e",zIndex:0,opacity:0.2 }}/>
            {[{n:"01",icon:"profile",title:"Create your account",desc:"Sign up free in under 2 minutes. Choose your role - customer, provider, driver or dealer."},{n:"02",icon:"settings",title:"Set up your profile",desc:"Add your services, inventory or vehicle details. Our team reviews and verifies your profile before you go live."},{n:"03",icon:"wallet",title:"Start trading",desc:"Book services, receive jobs, sell parts or deliver - and get paid via M-Pesa instantly."}].map((s,i)=>(
              <div key={s.n} style={{ textAlign:"center",padding:"0 1.5rem",position:"relative",zIndex:1 }}>
                <div style={{ width:72,height:72,borderRadius:"50%",background:i===0?"#e6821e":"#fff",border:"2px solid "+(i===0?"#e6821e":"#e0e0e0"),display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 1.5rem",boxShadow:i===0?"0 4px 20px rgba(230,130,30,0.3)":"none",color:i===0?"#fff":"#0f172a" }}>{s.icon==="vehicle"?<VehicleIcon size={28} color="currentColor"/>:
                 s.icon==="services"?<ServicesIcon size={28} color="currentColor"/>:
                 s.icon==="settings"?<SettingsIcon size={28} color="currentColor"/>:
                 s.icon==="driver"?<TruckDriverIcon size={28} color="currentColor"/>:
                 s.icon==="marketplace"?<MarketplaceIcon size={28} color="currentColor"/>:
                 s.icon==="emergency"?<GOServiceIcon size={28} color="#e24b4a"/>:
                 s.icon==="discover"?<DiscoverIcon size={28} color="currentColor"/>:
                 s.icon==="search"?<SearchIcon size={28} color="currentColor"/>:
                 s.icon==="towing"?<TowingIcon size={28} color="currentColor"/>:
                 s.icon==="power"?<PowerIcon size={28} color="currentColor"/>:
                 s.icon==="mechanic"?<MechanicIcon size={28} color="currentColor"/>:
                 s.icon==="check"?<CheckIcon size={28} color="currentColor"/>:
                 s.icon==="loyalty"?<LoyaltyIcon size={28} color="currentColor"/>:
                 s.icon==="profile"?<ProfileIcon size={28} color="currentColor"/>:
                 s.icon==="wallet"?<WalletIcon size={28} color="currentColor"/>:
                 <ServicesIcon size={28} color="currentColor"/>}</div>
                <div style={{ fontFamily:"Syne,sans-serif",fontSize:11,fontWeight:800,color:"#e6821e",letterSpacing:"0.1em",marginBottom:8 }}>{s.n}</div>
                <div style={{ fontWeight:700,fontSize:16,color:"#0f172a",marginBottom:8 }}>{s.title}</div>
                <div style={{ fontSize:13,color:"#64748b",lineHeight:1.7 }}>{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding:isMobile?"2rem 1.25rem":"4rem 2rem",background:"#fff8f0",textAlign:"center" }}>
        <div style={{ maxWidth:800,margin:"0 auto" }}>
          <span style={EB}>Coverage</span>
          <h2 style={{ ...H2,marginBottom:"0.5rem" }}>Launching in Nairobi first.</h2>
          <p style={{ fontSize:13,color:"#94a3b8",marginBottom:"1.5rem" }}>Starting in Nairobi and expanding county by county across Kenya. Coming soon to your town.</p>
          <div style={{ display:"flex",gap:0,flexWrap:"wrap",justifyContent:"center" }}>
            {[{name:"Nairobi",live:true},{name:"Mombasa",live:false},{name:"Kisumu",live:false},{name:"Nakuru",live:false},{name:"Eldoret",live:false},{name:"Thika",live:false},{name:"Nyeri",live:false},{name:"Machakos",live:false},{name:"Meru",live:false},{name:"Kitale",live:false},{name:"Malindi",live:false},{name:"Garissa",live:false},{name:"Kisii",live:false},{name:"Kakamega",live:false},{name:"Rongai",live:false}].map(t=>(
              <span key={t.name} className="town" style={{ background:t.live?"#e6821e":undefined, color:t.live?"#fff":undefined, border:t.live?"1px solid #e6821e":undefined, fontWeight:t.live?700:500 }}>{t.name}{t.live?" ✓":""}</span>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" style={{ padding:isMobile?"2.5rem 1.25rem":"5rem 2rem",background:"#f8fafc" }}>
        <div style={{ maxWidth:720,margin:"0 auto" }}>
          <div style={{ textAlign:"center",marginBottom:"2.5rem" }}>
            <span style={EB}>FAQ</span>
            <h2 style={H2}>Frequently asked questions</h2>
          </div>
          {FAQS.map((f,i)=>(
            <div key={i} className="faq-item" onClick={()=>setOpenFaq(openFaq===i?null:i)}>
              <div style={{ padding:"1rem 1.25rem",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12 }}>
                <span style={{ fontSize:14,fontWeight:600,color:"#0f172a" }}>{f.q}</span>
                <span style={{ color:"#e6821e",fontSize:20,flexShrink:0,transform:openFaq===i?"rotate(45deg)":"rotate(0)",transition:"transform 0.2s" }}>+</span>
              </div>
              {openFaq===i&&<div style={{ padding:"0 1.25rem 1rem",fontSize:13,color:"#64748b",lineHeight:1.75 }}>{f.a}</div>}
            </div>
          ))}
        </div>
      </section>

      <section style={{ padding:isMobile?"2.5rem 1.25rem":"5rem 2rem",background:"#0f172a" }}>
        <div style={{ maxWidth:600,margin:"0 auto",textAlign:"center" }}>
          <h2 style={{ fontFamily:"Syne,sans-serif",fontSize:"clamp(28px,5vw,44px)",fontWeight:800,color:"#fff",marginBottom:"1rem",lineHeight:1.1 }}>
            Get the CCC app.<br/><span style={{ color:"#e6821e" }}>Kenya marketplace in your pocket.</span>
          </h2>
          <p style={{ fontSize:14,color:"#64748b",marginBottom:"2rem",lineHeight:1.75 }}>Free to download. Available 24/7. For every role. No subscription required.</p>
          <div style={{ display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap" }}>
            <a href="https://play.google.com/store/apps/details?id=care.carcareconnect.app" target="_blank" rel="noopener noreferrer"
              style={{ background:"#1a1a1a",border:"1px solid #2a2a2a",borderRadius:14,padding:"12px 20px",display:"flex",alignItems:"center",gap:10,textDecoration:"none" }}>
              <svg width="22" height="22" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><path d="M48 59.49v393a4.33 4.33 0 007.37 3.07L274 256 55.37 56.42A4.33 4.33 0 0048 59.49z" fill="#32bbff"/><path d="M340.43 192.31L288.33 240l-13.87 13.5L274 256l.46.5 13.87 13.5 52.1 47.69 57.75-33.35c16.55-9.56 16.55-25.06 0-34.62z" fill="#ffbc00"/><path d="M288.33 240L55.37 56.42A4.27 4.27 0 0049 57l239 219z" fill="#00e676"/><path d="M49 455a4.27 4.27 0 006.37.58L288.33 272l-39-36z" fill="#ff3d00"/></svg>
              <div style={{ textAlign:"left" }}>
                <div style={{ fontSize:9,color:"#888" }}>Get it on</div>
                <div style={{ fontSize:13,color:"#fff",fontWeight:700 }}>Google Play</div>
              </div>
            </a>
            <a href="https://wa.me/254113858966" target="_blank" rel="noopener noreferrer"
              style={{ background:"#25d366",borderRadius:14,padding:"12px 20px",display:"flex",alignItems:"center",gap:10,textDecoration:"none" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.554 4.118 1.528 5.856L0 24l6.335-1.506A11.955 11.955 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.006-1.371l-.359-.214-3.72.885.916-3.618-.235-.372A9.818 9.818 0 012.182 12C2.182 6.57 6.57 2.182 12 2.182S21.818 6.57 21.818 12 17.43 21.818 12 21.818z"/></svg>
              <div style={{ textAlign:"left" }}>
                <div style={{ fontSize:9,color:"rgba(255,255,255,0.75)" }}>Chat us on</div>
                <div style={{ fontSize:13,color:"#fff",fontWeight:700 }}>WhatsApp</div>
              </div>
            </a>
          </div>
        </div>
      </section>

      <section style={{ padding:isMobile?"2.5rem 1.25rem":"5rem 2rem",background:"#e6821e",textAlign:"center",position:"relative",overflow:"hidden" }}>
        <div style={{ position:"absolute",top:-60,right:-100,width:400,height:400,borderRadius:"50%",background:"rgba(255,255,255,0.05)",pointerEvents:"none" }}/>
        <div style={{ position:"relative",zIndex:1,maxWidth:600,margin:"0 auto" }}>
          <h2 style={{ fontFamily:"Syne,sans-serif",fontSize:"clamp(28px,5vw,48px)",fontWeight:800,color:"#fff",marginBottom:"1rem",lineHeight:1.08 }}>Join Kenya automotive revolution.</h2>
          <p style={{ fontSize:15,color:"rgba(255,255,255,0.85)",marginBottom:"2rem",lineHeight:1.75 }}>Whether you own a car, run a garage, wrench for a living, drive for income or sell parts - there is a place for you here.</p>
          <div style={{ display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap" }}>
            <button onClick={()=>nav("/auth")} style={{ background:"#fff",border:"none",borderRadius:12,color:"#e6821e",fontFamily:"Syne,sans-serif",fontSize:15,fontWeight:700,padding:"14px 28px",cursor:"pointer" }}>Get started free</button>
            <button onClick={()=>window.open("https://wa.me/254113858966","_blank")} style={{ background:"rgba(255,255,255,0.12)",border:"1.5px solid rgba(255,255,255,0.3)",borderRadius:12,color:"#fff",fontSize:14,fontWeight:600,padding:"13px 24px",cursor:"pointer" }}>WhatsApp us</button>
          </div>
        </div>
      </section>

      <footer style={{ background:"#0a0a0a",padding:"4rem 2rem 2rem" }}>
        <div style={{ maxWidth:1200,margin:"0 auto" }}>
          <div className="lp-footer-grid" style={{ display:"grid",gridTemplateColumns:"2fr 1fr 1fr 1fr 1fr",gap:"3rem",marginBottom:"3rem",paddingBottom:"3rem",borderBottom:"1px solid #1a1a1a" }}>
            <div>
              <div style={{ fontFamily:"Syne,sans-serif",fontSize:20,fontWeight:800,color:"#fff",marginBottom:10 }}>Car<span style={{ color:"#e6821e" }}>Care</span> Connect</div>
              <p style={{ fontSize:12,color:"#475569",lineHeight:1.75,maxWidth:220,marginBottom:"1.5rem" }}>Kenya most trusted automotive marketplace. Built for Kenyan roads. Scaling across Africa.</p>
              <div style={{ display:"flex",gap:8 }}>
                {[{ic:"WA",link:"https://wa.me/254113858966"},{ic:"IG",link:"#"},{ic:"TW",link:"#"},{ic:"YT",link:"#"}].map(({ic,link},idx)=>(
                  <a key={idx} href={link} target="_blank" rel="noopener noreferrer" style={{ width:32,height:32,background:"#1a1a1a",borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontFamily:"Syne,sans-serif",fontWeight:700,color:"#e6821e",cursor:"pointer",textDecoration:"none" }}>{ic}</a>
                ))}
              </div>
            </div>
            {[
              {t:"Services",l:["Mechanic booking","GO Emergency","Parts marketplace","Concierge","Car Wash"]},
              {t:"For Business",l:["Register garage","List parts shop","Become a driver","Mechanic login","Provider dashboard"]},
              {t:"Company",l:["About CCC","Blog","Privacy Policy","Terms of Service","Press"]},
              {t:"Support",l:["0113858966","carcareconnect254@gmail.com","WhatsApp us","Help centre","Report an issue"]},
            ].map(col=>(
              <div key={col.t}>
                <div style={{ fontSize:11,fontWeight:700,color:"#fff",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:14 }}>{col.t}</div>
                {col.l.map(lk=><div key={lk} style={{ fontSize:12,color:"#475569",marginBottom:9,cursor:"pointer" }}>{lk}</div>)}
              </div>
            ))}
          </div>
          <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10 }}>
            <div style={{ fontSize:11,color:"#1e293b" }}>2026 Car Care Connect Kenya Payments via M-Pesa · CBK Regulated</div>
            <div style={{ fontSize:11,color:"#1e293b" }}>Built in Kenya Scaling across Africa</div>
          </div>
        </div>
      </footer>

      <a href="https://wa.me/254113858966" target="_blank" rel="noopener noreferrer" className="wa-float"><svg width="24" height="24" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.554 4.118 1.528 5.856L0 24l6.335-1.506A11.955 11.955 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.006-1.371l-.359-.214-3.72.885.916-3.618-.235-.372A9.818 9.818 0 012.182 12C2.182 6.57 6.57 2.182 12 2.182S21.818 6.57 21.818 12 17.43 21.818 12 21.818z"/></svg></a>
    </div>
  )
}

