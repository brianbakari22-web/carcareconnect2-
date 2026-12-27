import { useEffect, useState } from "react"
import { MarketplaceIcon, HomeIcon, GOServiceIcon, ServicesIcon, DiscoverIcon, MechanicIcon, CheckIcon, CloseIcon, WalletIcon, ChatIcon, ShieldIcon, WarningIcon, VehicleIcon, ProfileIcon } from "../../lib/cccIcons"
import { supabase } from "../../lib/supabase"
import { pushNotify } from "../../lib/pushNotify"
import { useAuth } from "../../contexts/AuthContext"
import { useLanguage } from "../../contexts/LanguageContext"
import useIsMobile from "../../lib/useIsMobile"
import toast from "react-hot-toast"
import { downloadInvoice } from "../../lib/invoice"
import VehicleConditionReport from "../shared/VehicleConditionReport"
import ProviderPartsManager from "./ProviderPartsManager"

const SC = { pending:"#e6821e", confirmed:"#378add", "in-progress":"#8b5cf6", completed:"#1d9e75", cancelled:"#e24b4a" }
const SB = { pending:"#fff8f0", confirmed:"#eff6ff", "in-progress":"#faf5ff", completed:"#f0fdf4", cancelled:"#fff5f5" }
const CATEGORIES = {
  shop_standard: { label:"Shop Standard", icon:"marketplace", color:"#378add" },
  shop_premium: { label:"Shop Premium", icon:"home", color:"#8b5cf6" },
  go_service: { label:"GO Service", icon:"emergency", color:"#e24b4a" },
}

