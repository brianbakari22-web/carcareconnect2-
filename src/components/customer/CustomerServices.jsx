import { useEffect, useState } from "react"
import { supabase } from "../../lib/supabase"
import { MarketplaceIcon, HomeIcon, GOServiceIcon, LocationIcon, ServicesIcon, DiscoverIcon } from "../../lib/cccIcons"
import { pushNotify } from "../../lib/pushNotify"
import { sanitizeAmount } from "../../lib/sanitize"
import { useSearchParams } from "react-router-dom"
import { useAuth } from "../../contexts/AuthContext"
import { useLanguage } from "../../contexts/LanguageContext"
import useIsMobile from "../../lib/useIsMobile"
import toast from "react-hot-toast"
import DarajaPayment from "../shared/DarajaPayment"

const CATEGORIES = [
  { key:"shop_standard", label:"Shop Standard", icon:"marketplace", desc:"You bring your car to the shop", color:"#378add", bg:"#eff6ff", border:"#bfdbfe" },
  { key:"shop_premium", label:"Shop Premium", icon:"home", desc:"Mechanic comes to your home", color:"#8b5cf6", bg:"#faf5ff", border:"#e9d5ff" },
]

export default function CustomerServices() {
  const isMobile = useIsMobile()
  const [searchParams] = useSearchParams()
  const { user, profile } = useAuth()
  const { t } = useLanguage()
  const [services, setServices] = useState([])
  const [bundles, setBundles] = useState([])
  const [providers, setProviders] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeCategory, setActiveCategory] = useState("all")
  const [search, setSearch] = useState("")
  const [booking, setBooking] = useState(null)
  const [dateAvailability, setDateAvailability] = useState(null)
    const [bookForm, setBookForm] = useState({ date:"", time:"", notes:"", payment_method:"mpesa", is_concierge:false, concierge_location:"", problem_description:"", parts_needed:false, parts_description:"" })
  const [bookingLoading, setBookingLoading] = useState(false)
  const [customerLocation, setCustomerLocation] = useState({ lat:null, lng:null, address:"" })
  const [detectingLocation, setDetectingLocation] = useState(false)
  const [pendingBooking, setPendingBooking] = useState(null)
  const [showPayment, setShowPayment] = useState(false)
  const [voucherCode, setVoucherCode] = useState("")
  const [voucherData, setVoucherData] = useState(null)
  const [voucherLoading, setVoucherLoading] = useState(false)
  const [promoCode, setPromoCode] = useState("")
  const [promoData, setPromoData] = useState(null)
  const [promoLoading, setPromoLoading] = useState(false)
  const [vehicles, setVehicles] = useState([])
  const [selectedVehicle, setSelectedVehicle] = useState("")
  const [bulkMode, setBulkMode] = useState(false)
  const [bulkVehicles, setBulkVehicles] = useState([])
  const [conciergeMultiplier, setConciergeMultiplier] = useState(1.15)
  const [transportAllowance, setTransportAllowance] = useState(200)
  const [goServicePlatformRate, setGoServicePlatformRate] = useState(0.15)

  useEffect(() => { if (user) load() }, [user])
  useEffect(() => {
    supabase.from("app_settings").select("value").eq("key","concierge_surcharge_rate").maybeSingle()
      .then(({ data }) => { if (data?.value) setConciergeMultiplier(1 + Number(data.value)/100) })
    supabase.from("app_settings").select("value").eq("key","driver_transport_allowance").maybeSingle()
      .then(({ data }) => { if (data?.value) setTransportAllowance(Number(data.value)) })
    supabase.from("app_settings").select("value").eq("key","go_service_provider_rate").maybeSingle()
      .then(({ data }) => { if (data?.value) setGoServicePlatformRate(1 - Number(data.value)/100) })
  }, [])

  useEffect(() => {
    const serviceId = searchParams.get("service")
    if (!serviceId || services.length === 0) return
    const found = services.find(s => s.id === serviceId)
    if (found) {
      setBooking(found)
      setBookForm({ date:"", time:"", notes:"", payment_method:"mpesa", is_concierge:false })
    } else {
      supabase.from("services").select("*").eq("id", serviceId).single()
        .then(({ data }) => { if (data) { setBooking(data); setBookForm({ date:"", time:"", notes:"", payment_method:"mpesa", is_concierge:false }) } })
    }
  }, [searchParams, services])

  async function load() {
    const [{ data: svcs }, { data: provs }, { data: vehs }, { data: bds }] = await Promise.all([
      supabase.from("services").select("*").eq("is_active", true).neq("category", "go_service").order("created_at", { ascending:false }),
      supabase.from("profiles").select("id,first_name,last_name,business_name,city,latitude,longitude,is_verified").eq("role","provider").eq("is_active",true),
      supabase.from("vehicles").select("*").eq("user_id", user.id),
      supabase.from("service_bundles").select("*").eq("is_active", true).order("created_at", { ascending:false }),
    ])
    setServices(svcs||[])
    setProviders(provs||[])
    setVehicles(vehs||[])
    setBundles(bds||[])
    setLoading(false)
  }

  async function checkDateAvailability(date, providerId) {
    if (!providerId || !date) return
    try {
      const dow = new Date(date + "T00:00:00").getDay()
      const [{ data: avail }, { data: existingBookings }, { data: hours }, { data: closure }] = await Promise.all([
        supabase.from("provider_availability").select("*").eq("provider_id", providerId).eq("date", date).maybeSingle(),
        supabase.from("bookings").select("id").eq("provider_id", providerId).eq("booking_date", date).neq("status", "cancelled"),
        supabase.from("business_hours").select("is_open").eq("provider_id", providerId).eq("day_of_week", dow).maybeSingle(),
        supabase.from("business_closures").select("reason").eq("provider_id", providerId).eq("closure_date", date).maybeSingle()
      ])
      if (closure) {
        setDateAvailability({ available: false, message: closure.reason ? "Closed: " + closure.reason : "Provider is closed on this date" })
        return
      }
      if (hours && hours.is_open === false) {
        setDateAvailability({ available: false, message: "Provider is closed on this day of the week" })
        return
      }
      if (avail?.is_blocked) {
        setDateAvailability({ available: false, message: avail.block_reason || "Provider unavailable on this date" })
        return
      }
      const bookedCount = existingBookings?.length || 0
      const maxBookings = avail?.max_bookings ?? null
      if (maxBookings != null && bookedCount >= maxBookings) {
        setDateAvailability({ available: false, message: "Provider fully booked on this date" })
        return
      }
      const slotsLeft = maxBookings != null ? maxBookings - bookedCount : null
      setDateAvailability({ available: true, message: slotsLeft != null ? slotsLeft + " slot" + (slotsLeft !== 1 ? "s" : "") + " available" : "Available" })
    } catch(e) {
      setDateAvailability(null)
    }
  }
  async function validateVoucher() {
    if (!voucherCode.trim()) return
    setVoucherLoading(true)
    try {
      const { data, error } = await supabase.from("service_vouchers")
        .select("*")
        .eq("voucher_code", voucherCode.trim().toUpperCase())
        .eq("customer_id", user.id)
        .eq("is_used", false)
        .gte("expires_at", new Date().toISOString())
        .single()
      if (error || !data) {
        toast.error("Invalid or expired voucher code")
        setVoucherData(null)
      } else {
        setVoucherData({ ...data, value: data.amount })
        toast.success(`Voucher applied — KES ${Number(data.amount).toLocaleString()} discount!`)
      }
    } catch(err) {
      toast.error("Could not validate voucher")
    } finally {
      setVoucherLoading(false)
    }
  }

  async function validatePromo(amount) {
    if (!promoCode.trim()) return
    setPromoLoading(true)
    try {
      const { data, error } = await supabase.rpc("validate_promo_code", {
        p_code: promoCode.trim().toUpperCase(),
        p_amount: amount,
      })
      if (error || !data?.valid) {
        toast.error(data?.error || "Invalid promo code")
        setPromoData(null)
      } else {
        setPromoData({ ...data, code: promoCode.trim().toUpperCase() })
        toast.success(`Promo applied — KES ${Number(data.discount).toLocaleString()} off!`)
      }
    } catch(err) {
      toast.error("Could not validate promo code")
    } finally {
      setPromoLoading(false)
    }
  }
  async function bookBundle(e) {
    e.preventDefault()
    if (!booking || !booking.is_bundle) return
    setBookingLoading(true)
    try {
      const platformRate = Number(booking.platform_commission_rate) || 0.10
      const providerRate = 1 - platformRate
      const baseAmount = Number(booking.price)
      const platformAmount = baseAmount * platformRate
      const providerAmount = baseAmount * providerRate
      const voucherDiscount = voucherData?Number(voucherData.value):0
      const promoDiscount = promoData?Number(promoData.discount):0
      const finalAmount = Math.max(0, baseAmount - voucherDiscount - promoDiscount)

      // Validate amount against the bundle's real price in the DB (a bundle, not a
      // regular service, so this checks service_bundles.bundle_price via the bundle's own id)
    const { data: svcCheck } = await supabase.from("service_bundles").select("bundle_price").eq("id", booking.id).maybeSingle()
    const validatedAmount = svcCheck ? sanitizeAmount(svcCheck.bundle_price) : sanitizeAmount(baseAmount)
    if (validatedAmount <= 0 || validatedAmount > 500000) {
      toast.error("Invalid service amount")
      setLoading(false)
      return
    }
    const { data, error } = await supabase.from("bookings").insert({
        customer_id: user.id,
        provider_id: booking.provider_id,
        bundle_id: booking.bundle_id,
        service_id: booking.service_ids?.[0] || null,
        service_name: booking.name,
        service_category: "bundle",
        booking_date: bookForm.date,
        booking_time: bookForm.time,
        total_amount: validatedAmount,
        platform_commission: platformAmount,
        provider_earnings: providerAmount,
        platform_commission_rate: platformRate,
        provider_commission_rate: providerRate,
        payment_method: bookForm.payment_method,
        payment_status: "pending",
        status: "pending",
        notes: bookForm.notes,
        vehicle_id: selectedVehicle||null,
      }).select("id")

      if (error) throw error

      if (promoData?.promo_id) {
        await supabase.rpc("increment_promo_usage", { p_promo_id: promoData.promo_id })
      }

      if (voucherData?.id && data?.[0]?.id) {
        await supabase.from("service_vouchers").update({ is_used: true, used_at: new Date().toISOString(), used_on_booking_id: data[0].id }).eq("id", voucherData.id)
      }

      if (bookForm.payment_method !== "cash" && data?.[0]?.id) {
        setPendingBooking({ id: data[0].id, amount: finalAmount })
        setShowPayment(true)
        setBooking(null)
      } else {
        toast.success("Bundle booked! 🎉")
        setBooking(null)
      }
      setBookForm({ date:"", time:"", notes:"", payment_method:"mpesa", is_concierge:false, problem_description:"", parts_needed:false, parts_description:"" })
      setVoucherData(null)
      setVoucherCode("")
      setPromoData(null)
      setPromoCode("")
    } catch(err) {
      toast.error(err.message)
    } finally {
      setBookingLoading(false)
    }
  }
  async function detectCustomerLocation() {
    setDetectingLocation(true)
    try {
      const { getCurrentPosition } = await import("../../lib/geolocation")
      const pos = await getCurrentPosition()
      const res = await fetch("https://nominatim.openstreetmap.org/reverse?lat=" + pos.latitude + "&lon=" + pos.longitude + "&format=json")
      const geo = await res.json()
      const address = geo.display_name || (pos.latitude.toFixed(4) + ", " + pos.longitude.toFixed(4))
      setCustomerLocation({ lat:pos.latitude, lng:pos.longitude, address })
      toast.success("Location detected!")
    } catch(e) { toast.error("Could not detect location") }
    finally { setDetectingLocation(false) }
  }

  async function bookService(e) {
    e.preventDefault()
    if (!booking) return
    setBookingLoading(true)
    try {
      const cat = CATEGORIES.find(c=>c.key===booking.category)||CATEGORIES[0]
      const commissionRates = { shop_standard:0.10, shop_premium:0.20, go_service:goServicePlatformRate } // go_service reads the real, admin-editable go_service_provider_rate setting - kept in sync with CustomerGoService.jsx instead of a separate hardcoded value
      const platformRate = booking.platform_commission_rate!=null ? Number(booking.platform_commission_rate) : (commissionRates[booking.category]||0.10)
      const providerRate = 1 - platformRate
      const servicePriceOnly = Number(booking.price)
      const voucherDiscount = voucherData?Number(voucherData.value):0
      const promoDiscount = promoData?Number(promoData.discount):0
      const servicePriceAfterDiscount = Math.max(0, servicePriceOnly - voucherDiscount - promoDiscount)
      const conciergeSurchargeAmount = bookForm.is_concierge ? Math.max(10, servicePriceAfterDiscount * (conciergeMultiplier - 1)) : 0 // KES 10 minimum floor - confirmed via real testing that B2C payouts below this can silently fail to arrive despite Safaricom accepting the request
      const transportAllowanceAmount = bookForm.is_concierge ? transportAllowance : 0
      const finalAmount = servicePriceAfterDiscount + conciergeSurchargeAmount + transportAllowanceAmount
      const platformAmount = servicePriceAfterDiscount * platformRate
      const providerAmount = servicePriceAfterDiscount * providerRate
      const bookingPayload = {
        customer_id: user.id,
        provider_id: booking.provider_id,
        service_id: booking.id,
        service_name: booking.name,
        service_category: booking.category,
        booking_date: bookForm.date,
        booking_time: bookForm.time,
        total_amount: finalAmount,
        platform_commission: platformAmount,
        provider_earnings: providerAmount,
        platform_commission_rate: platformRate,
        provider_commission_rate: providerRate,
        payment_method: bookForm.payment_method,
        payment_status: "pending",
        status: "pending",
        notes: bookForm.notes,
        problem_description: bookForm.problem_description,
        parts_needed: bookForm.parts_needed||false,
        parts_description: bookForm.parts_description||"",
        is_concierge: bookForm.is_concierge||false,
        transport_allowance: bookForm.is_concierge ? transportAllowance : 0,
        concierge_pickup_location: bookForm.concierge_location||null,
        concierge_expires_at: bookForm.is_concierge ? new Date(Date.now()+30*60*1000).toISOString() : null,
        concierge_surcharge: conciergeSurchargeAmount,
        promo_code: promoData?.code || null,
        customer_location_lat: customerLocation.lat||null,
        customer_location_lng: customerLocation.lng||null,
        customer_location_address: customerLocation.address||null,
      }

      if (bulkMode && bulkVehicles.length>0) {
        const rows = bulkVehicles.map(vid => ({ ...bookingPayload, vehicle_id: vid }))
        const { data: bulkData, error: bulkError } = await supabase.from("bookings").insert(rows).select("id")
        if (bulkError) throw bulkError

        if (promoData?.promo_id) {
          await supabase.rpc("increment_promo_usage", { p_promo_id: promoData.promo_id })
        }

        if (voucherData?.id && bulkData?.[0]?.id) {
          await supabase.from("service_vouchers").update({ is_used: true, used_at: new Date().toISOString(), used_on_booking_id: bulkData[0].id }).eq("id", voucherData.id)
        }

        toast.success(`${bulkVehicles.length} bookings created for your vehicles!`)
        setBooking(null)
        setBulkMode(false)
        setBulkVehicles([])
      } else {
        const { data, error } = await supabase.from("bookings").insert({ ...bookingPayload, vehicle_id: selectedVehicle||null }).select("id")
        if (error) throw error

        if (promoData?.promo_id) {
          await supabase.rpc("increment_promo_usage", { p_promo_id: promoData.promo_id })
        }

        if (voucherData?.id && data?.[0]?.id) {
          await supabase.from("service_vouchers").update({ is_used: true, used_at: new Date().toISOString(), used_on_booking_id: data[0].id }).eq("id", voucherData.id)
        }

        // Start proximity-based driver matching for concierge bookings
        if (bookForm.is_concierge && data?.[0]?.id) {
          fetch("https://gcnefnqtjxtqbhynyoxe.supabase.co/functions/v1/assign-concierge-driver", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdjbmVmbnF0anh0cWJoeW55b3hlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk2MDg0MzIsImV4cCI6MjA5NTE4NDQzMn0.Ybyce3psBj2I-hdoF95H5UAklr6hsgQi-mciI9uMIgc"
            },
            body: JSON.stringify({ booking_id: data[0].id })
          }).catch(e => console.warn("Concierge matching error:", e.message))
        }

        if (bookForm.payment_method !== "cash" && data?.[0]?.id) {
          setPendingBooking({ id: data[0].id, amount: finalAmount })
          setShowPayment(true)
          setBooking(null)
        } else {
          toast.success("Booking submitted!")
          setBooking(null)
        }
      }
      setBookForm({ date:"", time:"", notes:"", payment_method:"mpesa", is_concierge:false, problem_description:"", parts_needed:false, parts_description:"" })
    } catch(err) {
      toast.error(err.message)
    } finally {
      setBookingLoading(false)
    }
  }

  const filtered = services.filter(s => {
    const matchCat = activeCategory==="all" || s.category===activeCategory
    const matchSearch = s.name.toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  const inp = { width:"100%", background:"#ffffff", border:"1px solid #e5e5e5", borderRadius:8, padding:"11px 12px", color:"#000000", fontSize:13, outline:"none", fontFamily:"'DM Sans',sans-serif" }
  const lbl = { fontSize:11, color:"#666", textTransform:"uppercase", letterSpacing:"0.05em", display:"block", marginBottom:4 }

  return (
    <div>
      {/* Category cards */}
      <div style={{ display:"grid", gridTemplateColumns:isMobile?"1fr":"repeat(3,1fr)", gap:10, marginBottom:"1.5rem" }}>
        {CATEGORIES.map(c=>(
          <div key={c.key}
            onClick={()=>setActiveCategory(activeCategory===c.key?"all":c.key)}
            style={{ background:activeCategory===c.key?c.bg:"#f5f5f5", border:`1px solid ${activeCategory===c.key?c.color:"#e5e5e5"}`, borderRadius:12, padding:"1rem", cursor:"pointer", transition:"all 0.15s" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
              <span style={{ display:"flex", alignItems:"center", justifyContent:"center" }}>
              {c.icon==="marketplace"?<MarketplaceIcon size={22} color={activeCategory===c.key?"#fff":"#e6821e"}/>:
               c.icon==="home"?<HomeIcon size={22} color={activeCategory===c.key?"#fff":"#8b5cf6"}/>:
               c.icon==="emergency"?<GOServiceIcon size={22} color={activeCategory===c.key?"#fff":"#e24b4a"}/>:
               <ServicesIcon size={22} color="currentColor"/>}
            </span>
              <div style={{ fontFamily:"Syne", fontSize:14, fontWeight:800, color:activeCategory===c.key?c.color:"#000000" }}>{c.label}</div>
            </div>
            <div style={{ fontSize:11, color:"#666" }}>{c.desc}</div>
            <div style={{ fontSize:10, color:c.color, marginTop:4, fontWeight:600 }}>
              {services.filter(s=>s.category===c.key).length} available
            </div>
          </div>
        ))}
      </div>

      {/* Search */}
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search services..."
        style={{ ...inp, marginBottom:"1rem" }}/>

      {/* Filter tabs */}
      <div style={{ display:"flex", gap:6, marginBottom:"1rem", flexWrap:"wrap" }}>
        {["all",...CATEGORIES.map(c=>c.key)].map(k=>(
          <button key={k} onClick={()=>setActiveCategory(k)}
            style={{ padding:"6px 12px", borderRadius:7, border:"none", fontSize:11, cursor:"pointer", background:activeCategory===k?"#e6821e":"#f0f0f0", color:activeCategory===k?"#fff":"#555", fontFamily:"'DM Sans',sans-serif" }}>
            {k==="all"?"All services":CATEGORIES.find(c=>c.key===k)?.label}
          </button>
        ))}
      </div>

      {bundles.length>0&&(
        <div style={{ marginBottom:"1.5rem" }}>
          <div style={{ fontFamily:"Syne", fontSize:14, fontWeight:800, marginBottom:8, color:"#e6821e" }}>📦 Bundle Deals</div>
          {bundles.map(b=>{
            const savings = Number(b.original_price) - Number(b.bundle_price)
            const savingsPct = Math.round((savings / Number(b.original_price)) * 100)
            const provider = providers.find(p=>p.id===b.provider_id)
            return (
              <div key={b.id} style={{ background:"#fff8f0", border:"1px solid #e6821e40", borderRadius:12, padding:isMobile?"0.9rem":"1.1rem", marginBottom:10 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:10 }}>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6, flexWrap:"wrap" }}>
                      <span style={{ fontSize:18 }}>📦</span>
                      <div style={{ fontFamily:"Syne", fontSize:isMobile?14:15, fontWeight:800, color:"#000000" }}>{b.name}</div>
                      <span style={{ fontSize:10, padding:"2px 8px", borderRadius:10, background:"#f0fdf4", color:"#1d9e75" }}>Save {savingsPct}%</span>
                    </div>
                    {b.description&&<div style={{ fontSize:12, color:"#666", marginBottom:6, lineHeight:1.5 }}>{b.description}</div>}
                    <div style={{ display:"flex", gap:12, flexWrap:"wrap", alignItems:"center" }}>
                      <span style={{ fontSize:12, color:"#888", textDecoration:"line-through" }}>KES {Number(b.original_price).toLocaleString()}</span>
                      <span style={{ fontFamily:"Syne", fontSize:15, fontWeight:800, color:"#e6821e" }}>KES {Number(b.bundle_price).toLocaleString()}</span>
                      {provider&&<span style={{ fontSize:11, color:"#777777", display:"flex", alignItems:"center", gap:3 }}><MarketplaceIcon size={11} color="#777777"/> {provider.business_name||`${provider.first_name} ${provider.last_name}`}{provider.city?` · ${provider.city}`:""}</span>}
                    </div>
                  </div>
                  <button onClick={()=>{ setBooking({ id:b.id, name:b.name, price:b.bundle_price, provider_id:b.provider_id, category:"shop_standard", is_bundle:true, bundle_id:b.id, service_ids:b.service_ids, platform_commission_rate:b.platform_commission_rate }); setBookForm({ date:"", time:"", notes:"", payment_method:"mpesa", is_concierge:false }) }}
                    style={{ background:"#e6821e", border:"none", borderRadius:9, color:"#fff", fontFamily:"Syne,sans-serif", fontSize:12, fontWeight:700, padding:"9px 16px", cursor:"pointer", flexShrink:0 }}>
                    Book bundle
                  </button>
                </div>
                {booking?.id===b.id&&booking?.is_bundle&&(
                  <div style={{ marginTop:"1rem", paddingTop:"1rem", borderTop:"1px solid #e6821e40" }}>
                    <div style={{ fontFamily:"Syne", fontSize:13, fontWeight:700, marginBottom:"0.75rem", color:"#000000" }}>Book — {b.name}</div>
                    <form onSubmit={bookBundle}>
                      <div style={{ display:"grid", gridTemplateColumns:isMobile?"1fr":"1fr 1fr", gap:10, marginBottom:10 }}>
                        <div>
                          <label style={lbl}>Date</label>
                          <input type="date" value={bookForm.date} onChange={e=>{ setBookForm(f=>({...f,date:e.target.value})); setDateAvailability(null); if(e.target.value) checkDateAvailability(e.target.value, booking?.provider_id) }} required min={new Date().toISOString().split("T")[0]} style={inp}/>
                    {dateAvailability&&<div style={{ fontSize:11, marginTop:4, color:dateAvailability.available?"#1d9e75":"#e24b4a" }}>{dateAvailability.available?"✓ ":"✗ "}{dateAvailability.message}</div>}
                        </div>
                        <div>
                          <label style={lbl}>Time</label>
                          <select value={bookForm.time} onChange={e=>setBookForm(f=>({...f,time:e.target.value}))} required style={inp}>
                            <option value="">Select time</option>
                            {["07:00","08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"].map(t=><option key={t} value={t}>{t}</option>)}
                          </select>
                        </div>
                      </div>

                      {vehicles.length>0&&(
                        <div style={{ marginBottom:10 }}>
                          <label style={lbl}>Select vehicle (optional)</label>
                          <select value={selectedVehicle} onChange={e=>setSelectedVehicle(e.target.value)} style={inp}>
                            <option value="">Select a vehicle</option>
                            {vehicles.map(v=><option key={v.id} value={v.id}>{v.make} {v.model} {v.year} — {v.license_plate}</option>)}
                          </select>
                        </div>
                      )}

                      <div style={{ marginBottom:10 }}>
                        <label style={lbl}>Payment method</label>
                        <select value={bookForm.payment_method} onChange={e=>setBookForm(f=>({...f,payment_method:e.target.value}))} style={inp}>
                          <option value="mpesa">M-Pesa</option>
                          
                          </select>
                      </div>

                      <div style={{ marginBottom:14 }}>
                        <label style={lbl}>Additional notes</label>
                        <textarea value={bookForm.notes} onChange={e=>setBookForm(f=>({...f,notes:e.target.value}))} placeholder="Any special instructions..." style={{ ...inp, resize:"vertical", minHeight:60 }}/>
                      </div>

                      <div style={{ marginBottom:14 }}>
                        <label style={lbl}>Voucher code (optional)</label>
                        <div style={{ display:"flex", gap:6 }}>
                          <input value={voucherCode} onChange={e=>setVoucherCode(e.target.value.toUpperCase())}
                            placeholder="CCC-XXXX-XXXX-XXXX"
                            style={{ ...inp, flex:1, marginBottom:0 }}/>
                          <button type="button" onClick={validateVoucher} disabled={voucherLoading||!voucherCode.trim()}
                            style={{ background:"#1d9e75", border:"none", borderRadius:8, color:"#fff", fontSize:12, padding:"0 14px", cursor:"pointer", flexShrink:0 }}>
                            {voucherLoading?"...":"Apply"}
                          </button>
                        </div>
                        {voucherData&&(
                          <div style={{ marginTop:6, background:"#f0fff8", border:"1px solid #bbf7d0", borderRadius:8, padding:"0.5rem 0.75rem", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                            <div style={{ fontSize:11, color:"#1d9e75" }}>✅ Voucher applied — KES {Number(voucherData.value).toLocaleString()} off</div>
                            <button type="button" onClick={()=>{ setVoucherData(null); setVoucherCode("") }} style={{ background:"none", border:"none", color:"#e24b4a", cursor:"pointer", fontSize:12 }}>×</button>
                          </div>
                        )}
                      </div>

                      <div style={{ marginBottom:14 }}>
                        <label style={lbl}>Promo code (optional)</label>
                        <div style={{ display:"flex", gap:6 }}>
                          <input value={promoCode} onChange={e=>setPromoCode(e.target.value.toUpperCase())}
                            placeholder="SAVE10"
                            style={{ ...inp, flex:1, marginBottom:0 }}/>
                          <button type="button" onClick={()=>validatePromo(Number(b.bundle_price))} disabled={promoLoading||!promoCode.trim()}
                            style={{ background:"#e6821e", border:"none", borderRadius:8, color:"#fff", fontSize:12, padding:"0 14px", cursor:"pointer", flexShrink:0 }}>
                            {promoLoading?"...":"Apply"}
                          </button>
                        </div>
                        {promoData&&(
                          <div style={{ marginTop:6, background:"#fff8f0", border:"1px solid #e6821e40", borderRadius:8, padding:"0.5rem 0.75rem", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                            <div style={{ fontSize:11, color:"#e6821e" }}>✅ Promo {promoData.code} applied — KES {Number(promoData.discount).toLocaleString()} off</div>
                            <button type="button" onClick={()=>{ setPromoData(null); setPromoCode("") }} style={{ background:"none", border:"none", color:"#e24b4a", cursor:"pointer", fontSize:12 }}>×</button>
                          </div>
                        )}
                      </div>

                      <div style={{ background:"#ffffff", borderRadius:8, padding:"0.75rem", marginBottom:14 }}>
                        <div style={{ fontSize:11, color:"#777777", marginBottom:4 }}>Booking summary</div>
                        <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#555555", marginBottom:2 }}>
                          <span>{b.name}</span><span>KES {Number(b.bundle_price).toLocaleString()}</span>
                        </div>
                        <div style={{ height:1, background:"#f0f0f0", margin:"6px 0" }}/>
                        {voucherData&&(
                          <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#1d9e75", marginBottom:2 }}>
                            <span>Voucher discount</span><span>- KES {Number(voucherData.value).toLocaleString()}</span>
                          </div>
                        )}
                        {promoData&&(
                          <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#e6821e", marginBottom:2 }}>
                            <span>Promo discount</span><span>- KES {Number(promoData.discount).toLocaleString()}</span>
                          </div>
                        )}
                        <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, color:"#e6821e", fontWeight:700 }}>
                          <span>Total</span>
                          <span>KES {Math.max(0,Number(b.bundle_price)-(voucherData?Number(voucherData.value):0)-(promoData?Number(promoData.discount):0)).toFixed(0)}</span>
                        </div>
                      </div>

                      <div style={{ display:"flex", gap:8 }}>
                        <button type="submit" disabled={bookingLoading}
                          style={{ background:bookingLoading?"#ccc":"#e6821e", border:"none", borderRadius:9, color:"#fff", fontFamily:"Syne,sans-serif", fontSize:13, fontWeight:700, padding:"11px 24px", cursor:bookingLoading?"not-allowed":"pointer" }}>
                          {bookingLoading?"Booking...":"Confirm booking"}
                        </button>
                        <button type="button" onClick={()=>setBooking(null)}
                          style={{ background:"none", border:"1px solid #dddddd", borderRadius:9, color:"#666", fontSize:13, padding:"11px 16px", cursor:"pointer", fontFamily:"'DM Sans',sans-serif" }}>
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {loading&&<div style={{ color:"#777777", fontSize:13 }}>Loading services...</div>}
      {!loading&&filtered.length===0&&<div style={{ color:"#888888", fontSize:13, textAlign:"center", padding:"2rem" }}>No services found</div>}

      {filtered.map(s=>{
        const cat = CATEGORIES.find(c=>c.key===s.category)||CATEGORIES[0]
        const provider = providers.find(p=>p.id===s.provider_id)
        return (
          <div key={s.id} style={{ background:"#ffffff", border:`1px solid ${cat.border}`, borderRadius:12, padding:isMobile?"0.9rem":"1.1rem", marginBottom:10 }}>
            {s.photos?.length>0 ? (
              <div style={{ marginBottom:"0.875rem", borderRadius:10, overflow:"hidden", position:"relative" }}>
                <img src={s.photos[0]} alt={s.name} style={{ width:"100%", height:160, objectFit:"cover", display:"block" }}/>
                {s.photos.length>1&&<div style={{ position:"absolute", bottom:6, right:6, background:"rgba(0,0,0,0.55)", borderRadius:8, padding:"2px 8px", fontSize:10, color:"#fff" }}>📷 {s.photos.length}</div>}
              </div>
            ) : (
              <div style={{ marginBottom:"0.875rem", borderRadius:10, height:80, background:cat.bg, display:"flex", alignItems:"center", justifyContent:"center" }}>
                {cat.icon==="marketplace"?<MarketplaceIcon size={36} color={cat.color}/>:
                 cat.icon==="home"?<HomeIcon size={36} color={cat.color}/>:
                 cat.icon==="emergency"?<GOServiceIcon size={36} color="#e24b4a"/>:
                 cat.icon==="discover"?<DiscoverIcon size={36} color={cat.color}/>:
                 <ServicesIcon size={36} color={cat.color}/>}
              </div>
            )}
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:10 }}>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6, flexWrap:"wrap" }}>
                  <span style={{ display:"flex" }}>
              {cat.icon==="marketplace"?<MarketplaceIcon size={18} color="currentColor"/>:
               cat.icon==="home"?<HomeIcon size={18} color="currentColor"/>:
               cat.icon==="emergency"?<GOServiceIcon size={18} color="currentColor"/>:
               <ServicesIcon size={18} color="currentColor"/>}
            </span>
                  <div style={{ fontFamily:"Syne", fontSize:isMobile?14:15, fontWeight:800, color:"#000000" }}>{s.name}</div>
                  <span style={{ fontSize:10, padding:"2px 8px", borderRadius:10, background:cat.bg, color:cat.color, border:`1px solid ${cat.border}` }}>{cat.label}</span>
                </div>
                {s.description&&<div style={{ fontSize:12, color:"#666", marginBottom:6, lineHeight:1.5 }}>{s.description.length>120?s.description.slice(0,120)+"...":s.description}</div>}
                <div style={{ display:"flex", gap:12, flexWrap:"wrap", alignItems:"center" }}>
                  <span style={{ fontFamily:"Syne", fontSize:15, fontWeight:800, color:"#e6821e" }}>KES {Number(s.price)>=1?Number(s.price).toLocaleString():Number(s.price*100).toLocaleString()}</span>
                  <span style={{ fontSize:11, color:"#777777" }}>⏱ {s.duration_minutes||60} min</span>
                  {provider&&<span style={{ fontSize:11, color:"#777777", display:"flex", alignItems:"center", gap:3 }}><MarketplaceIcon size={11} color="#777777"/> {provider.business_name||`${provider.first_name} ${provider.last_name}`}{provider.city?` · ${provider.city}`:""}</span>}
                  {provider?.is_verified&&<span style={{ fontSize:10, color:"#1d9e75" }}>✓ Verified</span>}
                </div>
              </div>
              <button onClick={()=>{ if (s.category==="go_service") { window.location.href = "/dashboard/emergency"; return } setBooking(s); setBookForm({ date:"", time:"", notes:"", payment_method:"mpesa", is_concierge:false }) }}
                style={{ background:"#e6821e", border:"none", borderRadius:9, color:"#fff", fontFamily:"Syne,sans-serif", fontSize:12, fontWeight:700, padding:"9px 16px", cursor:"pointer", flexShrink:0 }}>
                Book
              </button>
            </div>

            {booking?.id===s.id&&(
              <div style={{ marginTop:"1rem", paddingTop:"1rem", borderTop:`1px solid ${cat.border}` }}>
                <div style={{ fontFamily:"Syne", fontSize:13, fontWeight:700, marginBottom:"0.75rem", color:"#000000" }}>Book — {s.name}</div>

                {s.category==="go_service"&&(
                  <div style={{ background:"#fff5f5", border:"1px solid #ffd5d5", borderRadius:8, padding:"0.75rem", marginBottom:12 }}>
                    <div style={{ fontSize:12, color:"#e24b4a", fontWeight:600, marginBottom:2, display:"flex", alignItems:"center", gap:4 }}><GOServiceIcon size={12} color="#e24b4a"/> Emergency GO Service</div>
                    <div style={{ fontSize:11, color:"#666" }}>A mechanic will be dispatched to your location. Online payment required. Provider has 15 minutes to accept.</div>
                  </div>
                )}

                {s.category==="shop_premium"&&(
                  <div style={{ background:"#faf5ff", border:"1px solid #e9d5ff", borderRadius:8, padding:"0.75rem", marginBottom:12 }}>
                    <div style={{ fontSize:12, color:"#8b5cf6", fontWeight:600, marginBottom:2, display:"flex", alignItems:"center", gap:4 }}><HomeIcon size={12} color="#8b5cf6"/> Premium Home Service</div>
                    <div style={{ fontSize:11, color:"#666" }}>A mechanic will come to your home or office. Please provide your address in the notes.</div>
                  </div>
                )}

                <form onSubmit={bookService}>
                  <div style={{ display:"grid", gridTemplateColumns:isMobile?"1fr":"1fr 1fr", gap:10, marginBottom:10 }}>
                    <div>
                      <label style={lbl}>Date</label>
                      <input type="date" value={bookForm.date} onChange={e=>{ setBookForm(f=>({...f,date:e.target.value})); setDateAvailability(null); if(e.target.value) checkDateAvailability(e.target.value, booking?.provider_id) }} required min={new Date().toISOString().split("T")[0]} style={inp}/>
                    {dateAvailability&&<div style={{ fontSize:11, marginTop:4, color:dateAvailability.available?"#1d9e75":"#e24b4a" }}>{dateAvailability.available?"✓ ":"✗ "}{dateAvailability.message}</div>}
                    </div>
                    <div>
                      <label style={lbl}>Time</label>
                      <select value={bookForm.time} onChange={e=>setBookForm(f=>({...f,time:e.target.value}))} required style={inp}>
                        <option value="">Select time</option>
                        {["07:00","08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00"].map(t=><option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                  </div>

                  {vehicles.length>0&&(
                    <div style={{ marginBottom:10 }}>
                      <label style={lbl}>Select vehicle (optional)</label>
                      {vehicles.length>1&&(
                        <label style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8, cursor:"pointer" }}>
                          <input type="checkbox" checked={bulkMode} onChange={e=>{ setBulkMode(e.target.checked); setBulkVehicles([]); setSelectedVehicle("") }} style={{ accentColor:"#e6821e" }}/>
                          <span style={{ fontSize:12, color:"#666" }}>Book this service for multiple vehicles</span>
                        </label>
                      )}
                      {!bulkMode&&(
                        <select value={selectedVehicle} onChange={e=>setSelectedVehicle(e.target.value)} style={inp}>
                          <option value="">Select a vehicle</option>
                          {vehicles.map(v=><option key={v.id} value={v.id}>{v.make} {v.model} {v.year} — {v.license_plate}</option>)}
                        </select>
                      )}
                      {bulkMode&&(
                        <div style={{ marginBottom:10 }}>
                          {vehicles.map(v=>(
                            <label key={v.id} style={{ display:"flex", alignItems:"center", gap:8, padding:"6px 0", cursor:"pointer", fontSize:13 }}>
                              <input type="checkbox" checked={bulkVehicles.includes(v.id)} onChange={()=>{
                                setBulkVehicles(prev => prev.includes(v.id) ? prev.filter(id=>id!==v.id) : [...prev, v.id])
                              }} style={{ accentColor:"#e6821e" }}/>
                              <span>{v.make} {v.model} {v.year} — {v.license_plate}</span>
                            </label>
                          ))}
                          {bulkVehicles.length>0&&(
                            <div style={{ marginTop:6, fontSize:11, color:"#1d9e75" }}>
                              {bulkVehicles.length} vehicle{bulkVehicles.length!==1?"s":""} selected — {bulkVehicles.length} separate booking{bulkVehicles.length!==1?"s":""} will be created
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ marginBottom:10 }}>
                    <label style={lbl}>Payment method</label>
                    <select value={bookForm.payment_method} onChange={e=>setBookForm(f=>({...f,payment_method:e.target.value}))} style={inp}>
                      <option value="mpesa">M-Pesa</option>
                      
                    </select>
                  </div>

                  <div style={{ marginBottom:14 }}>
                    <div style={{ marginBottom:10 }}>
                    <label style={lbl}>Describe your problem <span style={{ color:"#e24b4a" }}>*</span></label>
                    <textarea value={bookForm.problem_description} onChange={e=>setBookForm(f=>({...f,problem_description:e.target.value}))}
                      placeholder="e.g. My car makes a grinding noise when braking, brake pads may need replacing..."
                      style={{ ...inp, resize:"vertical", minHeight:70 }} required/>
                  </div>
                  {(s.category==="shop_premium"||s.category==="go_service")&&(
                    <label style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10, cursor:"pointer" }}>
                      <input type="checkbox" checked={bookForm.parts_needed} onChange={e=>setBookForm(f=>({...f,parts_needed:e.target.checked}))} style={{ accentColor:"#e6821e" }}/>
                      <span style={{ fontSize:12, color:"#666" }}>I think parts/materials may be needed</span>
                    </label>
                  )}
                  {bookForm.parts_needed&&(
                    <div style={{ marginBottom:10 }}>
                      <label style={lbl}>What parts might be needed?</label>
                      <input style={inp} placeholder="e.g. brake pads, battery, oil filter..." value={bookForm.parts_description} onChange={e=>setBookForm(f=>({...f,parts_description:e.target.value}))}/>
                    </div>
                  )}
                  <label style={lbl}>Additional notes {s.category==="shop_premium"?"(include your address)":""}</label>
                    <textarea value={bookForm.notes} onChange={e=>setBookForm(f=>({...f,notes:e.target.value}))} placeholder={s.category==="shop_premium"?"Your home/office address...":s.category==="go_service"?"Your exact location and emergency details...":"Any special instructions..."} style={{ ...inp, resize:"vertical", minHeight:60 }}/>
                  </div>

                  {s.category!=="go_service"&&(<>
                    <label style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14, cursor:"pointer" }}>
                      <input type="checkbox" checked={bookForm.is_concierge} onChange={e=>setBookForm(f=>({...f,is_concierge:e.target.checked}))} style={{ accentColor:"#e6821e" }}/>
                      <span style={{ fontSize:12, color:"#666" }}>Add concierge driver (pick up & drop off my car) — extra {Math.round((conciergeMultiplier-1)*100)}%</span>
                    </label>
                    {bookForm.is_concierge&&(
                      <div style={{ marginBottom:8 }}>
                        <label style={lbl}>Pickup location (your home/office address) <span style={{ color:"#e24b4a" }}>*</span></label>
                        <div style={{ display:"flex", gap:6 }}>
                          <input value={bookForm.concierge_location} onChange={e=>setBookForm(f=>({...f,concierge_location:e.target.value}))}
                            placeholder="Enter your home or office address..."
                            style={{ ...inp, flex:1, marginBottom:0 }} required/>
                          <button type="button" onClick={async()=>{
                            try {
                              const { getCurrentPosition } = await import("../../lib/geolocation")
                              const pos = await getCurrentPosition()
                              const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${pos.latitude}&lon=${pos.longitude}&format=json`)
                              const data = await res.json()
                              setBookForm(f=>({...f, concierge_location:data.display_name||"Location detected"})); setCustomerLocation({ lat:pos.latitude, lng:pos.longitude, address:data.display_name||"" })
                            } catch(err) { toast.error("Could not detect location") }
                          }} style={{ background:"#e6821e", border:"none", borderRadius:8, color:"#fff", fontSize:11, padding:"0 12px", cursor:"pointer", flexShrink:0 }}>
                            <LocationIcon size={13} color="currentColor"/> Detect
                          </button>
                        </div>
                      </div>
                    )}
                  </>)}

                  <div style={{ marginBottom:14 }}>
                    <label style={lbl}>Voucher code (optional)</label>
                    <div style={{ display:"flex", gap:6 }}>
                      <input value={voucherCode} onChange={e=>setVoucherCode(e.target.value.toUpperCase())}
                        placeholder="CCC-XXXX-XXXX-XXXX"
                        style={{ ...inp, flex:1, marginBottom:0 }}/>
                      <button type="button" onClick={validateVoucher} disabled={voucherLoading||!voucherCode.trim()}
                        style={{ background:"#1d9e75", border:"none", borderRadius:8, color:"#fff", fontSize:12, padding:"0 14px", cursor:"pointer", flexShrink:0 }}>
                        {voucherLoading?"...":"Apply"}
                      </button>
                    </div>
                    {voucherData&&(
                      <div style={{ marginTop:6, background:"#f0fff8", border:"1px solid #bbf7d0", borderRadius:8, padding:"0.5rem 0.75rem", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                        <div style={{ fontSize:11, color:"#1d9e75" }}>✅ Voucher applied — KES {Number(voucherData.value).toLocaleString()} off</div>
                        <button type="button" onClick={()=>{ setVoucherData(null); setVoucherCode("") }} style={{ background:"none", border:"none", color:"#e24b4a", cursor:"pointer", fontSize:12 }}>×</button>
                      </div>
                    )}
                  </div>
                  <div style={{ marginBottom:14 }}>
                    <label style={lbl}>Promo code (optional)</label>
                    <div style={{ display:"flex", gap:6 }}>
                      <input value={promoCode} onChange={e=>setPromoCode(e.target.value.toUpperCase())}
                        placeholder="SAVE10"
                        style={{ ...inp, flex:1, marginBottom:0 }}/>
                      <button type="button" onClick={()=>validatePromo(Number(s.price)*(bookForm.is_concierge?conciergeMultiplier:1))} disabled={promoLoading||!promoCode.trim()}
                        style={{ background:"#e6821e", border:"none", borderRadius:8, color:"#fff", fontSize:12, padding:"0 14px", cursor:"pointer", flexShrink:0 }}>
                        {promoLoading?"...":"Apply"}
                      </button>
                    </div>
                    {promoData&&(
                      <div style={{ marginTop:6, background:"#fff8f0", border:"1px solid #e6821e40", borderRadius:8, padding:"0.5rem 0.75rem", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                        <div style={{ fontSize:11, color:"#e6821e" }}>✅ Promo {promoData.code} applied — KES {Number(promoData.discount).toLocaleString()} off</div>
                        <button type="button" onClick={()=>{ setPromoData(null); setPromoCode("") }} style={{ background:"none", border:"none", color:"#e24b4a", cursor:"pointer", fontSize:12 }}>×</button>
                      </div>
                    )}
                  </div>

                  <div style={{ background:"#ffffff", borderRadius:8, padding:"0.75rem", marginBottom:14 }}>
                    <div style={{ fontSize:11, color:"#777777", marginBottom:4 }}>Booking summary</div>
                    <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#555555", marginBottom:2 }}>
                      <span>{s.name}</span><span>KES {Number(s.price).toLocaleString()}</span>
                    </div>
                    {bookForm.is_concierge&&(
                      <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#555555", marginBottom:2 }}>
                        <span>Concierge fee</span><span>KES {(Number(s.price)*(conciergeMultiplier-1)).toFixed(0)}</span>
                      </div>
                    )}
                    <div style={{ height:1, background:"#f0f0f0", margin:"6px 0" }}/>
                    {voucherData&&(
                      <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#1d9e75", marginBottom:2 }}>
                        <span>Voucher discount</span><span>- KES {Number(voucherData.value).toLocaleString()}</span>
                      </div>
                    )}
                    {promoData&&(
                      <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#e6821e", marginBottom:2 }}>
                        <span>Promo discount</span><span>- KES {Number(promoData.discount).toLocaleString()}</span>
                      </div>
                    )}
                    <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, color:"#e6821e", fontWeight:700 }}>
                      <span>Total</span>
                      <span>KES {Math.max(0,(Number(s.price)*(bookForm.is_concierge?conciergeMultiplier:1))-(voucherData?Number(voucherData.value):0)-(promoData?Number(promoData.discount):0)).toFixed(0)}</span>
                    </div>
                  </div>

                                        {/* Share my location - Fix #20 */}
                      {!bookForm.is_concierge&&(
                        <div style={{ marginBottom:12, background:"#f8f8f8", borderRadius:10, padding:"0.75rem" }}>
                          <div style={{ fontSize:12, fontWeight:700, color:"#555", marginBottom:6, display:"flex", alignItems:"center", gap:4 }}><LocationIcon size={12} color="#555"/> Your location (optional)</div>
                          {customerLocation.lat?(
                            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                              <div style={{ fontSize:11, color:"#1d9e75", flex:1, marginRight:8 }}>✓ {customerLocation.address?.substring(0,60)}...</div>
                              <button type="button" onClick={()=>setCustomerLocation({lat:null,lng:null,address:""})}
                                style={{ background:"none", border:"none", color:"#e24b4a", fontSize:11, cursor:"pointer" }}>Clear</button>
                            </div>
                          ):(
                            <button type="button" onClick={detectCustomerLocation} disabled={detectingLocation}
                              style={{ width:"100%", background:detectingLocation?"#888":"#1d9e75", border:"none", borderRadius:8, color:"#fff", fontSize:12, fontWeight:700, padding:"8px", cursor:"pointer" }}>
                              {detectingLocation?"Detecting...":<><LocationIcon size={13} color="currentColor"/> Share my location with provider</>}
                            </button>
                          )}
                        </div>
                      )}

                      <div style={{ display:"flex", gap:8 }}>
                    <button type="submit" disabled={bookingLoading}
                      style={{ background:bookingLoading?"#ccc":"#e6821e", border:"none", borderRadius:9, color:"#fff", fontFamily:"Syne,sans-serif", fontSize:13, fontWeight:700, padding:"11px 24px", cursor:bookingLoading?"not-allowed":"pointer" }}>
                      {bookingLoading?"Booking...":"Confirm booking"}
                    </button>
                    <button type="button" onClick={()=>setBooking(null)}
                      style={{ background:"none", border:"1px solid #dddddd", borderRadius:9, color:"#666", fontSize:13, padding:"11px 16px", cursor:"pointer", fontFamily:"'DM Sans',sans-serif" }}>
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )
      })}

      {/* M-Pesa Payment Modal */}
      {showPayment&&pendingBooking&&(
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.8)", zIndex:200, display:"flex", alignItems:"center", justifyContent:"center", padding:"1rem" }}>
          <div style={{ width:"100%", maxWidth:420 }}>
            <DarajaPayment
              amount={pendingBooking.amount}
              bookingId={pendingBooking.id}
              customerEmail={user?.email}
              customerPhone={profile?.phone}
              customerName={profile?.first_name+" "+profile?.last_name}
              onSuccess={async ()=>{
              try {
                let bk = null
                if (pendingBooking?.id) {
                  // Update booking payment status
                  await supabase.from("bookings").update({
                    payment_status: "paid",
                    status: "confirmed"
                  }).eq("id", pendingBooking.id)

                  // Fetch booking to get provider_id
                  const { data: bkData } = await supabase.from("bookings")
                    .select("provider_id, service_name, booking_number")
                    .eq("id", pendingBooking.id).single()
                  bk = bkData

                  // Notify provider
                  if (bk?.provider_id) {
                    await supabase.from("notifications").insert({
                      user_id: bk.provider_id,
                      type: "booking",
                      title: "New booking received! 🎉",
                      message: `A customer has booked ${bk.service_name} (#${bk.booking_number}). Payment confirmed.`,
                      data: { booking_id: pendingBooking.id }
                    })
                  }

                  // Notify customer
                  await supabase.from("notifications").insert({
                    user_id: user.id,
                    type: "booking",
                    title: "Booking confirmed! ✅",
                    message: `Your booking #${bk?.booking_number} has been confirmed. The provider will be in touch shortly.`,
                    data: { booking_id: pendingBooking.id }
                  })
                }
                toast.success("Payment successful! Booking confirmed 🎉")
        // Send push notifications
        if(bk?.provider_id) pushNotify.newBooking(bk.provider_id, profile?.first_name||"Customer", bk.service_name)
        pushNotify.bookingConfirmed(user.id, bk?.booking_number, bk?.service_name)
              } catch(e) {
                console.error("onSuccess error:", e)
                toast.success("Payment received! Your booking is being confirmed.")
              }
              setShowPayment(false); setPendingBooking(null)
            }}
              onCancel={async ()=>{ 
              if (pendingBooking?.id) {
                await supabase.from("bookings").delete().eq("id", pendingBooking.id).eq("payment_status","pending")
                toast("Booking cancelled", { icon:"ℹ️" })
              }
              setShowPayment(false); setPendingBooking(null) }}
            />
          </div>
        </div>
      )}
    </div>
  )
}




























