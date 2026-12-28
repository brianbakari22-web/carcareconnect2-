import { LocationIcon, ServicesIcon, WarningIcon, CheckIcon } from "../../lib/cccIcons"
import useIsMobile from "../../lib/useIsMobile"
import { useAuth } from "../../contexts/AuthContext"
import { useEffect, useState } from "react"
import { supabase } from "../../lib/supabase"
import toast from "react-hot-toast"

export default function AdminProviders() {
  const { user, profile } = useAuth()
  const isMobile = useIsMobile()
  const [providers, setProviders] = useState([])
  const [services, setServices] = useState({})
  const [earnings, setEarnings] = useState({})
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState("")
  const [typeFilter, setTypeFilter] = useState("all")
  const [rejectingId, setRejectingId] = useState(null)
  const [rejectReason, setRejectReason] = useState("")
  if (!user || profile?.role !== "admin") return null

  useEffect(() => {
    load()
    const sub = supabase.channel("admin-providers-live")
      .on("postgres_changes", { event:"*", schema:"public", table:"profiles", filter:"role=eq.provider" }, () => load())
      .subscribe()
    return () => supabase.removeChannel(sub)
  }, [])
  async function load() {
    const [{ data: ps }, { data: svcs }, { data: bks }] = await Promise.all([
      supabase.from("profiles").select("*").eq("role","provider").order("created_at",{ascending:false}),
      supabase.from("services").select("provider_id,id,is_active"),
      supabase.from("bookings").select("provider_id,provider_earnings,status").eq("is_archived",false)
    ])
    setProviders(ps||[])
    const svcMap = {}
    ;(svcs||[]).forEach(s=>{ if (!svcMap[s.provider_id]) svcMap[s.provider_id]={total:0,active:0}; svcMap[s.provider_id].total++; if(s.is_active) svcMap[s.provider_id].active++ })
    setServices(svcMap)
    const earnMap = {}
    ;(bks||[]).filter(b=>b.status==="completed").forEach(b=>{ earnMap[b.provider_id]=(earnMap[b.provider_id]||0)+Number(b.provider_earnings||0) })
    setEarnings(earnMap)
    setLoading(false)
  }

  async function markCommissionPaid(providerId, amount) {
    await supabase.from("profiles").update({
      cash_commission_balance: 0,
      last_commission_paid_at: new Date().toISOString(),
      is_active: true
    }).eq("id", providerId)
    toast.success("KES " + amount.toLocaleString() + " commission marked as paid")
    load()
  }

  async function toggleVerified(id, is_verified) {
    const newStatus = !is_verified
    await supabase.from("profiles").update({ 
      is_verified: newStatus,
      verification_status: newStatus ? "approved" : "pending",
      verified_at: newStatus ? new Date().toISOString() : null,
    }).eq("id",id)
    
    await supabase.from("notifications").insert({
      user_id: id,
      title: newStatus ? "You're Verified! ✓" : "Verification Removed",
      message: newStatus 
        ? "Your provider account has been verified. You now appear in customer search results with a verified badge!" 
        : "Your verification status has been changed. Please contact support if you have questions.",
      type: newStatus ? "success" : "warning",
    })
    
    toast.success(is_verified?"Verification removed":"Provider verified ✓")
    load()
  }

  async function rejectVerification(id) {
    if (!rejectReason.trim()) return toast.error("Please add a rejection reason")
    await supabase.from("profiles").update({
      verification_status: "rejected",
      verification_notes: rejectReason,
    }).eq("id",id)
    await supabase.from("notifications").insert({
      user_id: id,
      title: "Verification Update Required",
      message: "Your verification was not approved: " + rejectReason + ". Please update your profile and documents, then contact support.",
      type: "warning",
    })
    toast.success("Provider notified of rejection")
    setRejectingId(null)
    setRejectReason("")
    load()
  }

  async function toggleActive(id, is_active) {
    await supabase.from("profiles").update({
      is_active: !is_active,
      is_suspended: is_active, // suspending if currently active
      suspension_expires_at: is_active ? new Date(Date.now()+7*24*60*60*1000).toISOString() : null
    }).eq("id",id)
    // Notify provider
    await supabase.from("notifications").insert({ user_id: id, title: is_active?"Account suspended ⚠️":"Account reactivated ✅", message: is_active?"Your provider account has been temporarily suspended. Contact support for details.":"Your provider account has been reactivated. You can now accept bookings.", type: is_active?"error":"success" })
    toast.success(is_active?"Provider suspended":"Provider activated")
  }

  const waitSort = (a,b) => { const wa = (!a.is_verified && a.verification_status!=="rejected") ? 0 : 1; const wb = (!b.is_verified && b.verification_status!=="rejected") ? 0 : 1; if (wa!==wb) return wa-wb; if (wa===0) return (new Date(a.created_at||0)) - (new Date(b.created_at||0)); return 0 }
  const filtered = [...providers].sort(waitSort).filter(p=>
    (typeFilter==="all"||p.provider_type===typeFilter) &&
    `${p.first_name} ${p.last_name} ${p.business_name||""} ${p.city||""}`.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div>
      <div style={{ display:"grid", gridTemplateColumns:isMobile?"repeat(2,1fr)":"repeat(3,1fr)", gap:10, marginBottom:"1.5rem" }}>
        {[
          { label:"Total providers", value:providers.length },
          { label:"Verified", value:providers.filter(p=>p.is_verified).length, color:"#1d9e75" },
          { label:"Suspended", value:providers.filter(p=>!p.is_active).length, color:providers.filter(p=>!p.is_active).length>0?"#e24b4a":undefined },
        ].map(s=>(
          <div key={s.label} style={{ background:"#f8f8f8", borderRadius:10, padding:"1rem", border:"1px solid #eeeeee" }}>
            <div style={{ fontSize:11, color:"#888", textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:6 }}>{s.label}</div>
            <div style={{ fontFamily:"Syne", fontSize:22, fontWeight:800, color:s.color||"#000000" }}>{s.value}</div>
          </div>
        ))}
      </div>

      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search providers..."
        style={{ width:"100%", background:"#f8f8f8", border:"1px solid #f0f0f0", borderRadius:8, padding:"9px 12px", color:"#000000", fontSize:13, outline:"none", fontFamily:"'DM Sans',sans-serif", marginBottom:"1rem" }}/>

      <div style={{ display:"flex", gap:6, marginBottom:"1rem", flexWrap:"wrap" }}>
        {["all","garage","parts_dealer","accessories_shop","tyre_shop","auto_electrician","car_wash","panel_beater","auto_glass","mobile_mechanic"].map(t=>(
          <button key={t} onClick={()=>setTypeFilter(t)}
            style={{ padding:"5px 12px", borderRadius:7, border:"none", fontSize:11, cursor:"pointer", background:typeFilter===t?"#8b5cf6":"#f8f8f8", color:typeFilter===t?"#fff":"#666" }}>
            {t==="all"?"All types":t.replace(/_/g," ")}
          </button>
        ))}
      </div>
      {loading&&<div style={{ color:"#888", fontSize:13 }}>Loading...</div>}
      {filtered.map(p=>(
        <div key={p.id} style={{ background:"#f8f8f8", border:`1px solid ${!p.is_active?"#e24b4a20":"#eeeeee"}`, borderRadius:10, padding:"1rem", marginBottom:8 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ width:44, height:44, borderRadius:10, background:"#eff6ff", border:"1px solid #378add30", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"Syne", fontSize:16, fontWeight:800, color:"#378add", flexShrink:0 }}>
              {(p.business_name||p.first_name||"?")[0].toUpperCase()}
            </div>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap", marginBottom:2 }}>
                <div style={{ fontSize:13, fontWeight:600, color:p.is_active?"#000000":"#555" }}>{p.business_name||`${p.first_name} ${p.last_name}`}</div>
                {p.is_verified&&<span style={{ fontSize:10, color:"#1d9e75", background:"#f0fdf4", padding:"1px 6px", borderRadius:10 }}>✓ Verified</span>}
                {!p.is_verified&&p.verification_status==="rejected"&&<span style={{ fontSize:10, color:"#e24b4a", background:"#fff5f5", padding:"1px 6px", borderRadius:10 }}>Rejected</span>}
                {!p.is_verified&&p.verification_status==="pending"&&<span style={{ fontSize:10, color:"#e6821e", background:"#fff8f0", padding:"1px 6px", borderRadius:10 }}>Pending review</span>}
                {!p.is_verified&&p.verification_status!=="rejected"&&p.created_at&&(()=>{ const d = Math.floor((Date.now()-new Date(p.created_at))/86400000); return <span style={{ fontSize:10, color:d>=2?"#e24b4a":"#888", background:d>=2?"#fff5f5":"#f4f4f4", padding:"1px 6px", borderRadius:10 }}>Waiting {d} {d===1?"day":"days"}</span> })()}
                {!p.is_active&&<span style={{ fontSize:10, color:"#e24b4a", background:"#fff5f5", padding:"1px 6px", borderRadius:10 }}>Suspended</span>}
                {p.provider_type&&<span style={{ fontSize:10, color:"#8b5cf6", background:"#f5f3ff", padding:"1px 6px", borderRadius:10 }}>{p.provider_type.replace(/_/g," ")}</span>}
              </div>
              <div style={{ fontSize:11, color:"#888" }}>
                {p.business_name&&`${p.first_name} ${p.last_name} · `}
                {p.city&&`${p.city} · `}
                {services[p.id]?.active||0} services · KES {Number(earnings[p.id]||0).toLocaleString()} earned
              </div>
              {p.email&&<div style={{ fontSize:10, color:"#888" }}>✉️ {p.email}</div>}
              {p.phone&&<div style={{ fontSize:10, color:"#888" }}>📞 {p.phone}</div>}
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:6, alignItems:"flex-end", flexShrink:0 }}>
              {p.cash_commission_balance>0&&(
                <div style={{ background:"#fff5f5", border:"1px solid #e24b4a30", borderRadius:8, padding:"4px 8px", textAlign:"center" }}>
                  <div style={{ fontSize:10, color:"#e24b4a", fontWeight:700 }}>💰 Cash Commission Due</div>
                  <div style={{ fontSize:12, fontWeight:800, color:"#e24b4a" }}>KES {Number(p.cash_commission_balance).toLocaleString()}</div>
                  {p.cash_commission_due_date&&<div style={{ fontSize:9, color:"#888" }}>Due: {new Date(p.cash_commission_due_date).toLocaleDateString()}</div>}
                  <button onClick={()=>{ if(window.confirm("Mark KES "+Number(p.cash_commission_balance).toLocaleString()+" as paid by "+((p.business_name||p.first_name))+"?")) markCommissionPaid(p.id, p.cash_commission_balance) }}
                    style={{ marginTop:4, background:"#1d9e75", border:"none", borderRadius:6, color:"#fff", fontSize:10, fontWeight:700, padding:"3px 8px", cursor:"pointer", width:"100%" }}>
                    ✓ Mark Paid
                  </button>
                </div>
              )}
              {p.cash_commission_strikes>0&&(
                <div style={{ fontSize:10, color:"#e24b4a" }}>⚠️ {p.cash_commission_strikes} strike{p.cash_commission_strikes>1?"s":""}</div>
              )}
              <button onClick={()=>setSelected(selected===p.id?null:p.id)}
                style={{ background:"none", border:"1px solid #dddddd", borderRadius:7, color:"#888", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>
                {selected===p.id?"Close":"Manage"}
              </button>
            </div>
          </div>
          {selected===p.id&&(
            <div style={{ marginTop:10, paddingTop:10, borderTop:"1px solid #eeeeee", display:"flex", gap:8, flexWrap:"wrap" }}>
              <button onClick={()=>toggleVerified(p.id,p.is_verified)} style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:7, color:"#1d9e75", fontSize:12, padding:"6px 12px", cursor:"pointer" }}>
                {p.is_verified?"Remove verification":"✓ Verify provider"}
              </button>
              {!p.is_verified&&(
                <button onClick={()=>{ setRejectingId(rejectingId===p.id?null:p.id); setRejectReason("") }} style={{ background:"#fff5f5", border:"1px solid #e24b4a40", borderRadius:7, color:"#e24b4a", fontSize:12, padding:"6px 12px", cursor:"pointer" }}>
                  ✗ Reject verification
                </button>
              )}
              {rejectingId===p.id&&(
                <div style={{ width:"100%", marginTop:8, background:"#fff5f5", border:"1px solid #e24b4a30", borderRadius:8, padding:"0.75rem" }}>
                  <div style={{ fontSize:11, color:"#e24b4a", marginBottom:6 }}>Rejection reason (sent to provider):</div>
                  <input value={rejectReason} onChange={e=>setRejectReason(e.target.value)} placeholder="e.g. Documents unclear, expired license..."
                    style={{ width:"100%", background:"#fff", border:"1px solid #dddddd", borderRadius:7, padding:"8px 10px", fontSize:12, outline:"none", marginBottom:8 }}/>
                  <div style={{ display:"flex", gap:6 }}>
                    <button onClick={()=>rejectVerification(p.id)} style={{ background:"#e24b4a", border:"none", borderRadius:7, color:"#fff", fontFamily:"Syne,sans-serif", fontSize:12, fontWeight:700, padding:"7px 14px", cursor:"pointer" }}>Send rejection</button>
                    <button onClick={()=>{ setRejectingId(null); setRejectReason("") }} style={{ background:"none", border:"1px solid #ddd", borderRadius:7, color:"#888", fontSize:12, padding:"7px 12px", cursor:"pointer" }}>Cancel</button>
                  </div>
                </div>
              )}
              <button onClick={()=>toggleActive(p.id,p.is_active)} style={{ background:p.is_active?"#fff5f5":"#f0fdf4", border:`1px solid ${p.is_active?"#e24b4a40":"#1d9e7540"}`, borderRadius:7, color:p.is_active?"#e24b4a":"#1d9e75", fontSize:12, padding:"6px 12px", cursor:"pointer" }}>
                {p.is_active?"Suspend":"Activate"}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}