export default function ProviderBookings() {
  const { user, profile } = useAuth()
  const { t, language } = useLanguage()
  const isMobile = useIsMobile()
  const canAssignMechanic = ["garage","garage_premium","auto_electrician"].includes(profile?.provider_type||"garage")
  const isCarWash = profile?.provider_type === "car_wash"
  const [bookings, setBookings] = useState([])
  const [mechanics, setMechanics] = useState([])
  const [filter, setFilter] = useState("all")
  const [loading, setLoading] = useState(true)
  const [partsRequests, setPartsRequests] = useState([])
  const [expanded, setExpanded] = useState(null)
  const [assigningMechanic, setAssigningMechanic] = useState(null)
  const [showReport, setShowReport] = useState(null)
  const [reportType, setReportType] = useState("pickup")
  const [existingReports, setExistingReports] = useState({})
  const [selectedMechanic, setSelectedMechanic] = useState("")
  const [showParts, setShowParts] = useState(null)
  const [vehicleMap, setVehicleMap] = useState({})
  const [customerMap, setCustomerMap] = useState({})

  useEffect(() => {
    if (!user) return
    load()
    loadPartsRequests()
    const sub = supabase.channel("provider-bookings-live")
      .on("postgres_changes", { event:"INSERT", schema:"public", table:"bookings", filter:`provider_id=eq.${user.id}` }, payload => {
        load()
        toast.success(`New booking: ${payload.new.service_name}`, { duration:8000 })
      })
      .on("postgres_changes", { event:"UPDATE", schema:"public", table:"bookings", filter:`provider_id=eq.${user.id}` }, payload => {
        load()
        const status = payload.new.status
        if (status === "cancelled") toast.error("Booking cancelled by customer")
        else if (status === "confirmed") toast.success("Booking confirmed")
        else if (status === "in-progress") toast("Service started")
        else if (status === "completed") toast.success("Service completed")
        else toast("Booking updated")
      })
      .subscribe()
    return () => supabase.removeChannel(sub)
  }, [user])

  async function loadPartsRequests() {
    const { data } = await supabase.from("mechanic_parts_requests")
      .select("*, mechanics(first_name,last_name,specialization), bookings(id,service_name,booking_date)")
      .eq("provider_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
    setPartsRequests(data||[])
  }

  async function updatePartsStatus(id, status) {
    await supabase.from("mechanic_parts_requests").update({ status }).eq("id", id)
    loadPartsRequests()
    toast.success("Parts request " + status)
  }

  async function load() {
    const [{ data: bks }, { data: mechs }] = await Promise.all([
      supabase.from("bookings").select("*").eq("provider_id", user.id).eq("is_archived", false).order("created_at",{ascending:false}),
      supabase.from("mechanics").select("*").eq("provider_id", user.id).eq("is_active", true).eq("is_available", true),
    ])
    setBookings(bks||[])
    try {
      const vIds = [...new Set((bks||[]).map(x=>x.vehicle_id).filter(Boolean))]
      const cIds = [...new Set((bks||[]).map(x=>x.customer_id).filter(Boolean))]
      const [vr, cr] = await Promise.all([
        vIds.length ? supabase.from("vehicles").select("id,make,model,year,color,license_plate").in("id", vIds) : Promise.resolve({ data:[] }),
        cIds.length ? supabase.from("profile_public").select("id,first_name,last_name").in("id", cIds) : Promise.resolve({ data:[] }),
      ])
      const vm = {}; (vr.data||[]).forEach(v=>{ vm[v.id] = v })
      const cm = {}; (cr.data||[]).forEach(c=>{ cm[c.id] = c })
      setVehicleMap(vm); setCustomerMap(cm)
    } catch(e) {}
    setMechanics(mechs||[])

    if (bks?.length) {
      const premiumGoBookings = bks.filter(b=>b.service_category==="shop_premium"||b.service_category==="go_service")
      if (premiumGoBookings.length) {
        const ids = premiumGoBookings.map(b=>b.id)
        const { data: reps } = await supabase.from("vehicle_condition_reports").select("booking_id,report_type").in("booking_id", ids)
        const repMap = {}
        reps?.forEach(r => {
          if (!repMap[r.booking_id]) repMap[r.booking_id] = {}
          repMap[r.booking_id][r.report_type] = true
        })
        setExistingReports(repMap)
      }
    }
    setLoading(false)
  }

  async function updateStatus(id, status) {
    const booking = bookings.find(b=>b.id===id)
    const isConciergeCompletion = status === "completed" && booking?.is_concierge
    // For concierge bookings, the provider marking their service done should NOT overwrite the
    // shared status field, since that would remove the job from the driver's own active list
    // before the driver has finished their separate delivery task. Track it independently instead.
    const updateData = isConciergeCompletion ? { service_completed_at: new Date().toISOString() } : { status }
    if (status === "completed") {
      if (booking?.is_concierge && booking?.pickup_lat && booking?.dropoff_lat) {
        const R = 6371
        const dLat = (booking.dropoff_lat - booking.pickup_lat) * Math.PI/180
        const dLng = (booking.dropoff_lng - booking.pickup_lng) * Math.PI/180
        const a = Math.sin(dLat/2)*Math.sin(dLat/2) + Math.cos(booking.pickup_lat*Math.PI/180)*Math.cos(booking.dropoff_lat*Math.PI/180)*Math.sin(dLng/2)*Math.sin(dLng/2)
        const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
        updateData.actual_mileage = Math.round(dist*10)/10
      }
    }
    const { error } = await supabase.from("bookings").update(updateData).eq("id",id).eq("provider_id",user.id)
    if (error) return toast.error(error.message)
    toast.success(`Booking ${status}`)
    if (booking?.customer_id) {
      const STATUS_MESSAGES = {
        confirmed: { title: "Booking confirmed!", message: `Your booking for ${booking.service_name} has been confirmed by the provider.` },
        "in-progress": { title: "Service started", message: `Work has started on your ${booking.service_name}.` },
        completed: booking.is_concierge
          ? { title: "Service complete!", message: `Your ${booking.service_name} is done. Your driver will bring your vehicle back shortly.` }
          : { title: "Service complete!", message: `Your ${booking.service_name} is done. Please confirm to release payment.` },
        cancelled: { title: "Booking declined", message: `Your booking for ${booking.service_name} was declined by the provider.` },
      }
      const msg = STATUS_MESSAGES[status]
      if (msg) {
        await supabase.from("notifications").insert({ user_id: booking.customer_id, title: msg.title, message: msg.message, type: status==="cancelled"?"warning":"success" })
      }
    }
    load()
  }

  async function assignMechanic(bookingId) {
    if (!selectedMechanic && mechanics.length > 0) return toast.error("Please select a mechanic")
    try {
      await supabase.from("bookings").update({ assigned_mechanic_id: selectedMechanic||null, status:"in-progress" }).eq("id", bookingId).eq("provider_id", user.id)
      if (selectedMechanic) {
        await supabase.from("mechanics").update({ is_available:false, current_booking_id:bookingId }).eq("id", selectedMechanic)
        
        // Get mechanic user_id for notification
        const { data: mech } = await supabase.from("mechanics")
          .select("first_name, last_name, provider_id")
          .eq("id", selectedMechanic).single()
        
        // Get booking details
        const booking = bookings.find(b=>b.id===bookingId)
        
        // Notify customer
        if (booking?.customer_id) {
          await supabase.from("notifications").insert({
            user_id: booking.customer_id,
            title: "Mechanic Assigned",
            message: "A mechanic has been assigned to your booking. They will be with you shortly.",
            type: "info"
          })
        }
        
        // Notify mechanic via provider notifications (mechanic checks provider app)
        if (mech?.provider_id) {
          await supabase.from("notifications").insert({
            user_id: mech.provider_id,
            title: "Job Assigned to Mechanic",
            message: (mech.first_name + " " + mech.last_name) + " has been assigned to booking #" + bookingId.slice(0,8),
            type: "info"
          })
        }
      }
      toast.success("Mechanic assigned — customer notified!")
      setAssigningMechanic(null)
      setSelectedMechanic("")
      load()
    } catch(err) { toast.error(err.message) }
  }

  async function markPaid(id) {
    const { error } = await supabase.from("bookings").update({ payment_status:"paid" }).eq("id",id).eq("provider_id",user.id)
    if (error) return toast.error(error.message)
    toast.success("Marked as paid")
    load()
  }

  async function completeAndFreeMechanic(bookingId, mechanicId) {
    const booking = bookings.find(b=>b.id===bookingId)
    // For concierge bookings, do not overwrite the shared status field - it would remove the job
    // from the driver's own active list before their delivery is actually done. Track separately.
    const completionUpdate = booking?.is_concierge ? { service_completed_at: new Date().toISOString() } : { status:"completed" }
    await supabase.from("bookings").update(completionUpdate).eq("id",bookingId).eq("provider_id",user.id)
    if (mechanicId) {
      await supabase.from("mechanics").update({ is_available:true, current_booking_id:null, current_latitude:null, current_longitude:null }).eq("id",mechanicId)
    }
    // Auto notify customer to leave review + pay
    if (booking?.customer_id) {
      await supabase.from("notifications").insert([
        {
          user_id: booking.customer_id,
          title: "Service completed! How was it?",
          message: "Your "+booking.service_name+" has been completed! Please go to My Bookings → tap the booking → Leave a Review. Your feedback helps other customers and earns you 50 bonus loyalty points!",
          type: "success"
        },
        {
          user_id: booking.customer_id,
          title: "Payment reminder",
          message: "Please complete payment for your "+booking.service_name+" service. Amount: KES "+Number(booking.updated_total||booking.total_amount).toLocaleString(),
          type: "info"
        }
      ])
    }
    toast.success("Booking completed — customer notified!")
    load()
  }

  async function downloadBookingInvoice(booking) {
    try {
      const [{ data: provider }, { data: customer }, { data: mechanic }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", booking.provider_id).single(),
        supabase.from("profiles").select("*").eq("id", booking.customer_id).single(),
        booking.assigned_mechanic_id ? supabase.from("mechanics").select("*").eq("id", booking.assigned_mechanic_id).single() : Promise.resolve({ data:null }),
      ])
      downloadInvoice(booking, provider, customer, mechanic, null)
      toast.success("Invoice downloaded")
    } catch(err) { toast.error("Could not generate invoice") }
  }

  const filtered = filter==="all" ? bookings : bookings.filter(b=>b.status===filter)

  if (showReport) return (
    <div>
      <button onClick={()=>setShowReport(null)} style={{ background:"none", border:"none", color:"#378add", cursor:"pointer", fontSize:13, marginBottom:"1rem", fontFamily:"DM Sans,sans-serif", padding:0 }}>
        ← Back to bookings
      </button>
      <VehicleConditionReport
        bookingId={showReport}
        reportType={reportType}
        onComplete={()=>{ setShowReport(null); load() }}
      />
    </div>
  )

  return (
    <div>
      <div style={{ display:"grid", gridTemplateColumns:isMobile?"repeat(2,1fr)":"repeat(4,1fr)", gap:10, marginBottom:"1.25rem" }}>
        {[
          { label:t("pending"), value:bookings.filter(b=>b.status==="pending").length, color:"#e6821e" },
          { label:"Confirmed", value:bookings.filter(b=>b.status==="confirmed").length, color:"#378add" },
          { label:"In progress", value:bookings.filter(b=>b.status==="in-progress").length, color:"#8b5cf6" },
          { label:t("completed"), value:bookings.filter(b=>b.status==="completed").length, color:"#1d9e75" },
        ].map(s=>(
          <div key={s.label} style={{ background:"#ffffff", borderRadius:10, padding:isMobile?"0.75rem":"1rem", border:"1px solid #eeeeee" }}>
            <div style={{ fontSize:10, color:"#777777", textTransform:"uppercase", marginBottom:4 }}>{s.label}</div>
            <div style={{ fontFamily:"Syne", fontSize:isMobile?16:20, fontWeight:800, color:s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      <div style={{ display:"flex", gap:6, marginBottom:"1rem", flexWrap:"wrap" }}>
        {["all","pending","confirmed","in-progress","completed","cancelled"].map(s=>(
          <button key={s} onClick={()=>setFilter(s)}
            style={{ padding:isMobile?"5px 10px":"6px 14px", borderRadius:6, border:"none", fontSize:isMobile?11:12, cursor:"pointer", background:filter===s?"#378add":"#555555", color:filter===s?"#fff":"#ccc", fontFamily:"'DM Sans',sans-serif" }}>
            {s==="all"?"All":s.charAt(0).toUpperCase()+s.slice(1)}
          </button>
        ))}
      </div>

      {/* Parts requests banner */}
      {partsRequests.length>0&&(
        <div style={{ background:"#fff8f0", border:"1px solid #e6821e40", borderRadius:10, padding:"0.75rem", marginBottom:"1rem" }}>
          <div style={{ fontFamily:"Syne", fontSize:13, fontWeight:700, color:"#e6821e", marginBottom:8 }}>Mechanic Parts Requests ({partsRequests.length})</div>
          {partsRequests.map(pr=>(
            <div key={pr.id} style={{ background:"#ffffff", borderRadius:8, padding:"0.75rem", marginBottom:6, border:"1px solid #eeeeee" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:4 }}>
                <div>
                  <div style={{ fontSize:13, fontWeight:700, color:"#000" }}>{pr.quantity}x {pr.part_name}</div>
                  <div style={{ fontSize:11, color:"#555" }}>From: {pr.mechanics?.first_name} {pr.mechanics?.last_name}</div>
                  <div style={{ fontSize:11, color:"#888" }}>Booking: #{pr.booking_id?.slice(0,8)}</div>
                  {pr.notes&&<div style={{ fontSize:11, color:"#666", marginTop:2 }}>Note: {pr.notes}</div>}
                </div>
                <span style={{ fontSize:10, padding:"2px 8px", borderRadius:8, fontWeight:700,
                  background:pr.urgency==="critical"?"#fff5f5":pr.urgency==="urgent"?"#fff8f0":"#f8f8f8",
                  color:pr.urgency==="critical"?"#e24b4a":pr.urgency==="urgent"?"#e6821e":"#888" }}>
                  {pr.urgency}
                </span>
              </div>
              <div style={{ display:"flex", gap:6 }}>
                <button onClick={()=>updatePartsStatus(pr.id,"approved")}
                  style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:6, color:"#1d9e75", fontSize:10, fontWeight:700, padding:"4px 10px", cursor:"pointer" }}>
                  Approve
                </button>
                <button onClick={()=>updatePartsStatus(pr.id,"rejected")}
                  style={{ background:"#fff5f5", border:"1px solid #e24b4a40", borderRadius:6, color:"#e24b4a", fontSize:10, fontWeight:700, padding:"4px 10px", cursor:"pointer" }}>
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}


      {loading&&<div style={{ color:"#777777", fontSize:13 }}>{t("loading")}</div>}
      {!loading&&filtered.length===0&&<div style={{ color:"#888888", fontSize:13, textAlign:"center", padding:"2rem" }}>No bookings found</div>}

      {filtered.map(b=>{
        const cat = CATEGORIES[b.service_category]||CATEGORIES.shop_standard
        const reports = existingReports[b.id]||{}
        return (
          <div key={b.id} style={{ background:"#ffffff", border:`1px solid ${SB[b.status]||"#eeeeee"}`, borderRadius:10, padding:isMobile?"0.75rem":"1rem", marginBottom:8 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
              <div style={{ flex:1, minWidth:0, marginRight:8 }}>
                <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:4, flexWrap:"wrap" }}>
                  <span style={{display:"flex", alignItems:"center"}}>
                  {cat.icon==="marketplace"?<MarketplaceIcon size={14} color={cat.color}/>:
                   cat.icon==="home"?<HomeIcon size={14} color={cat.color}/>:
                   cat.icon==="emergency"?<GOServiceIcon size={14} color="#e24b4a"/>:
                   cat.icon==="discover"?<DiscoverIcon size={14} color={cat.color}/>:
                   <ServicesIcon size={14} color={cat.color}/>}
                </span>
                  <div style={{ fontSize:isMobile?13:14, fontWeight:500, color:"#000000" }}>{b.service_name}</div>
                  <span style={{ fontSize:10, padding:"1px 7px", borderRadius:10, background:`${cat.color}20`, color:cat.color }}>{cat.label}</span>
                </div>
                <div style={{ fontSize:11, color:"#777777" }}>{b.booking_date} · {b.booking_time?.slice(0,5)}</div>
                {customerMap[b.customer_id]&&<div style={{ fontSize:11, color:"#555555", marginTop:3, display:"flex", alignItems:"center", gap:4 }}><ProfileIcon size={11} color="#555555"/> {customerMap[b.customer_id].first_name} {customerMap[b.customer_id].last_name}</div>}
                {vehicleMap[b.vehicle_id]&&<div style={{ fontSize:11, color:"#555555", marginTop:2, display:"flex", alignItems:"center", gap:4 }}><VehicleIcon size={11} color="#555555"/> {[vehicleMap[b.vehicle_id].color, vehicleMap[b.vehicle_id].make, vehicleMap[b.vehicle_id].model].filter(Boolean).join(" ")}{vehicleMap[b.vehicle_id].license_plate ? " " + "·" + " " + vehicleMap[b.vehicle_id].license_plate : ""}</div>}
                {b.booking_number&&<div style={{ fontSize:10, color:"#888888", marginTop:2 }}>#{b.booking_number}</div>}
                {b.problem_description&&<div style={{ fontSize:11, color:"#555555", marginTop:4, fontStyle:"italic" }}>&quot;{b.problem_description}&quot;</div>}
                {b.assigned_mechanic_id&&<div style={{ fontSize:11, color:"#1d9e75", marginTop:2, display:"flex", alignItems:"center", gap:3 }}><MechanicIcon size={11} color="#1d9e75"/> Mechanic assigned</div>}
                {(b.before_photo_url||b.after_photo_url)&&(
                  <div style={{ display:"flex", gap:6, marginTop:6 }}>
                    {b.before_photo_url&&<img src={b.before_photo_url} alt="Before" style={{ width:44, height:44, objectFit:"cover", borderRadius:6, border:"1px solid #eee" }}/>}
                    {b.after_photo_url&&<img src={b.after_photo_url} alt="After" style={{ width:44, height:44, objectFit:"cover", borderRadius:6, border:"1px solid #eee" }}/>}
                  </div>
                )}
                {b.parts_details?.length>0&&(
                  <div style={{ fontSize:11, color:b.parts_approved?"#1d9e75":"#e6821e", marginTop:2 }}>
                    <ServicesIcon size={11} color="currentColor"/> Parts: {b.parts_details.length} item{b.parts_details.length!==1?"s":""} · {b.parts_approved?"Approved":"Awaiting approval"}
                  </div>
                )}
              </div>
              <div style={{ textAlign:"right", flexShrink:0 }}>
                <span style={{ fontSize:10, fontWeight:500, padding:"2px 8px", borderRadius:20, background:SB[b.status]||"#555555", color:SC[b.status]||"#888", border:`1px solid ${SC[b.status]||"#888"}40`, display:"inline-block" }}>{b.status}</span>
                <div style={{ fontFamily:"Syne", fontSize:13, fontWeight:700, color:"#e6821e", marginTop:4 }}>
                  KES {Number(b.updated_total||b.total_amount).toLocaleString()}
                </div>
              </div>
            </div>

            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              {b.status==="pending"&&<>
                <button onClick={()=>updateStatus(b.id,"confirmed")} style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:7, color:"#1d9e75", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>Confirm</button>
                <button onClick={()=>updateStatus(b.id,"cancelled")} style={{ background:"none", border:"1px solid #e24b4a40", borderRadius:7, color:"#e24b4a", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>Decline</button>
              </>}

              {["confirmed","driver-assigned","arrived-for-pickup"].includes(b.status)&&<>
                {canAssignMechanic&&(<button onClick={()=>{ setAssigningMechanic(b.id); setSelectedMechanic("") }}
                  style={{ background:"#faf5ff", border:"1px solid #8b5cf640", borderRadius:7, color:"#8b5cf6", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>
                  <><MechanicIcon size={13} color="currentColor"/> Assign mechanic</>
                </button>)}
                <button onClick={()=>updateStatus(b.id,"in-progress")}
                  style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:7, color:"#1d9e75", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>
                  Start
                </button>
              </>}

              {b.service_completed_at&&["in-progress","arrived-at-dropoff"].includes(b.status)&&(
                <div style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:7, color:"#1d9e75", fontSize:11, padding:"5px 10px" }}>Service marked complete - awaiting driver delivery</div>
              )}
              {["in-progress","arrived-at-dropoff"].includes(b.status)&&!b.service_completed_at&&(
                <button onClick={()=>completeAndFreeMechanic(b.id, b.assigned_mechanic_id)}
                  style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:7, color:"#1d9e75", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>
                  Complete
                </button>
              )}

              {(b.service_category==="shop_premium"||b.service_category==="go_service")&&b.assigned_mechanic_id&&<>
                {!reports.pickup&&(
                  <button onClick={()=>{ setShowReport(b.id); setReportType("pickup") }}
                    style={{ background:"#eff6ff", border:"1px solid #378add40", borderRadius:7, color:"#378add", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>
                    Pickup report
                  </button>
                )}
                {reports.pickup&&!reports.dropoff&&(
                  <button onClick={()=>{ setShowReport(b.id); setReportType("dropoff") }}
                    style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:7, color:"#1d9e75", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>
                    Dropoff report
                  </button>
                )}
              </>}

              {!isCarWash&&["confirmed","in-progress"].includes(b.status)&&(
                <button onClick={()=>setShowParts(showParts===b.id?null:b.id)}
                  style={{ background:"#eff6ff", border:"1px solid #378add40", borderRadius:7, color:"#378add", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>
                  {b.parts_details?.length>0?"Edit parts":"Add parts"}
                </button>
              )}

              {b.status==="completed"&&(
                <button onClick={()=>downloadBookingInvoice(b)}
                  style={{ background:"#f0fdf4", border:"1px solid #1d9e7540", borderRadius:7, color:"#1d9e75", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>
                  Invoice
                </button>
              )}

              {b.status==="completed"&&b.payment_status!=="paid"&&(
                <button onClick={()=>markPaid(b.id)}
                  style={{ background:"#fff8f0", border:"1px solid #e6821e40", borderRadius:7, color:"#e6821e", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>
                  Mark paid
                </button>
              )}

              <button onClick={()=>setExpanded(expanded===b.id?null:b.id)}
                style={{ background:"none", border:"1px solid #dddddd", borderRadius:7, color:"#666", fontSize:11, padding:"5px 10px", cursor:"pointer" }}>
                {expanded===b.id?"Less":"Details"}
              </button>
            </div>

            {/* Assign mechanic panel */}
            {assigningMechanic===b.id&&(
              <div style={{ marginTop:10, background:"#faf5ff", border:"1px solid #8b5cf630", borderRadius:10, padding:"1rem" }}>
                <div style={{ fontFamily:"Syne", fontSize:13, fontWeight:700, color:"#8b5cf6", marginBottom:8 }}>Assign mechanic</div>
                {mechanics.length===0?(
                  <div style={{ fontSize:12, color:"#777777", marginBottom:8 }}>No available mechanics.</div>
                ):(
                  <div style={{ marginBottom:10 }}>
                    {mechanics.map(m=>(
                      <div key={m.id} onClick={()=>setSelectedMechanic(m.id)}
                        style={{ display:"flex", alignItems:"center", gap:10, padding:"8px", borderRadius:8, cursor:"pointer", background:selectedMechanic===m.id?"#faf5ff":"transparent", border:`1px solid ${selectedMechanic===m.id?"#8b5cf6":"transparent"}`, marginBottom:4 }}>
                        <div style={{ width:32, height:32, borderRadius:"50%", background:"#f0fdf4", border:"1px solid #1d9e7540", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"Syne", fontSize:12, fontWeight:800, color:"#1d9e75", flexShrink:0 }}>
                          {m.first_name[0]}{m.last_name[0]}
                        </div>
                        <div>
                          <div style={{ fontSize:12, color:"#000000" }}>{m.first_name} {m.last_name}</div>
                          <div style={{ fontSize:10, color:"#777777" }}>{m.specialization}</div>
                        </div>
                        {selectedMechanic===m.id&&<div style={{ marginLeft:"auto", display:"flex" }}><CheckIcon size={14} color="#8b5cf6"/></div>}
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ display:"flex", gap:8 }}>
                  <button onClick={()=>assignMechanic(b.id)} disabled={mechanics.length>0&&!selectedMechanic}
                    style={{ background:mechanics.length>0&&!selectedMechanic?"#555555":"#8b5cf6", border:"none", borderRadius:8, color:mechanics.length>0&&!selectedMechanic?"#555":"#fff", fontFamily:"Syne,sans-serif", fontSize:12, fontWeight:700, padding:"8px 16px", cursor:mechanics.length>0&&!selectedMechanic?"not-allowed":"pointer" }}>
                    Assign & notify customer
                  </button>
                  <button onClick={()=>{ setAssigningMechanic(null); setSelectedMechanic("") }}
                    style={{ background:"none", border:"1px solid #dddddd", borderRadius:8, color:"#666", fontSize:12, padding:"8px 14px", cursor:"pointer" }}>
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Parts manager */}
            {showParts===b.id&&(
              <ProviderPartsManager booking={b} onUpdate={()=>{ setShowParts(null); load() }}/>
            )}

            {/* Expanded details */}
            {expanded===b.id&&(
              <div style={{ marginTop:10, paddingTop:10, borderTop:"1px solid #eeeeee" }}>
                <div style={{ display:"grid", gridTemplateColumns:isMobile?"1fr 1fr":"repeat(3,1fr)", gap:8, marginBottom:8 }}>
                  {[
                    { l:"Your earnings", v:`KES ${Number(b.provider_earnings||0).toFixed(0)}`, c:"#1d9e75" },
                    { l:"Platform fee", v:`KES ${Number(b.platform_commission||0).toFixed(0)}` },
                    { l:"Payment", v:b.payment_status },
                    { l:"Method", v:b.payment_method },
                    { l:"Category", v:cat.label },
                    { l:"Concierge", v:b.is_concierge?"Yes":"No" },
                  ].map(f=>(
                    <div key={f.l}>
                      <div style={{ fontSize:10, color:"#777777", textTransform:"uppercase", marginBottom:2 }}>{f.l}</div>
                      <div style={{ fontSize:12, color:f.c||"#000000" }}>{f.v||"—"}</div>
                    </div>
                  ))}
                </div>
                {b.parts_details?.length>0&&(
                  <div style={{ marginTop:8 }}>
                    <div style={{ fontSize:11, color:"#378add", marginBottom:4 }}>Parts breakdown:</div>
                    {b.parts_details.map((p,i)=>(
                      <div key={i} style={{ display:"flex", justifyContent:"space-between", fontSize:11, color:"#666", padding:"3px 0" }}>
                        <span>{p.name} × {p.quantity}</span>
                        <span>KES {p.total?.toLocaleString()}</span>
                      </div>
                    ))}
                    <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, color:"#e6821e", marginTop:4, fontWeight:600 }}>
                      <span>Parts total</span>
                      <span>KES {Number(b.parts_cost||0).toLocaleString()}</span>
                    </div>
                  </div>
                )}
                {b.notes&&<div style={{ fontSize:11, color:"#666", fontStyle:"italic", marginTop:8 }}>Note: &quot;{b.notes}&quot;</div>}
                {b.problem_description&&<div style={{ fontSize:11, color:"#555555", fontStyle:"italic", marginTop:4 }}>Problem: &quot;{b.problem_description}&quot;</div>}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}







