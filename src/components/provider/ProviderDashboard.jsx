import { useState, useEffect, useRef } from "react"
import { supabase } from "../../lib/supabase"
import { ServicesIcon, VehicleIcon, PartsIcon, MarketplaceIcon, DiscoverIcon, PowerIcon, GlobeIcon, MechanicIcon, CloseIcon, OrdersIcon, WalletIcon, SuccessIcon, ShieldIcon, WarningIcon, DeliveryIcon, NotificationsIcon, ClockIcon, BookingsIcon } from "../../lib/cccIcons"
import ProviderOnboarding from "./ProviderOnboarding"
import { validateFile, sanitizeFilePath } from "../../lib/uploadValidation"
import { useAuth } from "../../contexts/AuthContext"
import { useLanguage } from "../../contexts/LanguageContext"
import useIsMobile from "../../lib/useIsMobile"
import toast from "react-hot-toast"


const TYPE_CONFIG = {
  garage:          { label:"Garage / Mechanic",   icon:"services", color:"#e6821e", focus:"bookings" },
  garage_premium:  { label:"Mobile Mechanic",      icon:"vehicle", color:"#378add", focus:"bookings" },
  parts_dealer:    { label:"Parts Dealer",          icon:"parts", color:"#8b5cf6", focus:"inventory" },
  accessories_shop:{ label:"Accessories Shop",      icon:"marketplace", color:"#e6821e", focus:"inventory" },
  tyre_shop:       { label:"Tyre Shop",             icon:"parts2", color:"#1d9e75", focus:"inventory" },
  auto_electrician:{ label:"Auto Electrician",      icon:"power", color:"#e6821e", focus:"bookings" },
  car_wash:        { label:"Car Wash",              icon:"discover", color:"#378add", focus:"bookings" },
  panel_beater:    { label:"Panel Beater",          icon:"mechanic", color:"#e24b4a", focus:"bookings" },
  auto_glass:      { label:"Auto Glass",            icon:"globe", color:"#1d9e75", focus:"bookings" },
}

const TYPE_ICONS = { services:ServicesIcon, vehicle:VehicleIcon, parts:PartsIcon, parts2:PartsIcon, marketplace:MarketplaceIcon, power:PowerIcon, discover:DiscoverIcon, mechanic:MechanicIcon, globe:GlobeIcon }
function renderTypeIcon(name) { const I = TYPE_ICONS[name]; return I ? <I size={13} color="#fff"/> : null }

