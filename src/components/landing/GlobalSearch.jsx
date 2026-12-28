import { useState, useEffect, useRef } from "react"
import { supabase } from "../../lib/supabase"
import { SearchIcon } from "../../lib/cccIcons"

const TOWNS = ["All towns","Nairobi","Kiserian","Ngong","Rongai","Kitengela","Thika","Mombasa","Nakuru","Kisumu"]
const GROUPS = [
  { key:"provider", label:"Businesses", kinds:["provider"] },
  { key:"service", label:"Services", kinds:["service"] },
  { key:"part", label:"Parts", kinds:["part"] },
  { key:"car", label:"Cars", kinds:["listing","new_car"] },
]

const CONCEPTS = [
  { key:"concierge", words:["concierge","pickup","pick up","valet","collect"], title:"Concierge: we collect and return your car", sub:"A verified driver picks up your car, gets it serviced and brings it back.", cta:"Sign in to request" },
  { key:"driver", words:["driver","delivery","deliver","chauffeur","courier"], title:"Verified drivers for pickups and parts delivery", sub:"GPS-tracked jobs across Nairobi and beyond.", cta:"Sign in to book" },
  { key:"boda", words:["boda","rider","motorbike","motorcycle"], title:"Boda boda riders: coming soon", sub:"Fast small-parcel and parts runs. Tell us you want it.", cta:"Message us", href:"https://wa.me/254113858966?text=Hi%20CCC%2C%20I%20am%20interested%20in%20boda%20boda%20riders" },
  { key:"newcar", words:["new car","new cars","showroom","brand new"], title:"New cars from showrooms", sub:"Showroom listings are being added. Dealers can list now.", cta:"Sign in to enquire" },
  { key:"parts", words:["parts","spares","spare","tyre","tyres","battery","brake","filter"], title:"Parts marketplace", sub:"Genuine and aftermarket parts, delivered by CCC drivers.", cta:"Sign in to order" },
  { key:"emergency", words:["emergency","breakdown","tow","towing","roadside","stuck"], title:"GO Emergency: help comes to you", sub:"KES 500 callout. A mechanic is sent to your location.", cta:"Sign in to request" },
]

function conceptMatches(q) {
  const s = q.trim().toLowerCase()
  if (s.length < 3) return []
  return CONCEPTS.filter(c => c.words.some(w => w.startsWith(s) || s.includes(w)))
}

function ctaLabel(kind) {
  if (kind === "provider" || kind === "service") return "Sign in to book"
  if (kind === "part") return "Sign in to order"
  return "Sign in to view"
}

