import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { createOrganizerEvent, fetchOrganizerEvent, updateOrganizerEvent } from "@/services/organizerApi";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ImagePlus,
  MapPin,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";

const STEPS = [
  "Basics",
  "Date & Venue",
  "Capacity & Rules",
  "Ticketing Setup",
  "Tickets",
  "Seat Map",
  "Guestlist",
  "PR & Advanced",
  "Media",
  "Review",
];

interface TicketType {
  id: string;
  name: string;
  price: number;
  capacity: number;
  description: string;
  visibility: "public" | "hidden" | "password";
  salesStart: string;
  salesEnd: string;
  copiedFrom?: string;
}

export default function VendorCreateEvent() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("edit");
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);

  // Step 1 - Basics
  const [basics, setBasics] = useState({ title: "", category: "", description: "", coverImage: "" });
  // Step 2 - Date & Venue
  const [dateVenue, setDateVenue] = useState({ startDate: "", startTime: "", endDate: "", endTime: "", venue: "", address: "", lat: "", lng: "" });
  // Step 3 - Capacity
  const [capacity, setCapacity] = useState({ overall: 500, maxPerOrder: 10, maxPerUser: 10, limitPerType: 0, salesWindowStart: "", salesWindowEnd: "" });
  // Step 4 - Ticketing mode
  const [ticketingMode, setTicketingMode] = useState<"normal" | "seat-map">("normal");
  const [passMode, setPassMode] = useState(false);
  const [tablesEnabled, setTablesEnabled] = useState(false);
  const [guestlistEnabled, setGuestlistEnabled] = useState(false);
  // Step 5 - Tickets
  const [tickets, setTickets] = useState<TicketType[]>([
    { id: "1", name: "General Admission", price: 50, capacity: 200, description: "", visibility: "public", salesStart: "", salesEnd: "" },
  ]);
  // Step 7 - Guestlist
  const [guestlist, setGuestlist] = useState<{ name: string; email: string }[]>([]);
  // Step 8 - PR
  const [prLinks, setPrLinks] = useState<{ name: string; commission: number }[]>([]);
  const [fullPassOnly, setFullPassOnly] = useState(false);

  const addTicket = () => {
    setTickets([...tickets, { id: Date.now().toString(), name: "", price: 0, capacity: 50, description: "", visibility: "public", salesStart: "", salesEnd: "" }]);
  };

  const duplicateTicket = (t: TicketType) => {
    setTickets([...tickets, { ...t, id: Date.now().toString(), name: `${t.name} (Copy)`, copiedFrom: t.name }]);
  };

  const removeTicket = (id: string) => {
    if (tickets.length > 1) setTickets(tickets.filter(t => t.id !== id));
  };

  const updateTicket = (id: string, field: keyof TicketType, value: string | number) => {
    setTickets(tickets.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    (async () => {
      try {
        const ev = await fetchOrganizerEvent(editId);
        const w = (ev.wizard || {}) as Record<string, unknown>;
        if (w.basics && typeof w.basics === "object") setBasics((prev) => ({ ...prev, ...(w.basics as typeof basics) }));
        if (w.dateVenue && typeof w.dateVenue === "object") setDateVenue((prev) => ({ ...prev, ...(w.dateVenue as typeof dateVenue) }));
        if (w.capacity && typeof w.capacity === "object") setCapacity((prev) => ({ ...prev, ...(w.capacity as typeof capacity) }));
        if (w.ticketingMode === "seat-map" || w.ticketingMode === "normal") setTicketingMode(w.ticketingMode);
        if (typeof w.passMode === "boolean") setPassMode(w.passMode);
        if (typeof w.tablesEnabled === "boolean") setTablesEnabled(w.tablesEnabled);
        if (typeof w.guestlistEnabled === "boolean") setGuestlistEnabled(w.guestlistEnabled);
        if (Array.isArray(w.tickets)) setTickets(w.tickets as TicketType[]);
        if (Array.isArray(w.guestlist)) setGuestlist(w.guestlist as { name: string; email: string }[]);
        if (Array.isArray(w.prLinks)) setPrLinks(w.prLinks as { name: string; commission: number }[]);
        if (typeof w.fullPassOnly === "boolean") setFullPassOnly(w.fullPassOnly);
      } catch (e) {
        if (!cancelled) toast({ title: e instanceof Error ? e.message : "Failed to load event", variant: "destructive" });
      }
    })();
    return () => { cancelled = true; };
  }, [editId, toast]);

  const buildWizard = () => ({
    basics,
    dateVenue,
    capacity,
    ticketingMode,
    passMode,
    tablesEnabled,
    guestlistEnabled,
    tickets,
    guestlist,
    prLinks,
    fullPassOnly,
  });

  const persistEvent = async (): Promise<string> => {
    if (!basics.title) {
      toast({ title: "Event title is required", variant: "destructive" });
      setCurrentStep(0);
      throw new Error("missing title");
    }
    const wizard = buildWizard();
    if (editId) {
      await updateOrganizerEvent(editId, { wizard, title: basics.title });
      return editId;
    }
    const { id } = await createOrganizerEvent({ title: basics.title, wizard });
    return id;
  };

  const saveDraft = async () => {
    setLoading(true);
    try {
      const id = await persistEvent();
      if (!editId) {
        navigate(`/vendor/events/create?edit=${encodeURIComponent(id)}`, { replace: true });
      }
      toast({ title: "Draft saved", description: "Your changes are stored." });
    } catch (e) {
      if (e instanceof Error && e.message === "missing title") return;
      toast({ title: e instanceof Error ? e.message : "Save failed", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const saveAndReturnToList = async () => {
    setLoading(true);
    try {
      await persistEvent();
      toast({ title: "Saved", description: "Returning to events." });
      navigate("/vendor/events");
    } catch (e) {
      if (e instanceof Error && e.message === "missing title") return;
      toast({ title: e instanceof Error ? e.message : "Save failed", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const canPublish = tickets.some(t => t.capacity > 0);

  const nextStep = () => setCurrentStep(Math.min(currentStep + 1, STEPS.length - 1));
  const prevStep = () => setCurrentStep(Math.max(currentStep - 1, 0));

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link to="/vendor/events">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-2xl font-heading font-bold">Create Event</h1>
          <p className="text-muted-foreground text-sm">Step {currentStep + 1} of {STEPS.length}: {STEPS[currentStep]}</p>
        </div>
      </div>

      {/* Step Indicator */}
      <div className="flex gap-1 overflow-x-auto pb-2">
        {STEPS.map((step, i) => (
          <button
            key={step}
            onClick={() => setCurrentStep(i)}
            className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              i === currentStep ? "bg-primary text-primary-foreground" :
              i < currentStep ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
            }`}
          >
            {i < currentStep && <Check className="h-3 w-3" />}
            <span>{step}</span>
          </button>
        ))}
      </div>

      {/* Step Content */}
      <div className="glass-card rounded-xl p-6 space-y-5">
        {/* Step 1 - Basics */}
        {currentStep === 0 && (
          <>
            <h2 className="text-lg font-semibold">Event Details</h2>
            <div>
              <Label>Cover Image</Label>
              <div className="mt-2 border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors cursor-pointer">
                <ImagePlus className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">Click to upload or drag and drop</p>
              </div>
            </div>
            <div>
              <Label>Event Title *</Label>
              <Input placeholder="Enter event title" value={basics.title} onChange={e => setBasics({ ...basics, title: e.target.value })} />
            </div>
            <div>
              <Label>Category / Type</Label>
              <Input placeholder="e.g., Music, Tech, Comedy" value={basics.category} onChange={e => setBasics({ ...basics, category: e.target.value })} />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea placeholder="Describe your event..." rows={4} value={basics.description} onChange={e => setBasics({ ...basics, description: e.target.value })} />
            </div>
          </>
        )}

        {/* Step 2 - Date & Venue */}
        {currentStep === 1 && (
          <>
            <h2 className="text-lg font-semibold">Date & Venue</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>Start Date *</Label><Input type="date" value={dateVenue.startDate} onChange={e => setDateVenue({ ...dateVenue, startDate: e.target.value })} /></div>
              <div><Label>Start Time *</Label><Input type="time" value={dateVenue.startTime} onChange={e => setDateVenue({ ...dateVenue, startTime: e.target.value })} /></div>
              <div><Label>End Date</Label><Input type="date" value={dateVenue.endDate} onChange={e => setDateVenue({ ...dateVenue, endDate: e.target.value })} /></div>
              <div><Label>End Time</Label><Input type="time" value={dateVenue.endTime} onChange={e => setDateVenue({ ...dateVenue, endTime: e.target.value })} /></div>
            </div>
            <div className="pt-4 border-t border-border">
              <h3 className="text-sm font-semibold mb-3">Venue</h3>
              <div><Label>Venue Name *</Label><Input placeholder="Select or create venue" value={dateVenue.venue} onChange={e => setDateVenue({ ...dateVenue, venue: e.target.value })} /></div>
              <div className="mt-3"><Label>Address</Label><Input placeholder="Full address" value={dateVenue.address} onChange={e => setDateVenue({ ...dateVenue, address: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4 mt-3">
                <div><Label>Latitude</Label><Input placeholder="0.000" value={dateVenue.lat} onChange={e => setDateVenue({ ...dateVenue, lat: e.target.value })} /></div>
                <div><Label>Longitude</Label><Input placeholder="0.000" value={dateVenue.lng} onChange={e => setDateVenue({ ...dateVenue, lng: e.target.value })} /></div>
              </div>
              <div className="mt-4 h-40 bg-muted rounded-lg flex items-center justify-center text-muted-foreground text-sm">
                <MapPin className="h-5 w-5 mr-2" /> Map preview (pin location)
              </div>
            </div>
          </>
        )}

        {/* Step 3 - Capacity & Rules */}
        {currentStep === 2 && (
          <>
            <h2 className="text-lg font-semibold">Capacity & Rules</h2>
            <div><Label>Overall Event Capacity *</Label><Input type="number" min={1} value={capacity.overall} onChange={e => setCapacity({ ...capacity, overall: parseInt(e.target.value) || 0 })} /></div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div><Label>Max per Order *</Label><Input type="number" min={1} value={capacity.maxPerOrder} onChange={e => setCapacity({ ...capacity, maxPerOrder: parseInt(e.target.value) || 1 })} /></div>
              <div><Label>Max per User *</Label><Input type="number" min={1} value={capacity.maxPerUser} onChange={e => setCapacity({ ...capacity, maxPerUser: parseInt(e.target.value) || 1 })} /></div>
              <div><Label>Limit per Ticket Type</Label><Input type="number" min={0} value={capacity.limitPerType} onChange={e => setCapacity({ ...capacity, limitPerType: parseInt(e.target.value) || 0 })} /></div>
            </div>
            <div className="pt-4 border-t border-border">
              <h3 className="text-sm font-semibold mb-3">Sales Window (Optional)</h3>
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Sales Open</Label><Input type="datetime-local" value={capacity.salesWindowStart} onChange={e => setCapacity({ ...capacity, salesWindowStart: e.target.value })} /></div>
                <div><Label>Sales Close</Label><Input type="datetime-local" value={capacity.salesWindowEnd} onChange={e => setCapacity({ ...capacity, salesWindowEnd: e.target.value })} /></div>
              </div>
            </div>
          </>
        )}

        {/* Step 4 - Ticketing Setup */}
        {currentStep === 3 && (
          <>
            <h2 className="text-lg font-semibold">Ticketing Setup</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={() => setTicketingMode("normal")}
                className={`p-6 rounded-xl border-2 text-left transition-colors ${ticketingMode === "normal" ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground"}`}
              >
                <h3 className="font-semibold mb-1">Normal Tickets</h3>
                <p className="text-sm text-muted-foreground">Standard ticket groupings with waves</p>
              </button>
              <button
                onClick={() => setTicketingMode("seat-map")}
                className={`p-6 rounded-xl border-2 text-left transition-colors ${ticketingMode === "seat-map" ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground"}`}
              >
                <h3 className="font-semibold mb-1">Seat Map Tickets</h3>
                <p className="text-sm text-muted-foreground">Assigned seating with floor plan</p>
              </button>
            </div>
            <div className="pt-4 border-t border-border space-y-4">
              <h3 className="text-sm font-semibold">Optional Modules</h3>
              <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
                <div><p className="font-medium text-sm">Pass Mode (Multi-day)</p><p className="text-xs text-muted-foreground">Enable day blocks + full pass logic</p></div>
                <Switch checked={passMode} onCheckedChange={setPassMode} />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
                <div><p className="font-medium text-sm">Tables</p><p className="text-xs text-muted-foreground">Enable table reservations</p></div>
                <Switch checked={tablesEnabled} onCheckedChange={setTablesEnabled} />
              </div>
              <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
                <div><p className="font-medium text-sm">Guestlist</p><p className="text-xs text-muted-foreground">Enable guestlist management</p></div>
                <Switch checked={guestlistEnabled} onCheckedChange={setGuestlistEnabled} />
              </div>
            </div>
          </>
        )}

        {/* Step 5 - Tickets */}
        {currentStep === 4 && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Ticket Types</h2>
              <Button type="button" variant="outline" size="sm" onClick={addTicket}><Plus className="h-4 w-4 mr-1" /> Add Ticket</Button>
            </div>
            <div className="space-y-4">
              {tickets.map((ticket, idx) => (
                <div key={ticket.id} className="p-4 rounded-lg bg-secondary/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">Ticket {idx + 1}</span>
                      {ticket.copiedFrom && <Badge variant="outline" className="text-xs">Copied from {ticket.copiedFrom}</Badge>}
                    </div>
                    <div className="flex gap-1">
                      <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => duplicateTicket(ticket)}><Copy className="h-3.5 w-3.5" /></Button>
                      {tickets.length > 1 && <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeTicket(ticket.id)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div><Label className="text-xs">Name</Label><Input placeholder="e.g., General Admission" value={ticket.name} onChange={e => updateTicket(ticket.id, "name", e.target.value)} /></div>
                    <div><Label className="text-xs">Price ($)</Label><Input type="number" min={0} step={0.01} value={ticket.price || ""} onChange={e => updateTicket(ticket.id, "price", parseFloat(e.target.value) || 0)} /></div>
                    <div><Label className="text-xs">Capacity</Label><Input type="number" min={1} value={ticket.capacity || ""} onChange={e => updateTicket(ticket.id, "capacity", parseInt(e.target.value) || 0)} /></div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <Label className="text-xs">Visibility</Label>
                      <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={ticket.visibility} onChange={e => updateTicket(ticket.id, "visibility", e.target.value)}>
                        <option value="public">Public</option>
                        <option value="hidden">Hidden</option>
                        <option value="password">Password-protected</option>
                      </select>
                    </div>
                    <div><Label className="text-xs">Sales Start</Label><Input type="datetime-local" value={ticket.salesStart} onChange={e => updateTicket(ticket.id, "salesStart", e.target.value)} /></div>
                    <div><Label className="text-xs">Sales End</Label><Input type="datetime-local" value={ticket.salesEnd} onChange={e => updateTicket(ticket.id, "salesEnd", e.target.value)} /></div>
                  </div>
                  <div><Label className="text-xs">Description (optional)</Label><Input placeholder="What's included?" value={ticket.description} onChange={e => updateTicket(ticket.id, "description", e.target.value)} /></div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Step 6 - Seat Map */}
        {currentStep === 5 && (
          <>
            <h2 className="text-lg font-semibold">Seat Map</h2>
            {ticketingMode !== "seat-map" ? (
              <div className="p-8 text-center text-muted-foreground">
                <p>Seat map is not enabled. Go back to Step 4 and select "Seat Map Tickets".</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <button className="p-6 rounded-xl border-2 border-border hover:border-primary text-center transition-colors">
                    <p className="font-medium text-sm">Choose Template</p>
                    <p className="text-xs text-muted-foreground mt-1">Select from available layouts</p>
                  </button>
                  <button className="p-6 rounded-xl border-2 border-border hover:border-primary text-center transition-colors">
                    <Upload className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
                    <p className="font-medium text-sm">Upload AI Floor-Map</p>
                  </button>
                  <button className="p-6 rounded-xl border-2 border-border hover:border-primary text-center transition-colors">
                    <p className="font-medium text-sm">Draw Manually</p>
                    <p className="text-xs text-muted-foreground mt-1">Draw sections/boxes</p>
                  </button>
                </div>
                <div className="h-64 bg-muted rounded-lg flex items-center justify-center text-muted-foreground">
                  Seat map editor area
                </div>
              </div>
            )}
          </>
        )}

        {/* Step 7 - Guestlist */}
        {currentStep === 6 && (
          <>
            <h2 className="text-lg font-semibold">Guestlist</h2>
            {!guestlistEnabled ? (
              <div className="p-8 text-center text-muted-foreground">
                <p>Guestlist is not enabled. Go back to Step 4 and toggle it on.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm"><Plus className="h-4 w-4 mr-1" /> Manual Add</Button>
                  <Button variant="outline" size="sm">Bulk Paste</Button>
                  <Button variant="outline" size="sm"><Upload className="h-4 w-4 mr-1" /> Excel Upload</Button>
                  <Button variant="ghost" size="sm"><Download className="h-4 w-4 mr-1" /> Sample Excel</Button>
                </div>
                <div className="p-4 rounded-lg bg-secondary/50">
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div><Label className="text-xs">Name *</Label><Input placeholder="Guest name" /></div>
                    <div><Label className="text-xs">Email (optional)</Label><Input placeholder="guest@email.com" /></div>
                  </div>
                  <Button size="sm"><Plus className="h-3 w-3 mr-1" /> Add to List</Button>
                </div>
                <div>
                  <Label className="text-xs">Max Guestlist Count (optional)</Label>
                  <Input type="number" placeholder="No limit" className="max-w-xs mt-1" />
                </div>
                <p className="text-xs text-muted-foreground">{guestlist.length} guests added</p>
              </div>
            )}
          </>
        )}

        {/* Step 8 - PR & Advanced */}
        {currentStep === 7 && (
          <>
            <h2 className="text-lg font-semibold">PR & Advanced Controls</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">PR Links</h3>
                <Button variant="outline" size="sm" onClick={() => setPrLinks([...prLinks, { name: "", commission: 10 }])}><Plus className="h-4 w-4 mr-1" /> Add PR Link</Button>
              </div>
              {prLinks.length === 0 && <p className="text-sm text-muted-foreground">No PR links yet.</p>}
              {prLinks.map((pr, i) => (
                <div key={i} className="p-3 rounded-lg bg-secondary/50 grid grid-cols-2 gap-3">
                  <div><Label className="text-xs">PR Name</Label><Input value={pr.name} onChange={e => { const n = [...prLinks]; n[i].name = e.target.value; setPrLinks(n); }} /></div>
                  <div><Label className="text-xs">Commission %</Label><Input type="number" min={0} max={100} value={pr.commission} onChange={e => { const n = [...prLinks]; n[i].commission = parseFloat(e.target.value) || 0; setPrLinks(n); }} /></div>
                </div>
              ))}
            </div>
            <div className="pt-4 border-t border-border">
              <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
                <div><p className="font-medium text-sm">Full Pass Only Event</p><p className="text-xs text-muted-foreground">Sticky seat + table reservations across days</p></div>
                <Switch checked={fullPassOnly} onCheckedChange={setFullPassOnly} />
              </div>
            </div>
          </>
        )}

        {/* Step 9 - Media */}
        {currentStep === 8 && (
          <>
            <h2 className="text-lg font-semibold">Media</h2>
            <div>
              <Label>Gallery Images</Label>
              <div className="mt-2 border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors cursor-pointer">
                <ImagePlus className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">Upload gallery images</p>
              </div>
            </div>
            <div>
              <Label>Promo Video Link (optional)</Label>
              <Input placeholder="https://youtube.com/..." className="mt-1" />
            </div>
          </>
        )}

        {/* Step 10 - Review */}
        {currentStep === 9 && (
          <>
            <h2 className="text-lg font-semibold">Review & Save</h2>
            <div className="space-y-3">
              <div className="p-4 rounded-lg bg-secondary/50">
                <p className="text-xs text-muted-foreground">Event Title</p>
                <p className="font-medium">{basics.title || "—"}</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/50">
                <p className="text-xs text-muted-foreground">Date</p>
                <p className="font-medium">{dateVenue.startDate || "—"} at {dateVenue.startTime || "—"}</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/50">
                <p className="text-xs text-muted-foreground">Venue</p>
                <p className="font-medium">{dateVenue.venue || "—"}</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/50">
                <p className="text-xs text-muted-foreground">Capacity</p>
                <p className="font-medium">{capacity.overall}</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/50">
                <p className="text-xs text-muted-foreground">Ticketing</p>
                <p className="font-medium">{ticketingMode === "seat-map" ? "Seat Map" : "Normal"} · {tickets.length} ticket type(s)</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/50">
                <p className="text-xs text-muted-foreground">Modules</p>
                <div className="flex gap-2 mt-1">
                  {passMode && <Badge variant="outline">Pass Mode</Badge>}
                  {tablesEnabled && <Badge variant="outline">Tables</Badge>}
                  {guestlistEnabled && <Badge variant="outline">Guestlist</Badge>}
                  {!passMode && !tablesEnabled && !guestlistEnabled && <span className="text-sm text-muted-foreground">None</span>}
                </div>
              </div>
              {!canPublish && <p className="text-sm text-destructive">⚠ You need at least 1 ticket type with capacity to publish.</p>}
            </div>
          </>
        )}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={prevStep} disabled={currentStep === 0}>Back</Button>
        <div className="flex gap-3">
          {currentStep === STEPS.length - 1 ? (
            <>
              <Button variant="outline" onClick={() => void saveDraft()} disabled={loading}>Save Draft</Button>
              <Button className="bg-primary hover:bg-primary/90" onClick={() => void saveAndReturnToList()} disabled={loading || !canPublish}>
                {loading ? "Submitting..." : "Submit for Approval"}
              </Button>
            </>
          ) : (
            <Button onClick={nextStep}>Next</Button>
          )}
        </div>
      </div>
    </div>
  );
}
