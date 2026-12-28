export const TOWNS = ["Nairobi", "Kiserian", "Ngong", "Rongai", "Kitengela", "Thika", "Mombasa", "Nakuru", "Kisumu"]

export default function TownSelect({ value, onChange, style, required }) {
  const v = (value || "").trim()
  const extra = v && v !== "Other" && !TOWNS.includes(v) ? [v] : []
  return (
    <select style={style} value={v} required={required} onChange={e => onChange(e.target.value)}>
      <option value="">Select your town</option>
      {[...TOWNS, ...extra].map(t => <option key={t} value={t}>{t}</option>)}
      <option value="Other">Other</option>
    </select>
  )
}
