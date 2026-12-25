import React, { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup, useMap } from "react-leaflet";
import { configured, supabase } from "./supabase";

const DEFAULT_CENTER = [22, 5];

function FitRoutes({ routes }) {
  const map = useMap();
  useEffect(() => {
    if (!routes.length) return;
    const coords = [];
    routes.forEach(r => {
      if (r.origin) coords.push([r.origin.latitude, r.origin.longitude]);
      if (r.destination) coords.push([r.destination.latitude, r.destination.longitude]);
    });
    if (coords.length) map.fitBounds(coords, { padding: [55, 55], maxZoom: 5 });
  }, [routes, map]);
  return null;
}

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setError(error.message); else onLogin(data.session);
  }
  return <div className="login-wrap"><form className="panel login" onSubmit={submit}>
    <div className="eyebrow">ADMINISTRATION</div><h2>Sign in</h2>
    <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
    <label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} /></label>
    {error && <p className="error">{error}</p>}
    <button className="primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
  </form></div>;
}

function Admin({ airports, aircraft, routes, refresh, onLogout }) {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [selected, setSelected] = useState([]);
  const [flightNumber, setFlightNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [newAircraft, setNewAircraft] = useState("");
  const [airportSearch, setAirportSearch] = useState("");

  const airportOptions = useMemo(() => {
    const q = airportSearch.toLowerCase();
    return airports.filter(a => !q || `${a.iata_code} ${a.name} ${a.municipality || ""} ${a.country_name || ""}`.toLowerCase().includes(q));
  }, [airports, airportSearch]);

  async function addRoute(e) {
    e.preventDefault(); setMessage("");
    if (!origin || !destination || origin === destination || !selected.length) {
      setMessage("Choose different origin and destination airports, and at least one aircraft type."); return;
    }
    setSaving(true);
    const { data, error } = await supabase.from("routes").insert({
      origin_airport_id: origin, destination_airport_id: destination,
      flight_number: flightNumber.trim() || null, is_active: true
    }).select().single();
    if (!error) {
      const assignments = selected.map(id => ({ route_id: data.id, aircraft_type_id: id }));
      const result = await supabase.from("route_aircraft").insert(assignments);
      if (result.error) {
        await supabase.from("routes").delete().eq("id", data.id);
        setMessage(result.error.message);
      } else {
        setOrigin(""); setDestination(""); setSelected([]); setFlightNumber("");
        setMessage("Route added successfully."); await refresh();
      }
    } else setMessage(error.message);
    setSaving(false);
  }

  async function removeRoute(id) {
    if (!confirm("Delete this directional route?")) return;
    const { error } = await supabase.from("routes").delete().eq("id", id);
    setMessage(error ? error.message : "Route deleted.");
    await refresh();
  }

  async function addAircraft(e) {
    e.preventDefault();
    const name = newAircraft.trim();
    if (!name) return;
    const { error } = await supabase.from("aircraft_types").insert({ name });
    setMessage(error ? error.message : "Aircraft type added.");
    if (!error) { setNewAircraft(""); await refresh(); }
  }

  return <div className="admin-page">
    <div className="admin-top"><div><div className="eyebrow">CONTROL CENTER</div><h1>Route management</h1></div>
      <button className="ghost" onClick={onLogout}>Sign out</button></div>
    <div className="admin-grid">
      <section className="panel">
        <h2>Add a directional route</h2>
        <p className="muted">Each direction is entered separately. Airport codes are selected from the imported airport directory.</p>
        {!airports.length && <div className="notice">Your airport directory is empty. Import the OurAirports CSV using the setup guide before adding routes.</div>}
        <form onSubmit={addRoute} className="form-stack">
          <label>Find airport<input value={airportSearch} onChange={e=>setAirportSearch(e.target.value)} placeholder="Search city, airport name, or IATA code" /></label>
          <label>Origin airport<select required value={origin} onChange={e=>setOrigin(e.target.value)}><option value="">Select origin</option>{airportOptions.map(a=><option key={a.id} value={a.id}>{a.iata_code} — {a.name} ({a.municipality || a.country_name || "Airport"})</option>)}</select></label>
          <label>Destination airport<select required value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Select destination</option>{airportOptions.map(a=><option key={a.id} value={a.id}>{a.iata_code} — {a.name} ({a.municipality || a.country_name || "Airport"})</option>)}</select></label>
          <label>Flight number <span className="optional">Optional</span><input value={flightNumber} onChange={e=>setFlightNumber(e.target.value)} placeholder="e.g. VA101" /></label>
          <label>Aircraft types</label>
          <div className="check-grid">{aircraft.map(a=><label className="check" key={a.id}><input type="checkbox" checked={selected.includes(a.id)} onChange={e=>setSelected(old=>e.target.checked ? [...old,a.id] : old.filter(x=>x!==a.id))}/>{a.name}</label>)}</div>
          {!aircraft.length && <p className="muted small">Add aircraft types in the panel to the right.</p>}
          <button className="primary" disabled={saving || !airports.length}>{saving ? "Saving…" : "Add route"}</button>
        </form>
        {message && <p className="status">{message}</p>}
      </section>
      <section className="panel">
        <h2>Aircraft types</h2>
        <form className="inline-form" onSubmit={addAircraft}><input value={newAircraft} onChange={e=>setNewAircraft(e.target.value)} placeholder="e.g. Airbus A350-900"/><button className="primary">Add</button></form>
        <div className="tag-list">{aircraft.map(a=><span className="tag" key={a.id}>{a.name}</span>)}</div>
        <div className="section-rule"/>
        <h2>Current routes <span className="count">{routes.length}</span></h2>
        <div className="route-list">{routes.map(r=><div className="route-row" key={r.id}>
          <div><strong>{r.origin?.iata_code} <span className="arrow">→</span> {r.destination?.iata_code}</strong>
            <div className="muted small">{r.origin?.municipality || r.origin?.name} to {r.destination?.municipality || r.destination?.name}</div>
            <div className="muted small">{(r.aircraft || []).join(", ") || "No aircraft assigned"}{r.flight_number ? ` · ${r.flight_number}` : ""}</div>
          </div><button className="delete" onClick={()=>removeRoute(r.id)} title="Delete route">×</button>
        </div>)}</div>
      </section>
    </div>
  </div>;
}

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const embed = params.get("embed") === "1";
  const adminMode = params.get("admin") === "1";
  const [session, setSession] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [airports, setAirports] = useState([]);
  const [aircraft, setAircraft] = useState([]);
  const [originFilter, setOriginFilter] = useState("");
  const [aircraftFilter, setAircraftFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    if (!configured) { setLoading(false); return; }
    setLoading(true); setError("");
    const [a, t, r] = await Promise.all([
      supabase.from("airports").select("*").order("iata_code"),
      supabase.from("aircraft_types").select("*").order("name"),
      supabase.from("routes").select(`id, origin_airport_id, destination_airport_id, flight_number, is_active,
        origin:airports!routes_origin_airport_id_fkey(*),
        destination:airports!routes_destination_airport_id_fkey(*),
        route_aircraft(aircraft_types(id,name))`).eq("is_active", true)
    ]);
    if (a.error || t.error || r.error) setError(a.error?.message || t.error?.message || r.error?.message);
    setAirports(a.data || []); setAircraft(t.data || []);
    setRoutes((r.data || []).map(x=>({...x, aircraft:(x.route_aircraft || []).map(y=>y.aircraft_types?.name).filter(Boolean)})));
    setLoading(false);
  }

  useEffect(() => {
    if (!configured) { setLoading(false); return; }
    refresh();
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event, s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  }, []);

  const visibleRoutes = useMemo(() => routes.filter(r => {
    const originOk = !originFilter || r.origin_airport_id === originFilter;
    const aircraftOk = !aircraftFilter || r.aircraft.includes(aircraft.find(a=>a.id===aircraftFilter)?.name);
    const q = search.trim().toLowerCase();
    const searchOk = !q || [r.origin?.iata_code,r.destination?.iata_code,r.origin?.municipality,r.destination?.municipality,r.origin?.name,r.destination?.name].some(v=>String(v || "").toLowerCase().includes(q));
    return originOk && aircraftOk && searchOk;
  }), [routes, originFilter, aircraftFilter, search, aircraft]);

  if (!configured) return <div className="setup-screen"><div className="panel"><div className="eyebrow">INITIAL SETUP</div><h1>Your route network starts here.</h1><p>Add your Supabase project URL and publishable/anon key in the hosting environment variables. Follow <strong>README.md</strong> for the complete setup instructions.</p></div></div>;
  if (adminMode) {
    if (!session) return <Login onLogin={setSession}/>;
    return <Admin airports={airports} aircraft={aircraft} routes={routes} refresh={refresh} onLogout={()=>supabase.auth.signOut()}/>;
  }

  return <main className={`public-page ${embed ? "embedded" : ""}`}>
    {!embed && <header className="site-header"><div className="brand-mark">✦</div><div><div className="eyebrow">VIRTUAL AIRLINE</div><strong>GLOBAL ROUTE NETWORK</strong></div><a href="?admin=1" className="admin-link">Admin login</a></header>}
    <section className="intro"><div><div className="eyebrow">OUR NETWORK</div><h1>Explore our routes.</h1><p>Discover the destinations connected by our fleet.</p></div><div className="stats"><div><strong>{visibleRoutes.length}</strong><span>Routes shown</span></div><div><strong>{new Set(visibleRoutes.flatMap(r=>[r.origin?.id,r.destination?.id])).size}</strong><span>Airports</span></div><div><strong>{aircraft.length}</strong><span>Aircraft types</span></div></div></section>
    <section className="filters">
      <label>Departure airport<select value={originFilter} onChange={e=>setOriginFilter(e.target.value)}><option value="">All departure airports</option>{airports.map(a=><option key={a.id} value={a.id}>{a.iata_code} — {a.municipality || a.name}</option>)}</select></label>
      <label>Aircraft type<select value={aircraftFilter} onChange={e=>setAircraftFilter(e.target.value)}><option value="">All aircraft types</option>{aircraft.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <label className="search-label">Search<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Airport, city, or code"/></label>
      <button className="reset" onClick={()=>{setOriginFilter("");setAircraftFilter("");setSearch("");}}>Reset</button>
    </section>
    <section className="map-shell">
      {loading ? <div className="map-message">Loading route network…</div> :
       error ? <div className="map-message error">{error}</div> :
       <MapContainer center={DEFAULT_CENTER} zoom={2} minZoom={2} maxZoom={8} scrollWheelZoom={!embed} worldCopyJump>
        <TileLayer
  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
  url="https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png?key=cb1_5vcg_2_c343e03210760090b6c2dda6"
          />
        <FitRoutes routes={visibleRoutes}/>
        {visibleRoutes.map(r=>{
          if (!r.origin || !r.destination) return null;
          const start=[r.origin.latitude,r.origin.longitude], end=[r.destination.latitude,r.destination.longitude];
          return <React.Fragment key={r.id}>
            <Polyline positions={[start,end]} pathOptions={{color:"#56a9ff",weight:2,opacity:.78}}/>
            <CircleMarker center={start} radius={5} pathOptions={{color:"#07111f",weight:2,fillColor:"#77c4ff",fillOpacity:1}}><Popup><strong>{r.origin.iata_code} — {r.origin.name}</strong><br/>{r.origin.municipality || ""}<br/>Departure</Popup></CircleMarker>
            <CircleMarker center={end} radius={5} pathOptions={{color:"#07111f",weight:2,fillColor:"#77c4ff",fillOpacity:1}}><Popup><strong>{r.destination.iata_code} — {r.destination.name}</strong><br/>{r.destination.municipality || ""}<br/>Destination</Popup></CircleMarker>
          </React.Fragment>;
        })}
       </MapContainer>}
    </section>
    <section className="below-map"><div><h2>Routes in this view</h2><p className="muted">Select a route to see its aircraft assignments.</p></div>
      <div className="route-cards">{visibleRoutes.map(r=><article className="route-card" key={r.id}>
        <div className="route-codes">{r.origin?.iata_code} <span>→</span> {r.destination?.iata_code}</div>
        <div className="muted small">{r.origin?.municipality || r.origin?.name} to {r.destination?.municipality || r.destination?.name}</div>
        <div className="aircraft-label">{r.aircraft.join(" · ") || "Aircraft not assigned"}</div>
        {r.flight_number && <div className="muted small">{r.flight_number}</div>}
      </article>)}</div>
    </section>
    {!embed && <footer>Route information is maintained by the airline administrator.</footer>}
  </main>;
}