export default function GlobalSearch({ variant = "web" }) {
  const [q, setQ] = useState("")
  const [town, setTown] = useState("All towns")
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [err, setErr] = useState(false)
  const [open, setOpen] = useState(false)
  const reqId = useRef(0)
  const boxRef = useRef(null)
  const isApp = variant === "app"

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) {
      reqId.current++
      setRows([]); setSearched(false); setLoading(false); setErr(false)
      return
    }
    setLoading(true)
    const id = ++reqId.current
    const t = setTimeout(async () => {
      const { data, error } = await supabase.rpc("global_search", {
        p_query: term,
        p_town: town === "All towns" ? null : town,
      })
      if (id !== reqId.current) return
      setLoading(false)
      setSearched(true)
      if (error) { console.error("global_search error:", error); setErr(true); setRows([]); return }
      setErr(false)
      setRows(data || [])
    }, 300)
    return () => clearTimeout(t)
  }, [q, town])

  useEffect(() => {
    const onDown = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false) }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("touchstart", onDown)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("touchstart", onDown)
    }
  }, [])

  const go = () => { window.location.href = "/auth" }
  const showPanel = open && q.trim().length >= 2
  const concepts = conceptMatches(q)

  return (
    <div ref={boxRef} style={{ position:"relative", width:"100%", fontFamily:"DM Sans,sans-serif" }}>
      <div style={{ display:"flex", gap:6, alignItems:"center", background:isApp?"#f5f5f5":"#fff", border:"1.5px solid "+(isApp?"#eee":"#e6821e40"), borderRadius:isApp?13:14, padding:isApp?"4px 6px 4px 12px":"6px 8px 6px 14px", boxShadow:isApp?"none":"0 4px 20px rgba(230,130,30,0.12)" }}>
        <span style={{ display:"flex", flexShrink:0 }}><SearchIcon size={16} color="#94a3b8" /></span>
        <input
          value={q}
          onChange={e => { setQ(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={e => { if (e.key === "Escape") { setOpen(false); e.target.blur() } }}
          placeholder="Search garages, car wash, parts..."
          aria-label="Search Car Care Connect"
          style={{ flex:1, minWidth:0, border:"none", outline:"none", background:"transparent", fontSize:16, color:"#0f172a", padding:"8px 4px", fontFamily:"DM Sans,sans-serif" }}
        />
        <select
          value={town}
          onChange={e => { setTown(e.target.value); setOpen(true) }}
          aria-label="Town"
          style={{ border:"none", background:"#f1f5f9", borderRadius:10, fontSize:12, fontWeight:600, color:"#475569", padding:"8px 6px", maxWidth:110, outline:"none", cursor:"pointer", fontFamily:"DM Sans,sans-serif" }}
        >
          {TOWNS.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {showPanel && (
        <div style={{ position:"absolute", left:0, right:0, top:"calc(100% + 6px)", background:"#fff", border:"1px solid #eee", borderRadius:14, boxShadow:"0 12px 40px rgba(0,0,0,0.14)", maxHeight:"55vh", overflowY:"auto", zIndex:80, textAlign:"left" }}>
          {!err && concepts.length > 0 && (
            <div>
              <div style={{ padding:"10px 16px 4px", fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.1em", color:"#e6821e" }}>Explore</div>
              {concepts.map(c => (
                <button key={c.key} onClick={() => (c.href ? window.open(c.href, "_blank") : go())}
                  style={{ display:"flex", width:"100%", alignItems:"center", gap:10, textAlign:"left", background:"#fffaf5", border:"none", borderTop:"1px solid #f8fafc", padding:"10px 16px", cursor:"pointer", fontFamily:"DM Sans,sans-serif" }}>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:14, fontWeight:700, color:"#0f172a" }}>{c.title}</div>
                    <div style={{ fontSize:11, color:"#94a3b8", marginTop:2, lineHeight:1.5 }}>{c.sub}</div>
                  </div>
                  <span style={{ flexShrink:0, fontSize:10, fontWeight:700, color:"#fff", background:"#e6821e", borderRadius:100, padding:"5px 10px", whiteSpace:"nowrap" }}>{c.cta}</span>
                </button>
              ))}
            </div>
          )}
          {loading && <div style={{ padding:"14px 16px", fontSize:13, color:"#94a3b8" }}>Searching...</div>}
          {!loading && err && <div style={{ padding:"14px 16px", fontSize:13, color:"#b91c1c" }}>Search is unavailable right now. Please try again shortly.</div>}
          {!loading && !err && searched && rows.length === 0 && concepts.length === 0 && (
            <div style={{ padding:"14px 16px", fontSize:13, color:"#64748b", lineHeight:1.6 }}>No matches yet. Try another word or town. We are adding new providers every week.</div>
          )}
          {!loading && !err && GROUPS.map(g => {
            const items = rows.filter(r => g.kinds.includes(r.kind))
            if (!items.length) return null
            return (
              <div key={g.key}>
                <div style={{ padding:"10px 16px 4px", fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.1em", color:"#e6821e" }}>{g.label}</div>
                {items.map(r => (
                  <button key={r.kind + r.item_id} onClick={go}
                    style={{ display:"flex", width:"100%", alignItems:"center", gap:10, textAlign:"left", background:"none", border:"none", borderTop:"1px solid #f8fafc", padding:"10px 16px", cursor:"pointer", fontFamily:"DM Sans,sans-serif" }}>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:14, fontWeight:700, color:"#0f172a", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{r.title}</div>
                      <div style={{ fontSize:11, color:"#94a3b8", marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                        {[r.subtitle, r.town].filter(Boolean).join(" \u00b7 ")}
                        {r.price != null && Number(r.price) > 0 ? " \u00b7 KES " + Number(r.price).toLocaleString() : ""}
                      </div>
                    </div>
                    <span style={{ flexShrink:0, fontSize:10, fontWeight:700, color:"#e6821e", background:"#fff8f0", border:"1px solid #e6821e30", borderRadius:100, padding:"5px 10px", whiteSpace:"nowrap" }}>{ctaLabel(r.kind)}</span>
                  </button>
                ))}
              </div>
            )
          })}
          {!loading && !err && rows.length > 0 && (
            <div style={{ padding:"10px 16px", fontSize:11, color:"#94a3b8", borderTop:"1px solid #f1f5f9" }}>Free to join. Sign in to book, order or contact.</div>
          )}
        </div>
      )}
    </div>
  )
}

