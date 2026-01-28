import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Trash2, ImagePlus } from "lucide-react";

interface TicketType {
  id: string;
  name: string;
  price: number;
  capacity: number;
  description: string;
}

export default function VendorCreateEvent() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const [eventData, setEventData] = useState({
    title: "",
    description: "",
    date: "",
    time: "",
    venue: "",
    address: "",
    category: "",
  });

  const [ticketTypes, setTicketTypes] = useState<TicketType[]>([
    { id: "1", name: "General Admission", price: 0, capacity: 100, description: "" },
  ]);

  const addTicketType = () => {
    setTicketTypes([
      ...ticketTypes,
      { id: Date.now().toString(), name: "", price: 0, capacity: 50, description: "" },
    ]);
  };

  const removeTicketType = (id: string) => {
    if (ticketTypes.length > 1) {
      setTicketTypes(ticketTypes.filter((t) => t.id !== id));
    }
  };

  const updateTicketType = (id: string, field: keyof TicketType, value: string | number) => {
    setTicketTypes(
      ticketTypes.map((t) => (t.id === id ? { ...t, [field]: value } : t))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!eventData.title || !eventData.date || !eventData.venue) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 500));
    
    toast({
      title: "Event created successfully!",
      description: "Your event is now live and ready for ticket sales.",
    });
    
    navigate("/vendor/events");
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link to="/vendor/events">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-heading font-bold">Create Event</h1>
          <p className="text-muted-foreground">Fill in the details to create your event</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="glass-card rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold">Event Details</h2>
          
          {/* Event Image */}
          <div>
            <Label>Event Image</Label>
            <div className="mt-2 border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors cursor-pointer">
              <ImagePlus className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">Click to upload or drag and drop</p>
              <p className="text-xs text-muted-foreground mt-1">PNG, JPG up to 5MB</p>
            </div>
          </div>

          <div>
            <Label htmlFor="title">Event Title *</Label>
            <Input
              id="title"
              placeholder="Enter event title"
              value={eventData.title}
              onChange={(e) => setEventData({ ...eventData, title: e.target.value })}
              required
            />
          </div>

          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Describe your event..."
              rows={4}
              value={eventData.description}
              onChange={(e) => setEventData({ ...eventData, description: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                value={eventData.date}
                onChange={(e) => setEventData({ ...eventData, date: e.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="time">Start Time *</Label>
              <Input
                id="time"
                type="time"
                value={eventData.time}
                onChange={(e) => setEventData({ ...eventData, time: e.target.value })}
                required
              />
            </div>
          </div>

          <div>
            <Label htmlFor="venue">Venue *</Label>
            <Input
              id="venue"
              placeholder="Venue name"
              value={eventData.venue}
              onChange={(e) => setEventData({ ...eventData, venue: e.target.value })}
              required
            />
          </div>

          <div>
            <Label htmlFor="address">Address</Label>
            <Input
              id="address"
              placeholder="Full address"
              value={eventData.address}
              onChange={(e) => setEventData({ ...eventData, address: e.target.value })}
            />
          </div>
        </div>

        {/* Ticket Types */}
        <div className="glass-card rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Ticket Types</h2>
            <Button type="button" variant="outline" size="sm" onClick={addTicketType}>
              <Plus className="h-4 w-4 mr-2" />
              Add Ticket
            </Button>
          </div>

          <div className="space-y-4">
            {ticketTypes.map((ticket, index) => (
              <div key={ticket.id} className="p-4 rounded-lg bg-background/50 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Ticket Type {index + 1}</span>
                  {ticketTypes.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => removeTicketType(ticket.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <Label>Name</Label>
                    <Input
                      placeholder="e.g., General Admission"
                      value={ticket.name}
                      onChange={(e) => updateTicketType(ticket.id, "name", e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Price ($)</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={ticket.price || ""}
                      onChange={(e) => updateTicketType(ticket.id, "price", parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label>Capacity</Label>
                    <Input
                      type="number"
                      min="1"
                      placeholder="100"
                      value={ticket.capacity || ""}
                      onChange={(e) => updateTicketType(ticket.id, "capacity", parseInt(e.target.value) || 0)}
                    />
                  </div>
                </div>

                <div>
                  <Label>Description (optional)</Label>
                  <Input
                    placeholder="What's included with this ticket?"
                    value={ticket.description}
                    onChange={(e) => updateTicketType(ticket.id, "description", e.target.value)}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-4">
          <Button type="submit" className="bg-primary hover:bg-primary/90" disabled={loading}>
            {loading ? "Creating..." : "Create Event"}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate("/vendor/events")}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