function ProviderDashboardInner() {
  const { user, profile, updateProfile } = useAuth()
  const [hasGoService, setHasGoService] = useState(false)
  const [isOnlineGo, setIsOnlineGo] = useState(false)
  const { t, language } = useLanguage()
  const isMobile = useIsMobile()
  const fileRef = useRef(null)
  const [bookings, setBookings] = useState([])
  const [bookingStats, setBookingStats] = useState({ pending:0, confirmed:0, completed:0, earnings:0 })
  const [inventory, setInventory] = useState([])
  const [orders, setOrders] = useState([])
  const [orderStats, setOrderStats] = useState({ pending:0, revenue:0, items:0, lowStock:0 })
  const [loading, setLoading] = useState(true)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [commissionDisplay, setCommissionDisplay] = useState({ platform:10, provider:90 })
  const [showPolicy, setShowPolicy] = useState(!localStorage.getItem("ccc_policy_acknowledged"))
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const providerType = profile?.provider_type || "garage"

  const config = TYPE_CONFIG[providerType] || TYPE_CONFIG.garage
  const isInventoryFocus = config.focus === "inventory"

  useEffect(() => {
    if(profile && !profile.onboarding_complete) setShowOnboarding(true)
  }, [profile])

  useEffect(() => {
    if (!user) return
    load()
    supabase.from("commission_rates").select("platform_rate,provider_rate").eq("provider_type", providerType).maybeSingle()
      .then(({ data }) => { if (data) setCommissionDisplay({ platform:Math.round(data.platform_rate*100), provider:Math.round(data.provider_rate*100) }) })
    const sub = supabase.channel("prov-dash-v2")
      .on("postgres_changes", { event:"INSERT", schema:"public", table:"bookings", filter:`provider_id=eq.${user.id}` }, payload => {
        load()
        toast.success(`New booking: ${payload.new.service_name}`, { duration:10000 })
      })
      .on("postgres_changes", { event:"UPDATE", schema:"public", table:"bookings", filter:`provider_id=eq.${user.id}` }, () => load())
      .on("postgres_changes", { event:"INSERT", schema:"public", table:"orders", filter:`provider_id=eq.${user.id}` }, payload => { load(); toast.success(`New order received! Order #${payload.new.order_number||""}`, { duration:10000 }) })
      .on("postgres_changes", { event:"UPDATE", schema:"public", table:"orders", filter:`provider_id=eq.${user.id}` }, () => load())
      .subscribe()
    return () => supabase.removeChannel(sub)
  }, [user])

  async function load() {
    setLoading(true)
    const [{ data: bks }, { data: inv }, { data: ords }, { data: goSvc }, { data: prof }] = await Promise.all([
      supabase.from("bookings").select("*").eq("provider_id", user.id).eq("is_archived", false).order("created_at",{ascending:false}).limit(10),
      supabase.from("inventory").select("*").eq("provider_id", user.id).order("created_at",{ascending:false}),
      supabase.from("orders").select("*, order_items(*)").eq("provider_id", user.id).order("created_at",{ascending:false}).limit(10),
      supabase.from("services").select("id").eq("provider_id", user.id).eq("category","go_service").eq("is_active", true).limit(1),
      supabase.from("profiles").select("is_online").eq("id", user.id).maybeSingle(),
    ])
    setHasGoService((goSvc||[]).length > 0)
    setIsOnlineGo(!!prof?.is_online)
    const b = bks||[]; const i = inv||[]; const o = ords||[]
    setBookings(b); setInventory(i); setOrders(o)
    const { data: allB } = await supabase.from("bookings").select("status,provider_earnings").eq("provider_id", user.id).eq("is_archived", false)
    const ab = allB||[]
    setBookingStats({ pending:ab.filter(x=>x.status==="pending").length, confirmed:ab.filter(x=>x.status==="confirmed").length, completed:ab.filter(x=>x.status==="completed").length, earnings:ab.filter(x=>x.status==="completed").reduce((t,x)=>t+Number(x.provider_earnings||0),0) })
    const { data: allO } = await supabase.from("orders").select("status,provider_earnings").eq("provider_id", user.id)
    const ao = allO||[]
    setOrderStats({ pending:ao.filter(x=>x.status==="pending").length, revenue:ao.filter(x=>x.status==="delivered").reduce((t,x)=>t+Number(x.provider_earnings||0),0), items:i.length, lowStock:i.filter(x=>x.stock_quantity<=5&&x.is_active).length })
    setLoading(false)
  }

  async function updateBookingStatus(id, status) {
    const { error } = await supabase.from("bookings").update({ status }).eq("id",id).eq("provider_id",user.id)
    if (error) return toast.error(error.message)
    toast.success("Booking "+status); load()
  }

  async function updateOrderStatus(id, status) {
    await supabase.from("orders").update({ status }).eq("id",id)
    toast.success("Order "+status); load()
  }

  async function uploadPhoto(e) {
    const file = e.target.files[0]
    if (!file) return
    const _v = validateFile(file, "image")
    if (!_v.valid) { toast.error(_v.error); return }
    if (file.size > 5*1024*1024) return toast.error("Photo must be under 5MB")
    setUploadingPhoto(true)
    try {
      const ext = file.name.split(".").pop()
      const path = `${user.id}/profile-${Date.now()}.${ext}`
      const { error } = await supabase.storage.from("provider-photos").upload(path, file, { upsert:true })
      if (error) throw error
      const { data } = supabase.storage.from("provider-photos").getPublicUrl(path)
      await updateProfile({ profile_photo_url: data.publicUrl })
      toast.success("Photo updated!")
    } catch(e) { toast.error(e.message) }
    finally { setUploadingPhoto(false) }
  }

  const SC = { pending:"#e6821e", confirmed:"#378add", "in-progress":"#8b5cf6", completed:"#1d9e75", cancelled:"#e24b4a" }
  const initials = `${profile?.first_name?.[0]||""}${profile?.last_name?.[0]||""}`.toUpperCase()
  const businessName = profile?.business_name||`${profile?.first_name||""} ${profile?.last_name||""}`

  return (
    <div style={{ margin:"-1rem", fontFamily:"DM Sans,sans-serif" }}>
      {showOnboarding && <ProviderOnboarding onComplete={()=>{ setShowOnboarding(false); window.location.reload() }} />}

      {/* STYLE 1 - Colored header */}
      <div style={{ background:config.color, padding:"1.25rem 1.25rem 2.5rem" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:11, color:"rgba(255,255,255,0.75)", marginBottom:2 }}>
              {new Date().toLocaleDateString("en-KE",{weekday:"long",day:"numeric",month:"long"})}
            </div>
            <div style={{ fontFamily:"Syne", fontSize:18, fontWeight:800, color:"#fff", marginBottom:2 }}>
              {businessName}
            </div>
            <div style={{ fontSize:11, color:"rgba(255,255,255,0.85)" }}>
              <span style={{ display:"inline-flex", alignItems:"center", gap:5, verticalAlign:"middle" }}>{renderTypeIcon(config.icon)}{config.label}</span> · Keep {commissionDisplay.provider}%
            </div>
            {profile?.is_verified&&(
              <div style={{ fontSize:10, color:"#fff", marginTop:4, background:"rgba(255,255,255,0.2)", borderRadius:20, padding:"2px 10px", display:"inline-block" }}>
                Verified
              </div>
            )}
            {profile&&!profile.is_verified&&(
              <div style={{ fontSize:10, color:"#fff", marginTop:4, background:profile.verification_status==="rejected"?"rgba(226,75,74,0.9)":"rgba(0,0,0,0.25)", borderRadius:20, padding:"2px 10px", display:"inline-block" }}>
                {profile.verification_status==="rejected" ? "Verification not approved" + (profile.verification_notes ? ": " + profile.verification_notes : "") : "Pending review. We will notify you when it is done."}
              </div>
            )}
            {profile&&!(profile.business_name||"").trim()&&(
              <div style={{ fontSize:10, color:"#fff", marginTop:4, background:"rgba(226,75,74,0.9)", borderRadius:20, padding:"2px 10px", display:"inline-block" }}>
                Add your business name in Profile so customers can find you
              </div>
            )}
            {profile&&(profile.latitude==null||profile.longitude==null)&&(
              <div style={{ fontSize:10, color:"#fff", marginTop:4, background:"rgba(226,75,74,0.9)", borderRadius:20, padding:"2px 10px", display:"inline-block" }}>
                Set your location in Profile so nearby customers and GO requests can find you
              </div>
            )}
          </div>
          {/* Profile photo */}
          <div onClick={()=>fileRef.current?.click()} style={{ width:52, height:52, borderRadius:12, background:"rgba(255,255,255,0.2)", border:"2px solid rgba(255,255,255,0.4)", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", overflow:"hidden", flexShrink:0 }}>
            {profile?.profile_photo_url
              ? <img src={profile.profile_photo_url} alt="Profile" style={{ width:"100%", height:"100%", objectFit:"cover" }}/>
              : <span style={{ fontFamily:"Syne", fontSize:18, fontWeight:800, color:"#fff" }}>{initials||"?"}</span>
            }
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={uploadPhoto} style={{ display:"none" }}/>
        </div>
      </div>

      {/* Floating stats card */}
      <div style={{ margin:"-1.25rem 1rem 1rem", background:"#fff", borderRadius:16, padding:"1rem", boxShadow:"0 4px 20px rgba(0,0,0,0.08)", border:"1px solid #f0f0f0" }}>
        {isInventoryFocus ? (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:8 }}>
            {[
              { label:"Pending orders", value:orderStats.pending, color:orderStats.pending>0?"#e6821e":"#555", icon:"orders" },
              { label:"Inventory items", value:orderStats.items, color:"#378add", icon:"orders" },
              { label:"Low stock", value:orderStats.lowStock, color:orderStats.lowStock>0?"#e24b4a":"#555", icon:"warning" },
              { label:"Revenue", value:"KES "+orderStats.revenue.toLocaleString(), color:"#1d9e75", icon:"wallet" },
            ].map(s=>(
              <div key={s.label} style={{ background:s.pulse?"#fff8f0":"#f8f8f8", borderRadius:10, padding:"0.75rem", display:"flex", alignItems:"center", gap:8, border:s.pulse?"2px solid #e6821e30":"2px solid transparent", boxShadow:s.pulse?"0 0 8px #e6821e20":"none" }}>
                <div style={{ display:"flex", justifyContent:"center" }}>
              {s.icon==="orders"?<OrdersIcon size={20} color={s.color}/>:
               s.icon==="wallet"?<WalletIcon size={20} color={s.color}/>:
               s.icon==="success"?<SuccessIcon size={20} color={s.color}/>:
               s.icon==="warning"?<WarningIcon size={20} color={s.color}/>:<ServicesIcon size={20} color={s.color}/>}
            </div>
                <div>
                  <div style={{ fontFamily:"Syne", fontSize:16, fontWeight:800, color:s.color }}>{s.value}</div>
                  <div style={{ fontSize:10, color:"#888" }}>{s.label}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:8 }}>
            {[
              { label:"Pending", value:bookingStats.pending, color:"#e6821e", icon:"clock", pulse:bookingStats.pending>0 },
              { label:"Confirmed", value:bookingStats.confirmed, color:"#378add", icon:"bookings" },
              { label:"Completed", value:bookingStats.completed, color:"#1d9e75", icon:"success" },
              { label:"Earnings", value:"KES "+Number(bookingStats.earnings).toLocaleString(), color:"#8b5cf6", icon:"wallet" },
            ].map(s=>(
              <div key={s.label} style={{ background:"#f8f8f8", borderRadius:10, padding:"0.75rem", display:"flex", alignItems:"center", gap:8 }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"center" }}>
                {s.icon==="orders"?<OrdersIcon size={20} color={s.color}/>:
                 s.icon==="wallet"?<WalletIcon size={20} color={s.color}/>:
                 s.icon==="success"?<SuccessIcon size={20} color={s.color}/>:
                 s.icon==="services"?<ServicesIcon size={20} color={s.color}/>:
                 s.icon==="vehicle"?<VehicleIcon size={20} color={s.color}/>:
                 s.icon==="warning"?<WarningIcon size={20} color={s.color}/>:
                 s.icon==="clock"?<ClockIcon size={20} color={s.color}/>:
                 s.icon==="bookings"?<BookingsIcon size={20} color={s.color}/>:
                 <span style={{fontSize:20}}>{s.icon}</span>}
              </div>
                <div>
                  <div style={{ fontFamily:"Syne", fontSize:16, fontWeight:800, color:s.color }}>{s.value}</div>
                  <div style={{ fontSize:10, color:"#888" }}>{s.label}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ padding:"0 1rem" }}>

        {hasGoService&&!isOnlineGo&&(
          <div style={{ background:"#fff8f0", border:"2px solid #e6821e", borderRadius:12, padding:"1rem", marginBottom:"1rem", display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, flexWrap:"wrap" }}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <WarningIcon size={22} color="#e6821e"/>
              <div>
                <div style={{ fontFamily:"Syne", fontSize:13, fontWeight:800, color:"#e6821e" }}>You're offline for GO Service</div>
                <div style={{ fontSize:11, color:"#888" }}>You won't receive emergency requests until you go online</div>
              </div>
            </div>
            <button onClick={()=>window.location.href="/dashboard/go-requests"}
              style={{ background:"#1d9e75", border:"none", borderRadius:8, color:"#fff", fontFamily:"Syne,sans-serif", fontSize:12, fontWeight:700, padding:"9px 16px", cursor:"pointer" }}>
              Go Online
            </button>
          </div>
        )}
        {/* SERVICE GUARANTEE POLICY */}
        {showPolicy&&(
          <div style={{ background:"#fff5f5", border:"2px solid #e24b4a", borderRadius:12, padding:"1.25rem", marginBottom:"1rem" }}>
            <div style={{ fontFamily:"Syne", fontSize:15, fontWeight:800, color:"#e24b4a", marginBottom:8 }}><span style={{ display:"inline-flex", alignItems:"center", gap:6 }}><ShieldIcon size={16} color="#e24b4a"/> Service Guarantee Policy</span></div>
            <div style={{ fontSize:12, color:"#555", lineHeight:1.8, marginBottom:"1rem" }}>
              Car Care Connect operates a <strong>Service Guarantee</strong> for all customers. As a provider, you must be aware:
            </div>
            {[
              { icon:"warning", text:"1st approved claim — Warning + full cost deducted from earnings" },
              { icon:"block", text:"2nd approved claim — 7 day suspension + cost deducted" },
              { icon:"error", text:"3rd approved claim — Permanent ban from platform" },
              { icon:"•", text:"Always deliver excellent, professional service to avoid claims" },
            ].map(item=>(
              <div key={item.icon} style={{ display:"flex", gap:10, alignItems:"flex-start", marginBottom:6 }}>
                <span style={{ flexShrink:0, display:"flex", marginTop:2 }}>{item.icon==="warning"?<WarningIcon size={14} color="#e6821e"/>:(item.icon==="block"||item.icon==="error")?<CloseIcon size={14} color="#e24b4a"/>:<SuccessIcon size={14} color="#1d9e75"/>}</span>
                <span style={{ fontSize:12, color:"#555", lineHeight:1.5 }}>{item.text}</span>
              </div>
            ))}
            <div style={{ display:"flex", gap:8, marginTop:"1rem" }}>
              <button onClick={()=>{ localStorage.setItem("ccc_policy_acknowledged","true"); setShowPolicy(false) }}
                style={{ background:"#e24b4a", border:"none", borderRadius:8, color:"#fff", fontFamily:"Syne,sans-serif", fontSize:12, fontWeight:700, padding:"9px 18px", cursor:"pointer" }}>
                I understand
              </button>
              <button onClick={()=>window.open("/terms","_blank")}
                style={{ background:"none", border:"1px solid #e24b4a40", borderRadius:8, color:"#e24b4a", fontSize:12, padding:"9px 14px", cursor:"pointer" }}>
                Read policy
              </button>
            </div>
          </div>
        )}

        {/* Guarantee reminder */}
        {!showPolicy&&(
          <div style={{ background:"#fff5f5", border:"1px solid #e24b4a20", borderRadius:10, padding:"0.75rem", marginBottom:"1rem", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div style={{ fontSize:11, color:"#888", display:"flex", alignItems:"center", gap:4 }}><ShieldIcon size={11} color="#888"/> Service Guarantee active — deliver quality service</div>
            <button onClick={()=>setShowPolicy(true)} style={{ background:"none", border:"none", color:"#e24b4a", fontSize:11, cursor:"pointer" }}>View policy</button>
          </div>
        )}

        {/* INVENTORY FOCUS */}
        {isInventoryFocus&&(
          <>
            {orderStats.lowStock>0&&(
              <div style={{ background:"#fff5f5", border:"1px solid #e24b4a40", borderRadius:10, padding:"0.75rem", marginBottom:"1rem", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <div style={{ fontSize:13, color:"#e24b4a", fontWeight:600, display:"flex", alignItems:"center", gap:4 }}><WarningIcon size={13} color="#e24b4a"/> {orderStats.lowStock} item{orderStats.lowStock>1?"s":""} low on stock</div>
                <a href="/dashboard/inventory" style={{ fontSize:11, color:"#e6821e", textDecoration:"none" }}>Manage →</a>
              </div>
            )}
            {orderStats.pending>0&&(
              <div style={{ background:"#fff8f0", border:"1px solid #e6821e40", borderRadius:10, padding:"0.75rem", marginBottom:"1rem", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <div style={{ fontSize:13, color:"#e6821e", fontWeight:600, display:"flex", alignItems:"center", gap:4 }}><OrdersIcon size={13} color="#e6821e"/> {orderStats.pending} order{orderStats.pending>1?"s":""} waiting</div>
                <a href="/dashboard/orders" style={{ fontSize:11, color:"#e6821e", textDecoration:"none" }}>View →</a>
              </div>
            )}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:"1rem" }}>
              {[
                { href:"/dashboard/inventory", icon:"orders", label:"Inventory", desc:"Add, edit, update stock", color:config.color },
                { href:"/dashboard/orders", icon:"marketplace", label:"Orders", desc:"Confirm, pack, dispatch", color:"#1d9e75" },
              ].map(q=>(
                <a key={q.label} href={q.href} style={{ background:"#f8f8f8", border:`1px solid ${q.color}20`, borderRadius:12, padding:"1rem", textDecoration:"none", display:"block" }}>
                  <div style={{ marginBottom:6 }}>{q.icon==="orders"?<PartsIcon size={24} color={q.color}/>:<MarketplaceIcon size={24} color={q.color}/>}</div>
                  <div style={{ fontFamily:"Syne", fontSize:13, fontWeight:700, color:q.color, marginBottom:2 }}>{q.label}</div>
                  <div style={{ fontSize:11, color:"#888" }}>{q.desc}</div>
                </a>
              ))}
            </div>
            <div style={{ fontFamily:"Syne", fontSize:14, fontWeight:700, color:"#000", marginBottom:"0.75rem" }}>Recent orders</div>
            {loading&&<div style={{ color:"#888", fontSize:13 }}>Loading...</div>}
            {!loading&&orders.length===0&&(
              <div style={{ color:"#888", fontSize:13, textAlign:"center", padding:"2rem", background:"#f8f8f8", borderRadius:12 }}>
                <div style={{ marginBottom:8, display:"flex", justifyContent:"center" }}><NotificationsIcon size={32} color="#ccc"/></div>
                No orders yet — add inventory to start selling
              </div>
            )}
            {orders.slice(0,5).map(o=>(
              <div key={o.id} style={{ background:"#fff", border:"0.5px solid #eee", borderRadius:12, padding:"0.85rem", marginBottom:8 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                  <div>
                    <div style={{ fontSize:13, fontWeight:600, color:"#000" }}>#{o.order_number}</div>
                    <div style={{ fontSize:11, color:"#888" }}>{o.fulfillment_type==="delivery"?<><DeliveryIcon size={12} color="#378add"/> Delivery</>:"Pickup"} · {new Date(o.created_at).toLocaleDateString()}</div>
                    <div style={{ fontSize:11, color:"#888" }}>{o.order_items?.length||0} item(s)</div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontFamily:"Syne", fontSize:14, fontWeight:800, color:"#e6821e" }}>KES {Number(o.subtotal||0).toLocaleString()}</div>
                    <span style={{ fontSize:10, padding:"2px 8px", borderRadius:8, background:"#f5f5f5", color:"#555" }}>{o.status}</span>
                  </div>
                </div>
                {o.status==="pending"&&(
                  <div style={{ display:"flex", gap:8, marginTop:8 }}>
                    <button onClick={()=>updateOrderStatus(o.id,"confirmed")} style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:7, color:"#1d9e75", fontSize:11, padding:"5px 12px", cursor:"pointer", fontWeight:600 }}>Confirm</button>
                    <button onClick={()=>updateOrderStatus(o.id,"cancelled")} style={{ background:"none", border:"1px solid #e24b4a30", borderRadius:7, color:"#e24b4a", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>Cancel</button>
                  </div>
                )}
              </div>
            ))}
            <div style={{ fontFamily:"Syne", fontSize:14, fontWeight:700, color:"#000", margin:"1rem 0 0.75rem" }}>Your inventory</div>
            {inventory.slice(0,5).map(item=>(
              <div key={item.id} style={{ background:"#fff", border:"0.5px solid #eee", borderRadius:10, padding:"0.75rem 1rem", marginBottom:6, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <div>
                  <div style={{ fontSize:12, fontWeight:600, color:"#000" }}>{item.name}</div>
                  <div style={{ fontSize:10, color:"#888" }}>{item.category} · {item.stock_quantity} {item.unit}s in stock</div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:13, fontWeight:700, color:"#e6821e" }}>KES {Number(item.price).toLocaleString()}</div>
                  {item.stock_quantity<=5&&<div style={{ fontSize:9, color:"#e24b4a", display:"flex", alignItems:"center", gap:2 }}><WarningIcon size={9} color="#e24b4a"/> Low stock</div>}
                </div>
              </div>
            ))}
            {inventory.length===0&&!loading&&(
              <div style={{ color:"#888", fontSize:12, textAlign:"center", padding:"1rem" }}>
                No inventory yet — <a href="/dashboard/inventory" style={{ color:config.color }}>add items</a>
              </div>
            )}
          </>
        )}

        {/* BOOKING FOCUS */}
        {!isInventoryFocus&&(
          <>
            <div style={{ fontFamily:"Syne", fontSize:14, fontWeight:700, color:"#000", marginBottom:"0.75rem" }}>
              Recent bookings
            </div>
            {loading&&<div style={{ color:"#888", fontSize:13 }}>Loading...</div>}
            {!loading&&bookings.length===0&&(
              <div style={{ color:"#888", fontSize:13, textAlign:"center", padding:"2rem", background:"#f8f8f8", borderRadius:12 }}>
                <div style={{ marginBottom:8, display:"flex", justifyContent:"center" }}><NotificationsIcon size={32} color="#ccc"/></div>
                No bookings yet
              </div>
            )}
            {bookings.map(b=>(
              <div key={b.id} style={{ background:"#fff", border:"0.5px solid #eee", borderRadius:12, padding:"0.85rem", marginBottom:8 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
                  <div style={{ flex:1, minWidth:0, marginRight:8 }}>
                    <div style={{ fontSize:13, fontWeight:500, color:"#000", marginBottom:2 }}>{b.service_name}</div>
                    <div style={{ fontSize:11, color:"#888" }}>{b.booking_date} · {b.booking_time?.slice(0,5)}</div>
                    {b.booking_number&&<div style={{ fontSize:10, color:"#aaa", marginTop:2 }}>#{b.booking_number}</div>}
                  </div>
                  <div style={{ textAlign:"right", flexShrink:0 }}>
                    <span style={{ fontSize:10, fontWeight:500, padding:"2px 8px", borderRadius:20, background:`${SC[b.status]||"#888"}15`, color:SC[b.status]||"#888", border:`1px solid ${SC[b.status]||"#888"}30` }}>
                      {b.status}
                    </span>
                    <div style={{ fontFamily:"Syne", fontSize:13, fontWeight:700, color:"#e6821e", marginTop:4 }}>
                      KES {Number(b.total_amount||0).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {profile?.provider_type==="car_wash"&&(b.status==="pending"||b.status==="confirmed"||b.status==="in-progress")&&<a href="/dashboard/wash-queue" style={{ background:"#eff6ff", border:"1px solid #378add40", borderRadius:7, color:"#378add", fontSize:11, padding:"5px 10px", cursor:"pointer", fontWeight:600, textDecoration:"none" }}>Open Wash Queue</a>}{profile?.provider_type!=="car_wash"&&b.status==="pending"&&<button onClick={()=>updateBookingStatus(b.id,"confirmed")} style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:7, color:"#1d9e75", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>Confirm</button>}
                  {profile?.provider_type!=="car_wash"&&b.status==="confirmed"&&<button onClick={()=>updateBookingStatus(b.id,"in-progress")} style={{ background:"#eff6ff", border:"1px solid #378add40", borderRadius:7, color:"#378add", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>Start service</button>}
                  {profile?.provider_type!=="car_wash"&&b.status==="in-progress"&&<button onClick={()=>updateBookingStatus(b.id,"completed")} style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:7, color:"#1d9e75", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>Complete</button>}
                  {(b.status==="pending"||b.status==="confirmed")&&<button onClick={()=>updateBookingStatus(b.id,"cancelled")} style={{ background:"none", border:"1px solid #e24b4a30", borderRadius:7, color:"#e24b4a", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>Cancel</button>}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}

export default function ProviderDashboard() {
  const { profile } = useAuth()
  // Suspension check
  if (profile?.is_banned) return (
    <div style={{ padding:"2rem", textAlign:"center", color:"#e24b4a" }}>
      <div style={{ marginBottom:10, display:"flex", justifyContent:"center" }}><CloseIcon size={32} color="#e24b4a"/></div>
      <div style={{ fontFamily:"Syne", fontSize:18, fontWeight:800, marginBottom:8 }}>Account Permanently Banned</div>
      <div style={{ fontSize:13, color:"#666" }}>Your account has been permanently banned due to repeated service violations. Contact support if you believe this is an error.</div>
    </div>
  )
  if (profile?.is_suspended) return (
    <div style={{ padding:"2rem", textAlign:"center", color:"#e6821e" }}>
      <div style={{ marginBottom:10, display:"flex", justifyContent:"center" }}><ClockIcon size={32} color="#e6821e"/></div>
      <div style={{ fontFamily:"Syne", fontSize:18, fontWeight:800, marginBottom:8 }}>Account Suspended</div>
      <div style={{ fontSize:13, color:"#666", marginBottom:8 }}>Your account has been temporarily suspended due to a service claim. You cannot accept new bookings during this period.</div>
      {profile?.suspension_expires_at&&<div style={{ fontSize:12, color:"#e6821e" }}>Suspension lifts: {new Date(profile.suspension_expires_at).toLocaleString()}</div>}
      <div style={{ fontSize:11, color:"#888", marginTop:8 }}>Contact support at carcareconnect254@gmail.com to appeal.</div>
    </div>
  )
  return <ProviderDashboardInner />
}
