import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Building2, CreditCard, Bell, Shield } from "lucide-react";

export default function VendorSettings() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const [profile, setProfile] = useState({
    organizationName: localStorage.getItem('organizerName') || "My Organization",
    email: localStorage.getItem('organizerEmail') || "organizer@example.com",
    phone: "+1 555-0100",
    description: "We organize amazing events for our community.",
    website: "https://myevents.com",
  });

  const [notifications, setNotifications] = useState({
    emailOrders: true,
    emailMarketing: false,
    smsOrders: true,
  });

  const handleSaveProfile = async () => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 500));
    localStorage.setItem('organizerName', profile.organizationName);
    toast({ title: "Profile updated successfully" });
    setLoading(false);
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold">Settings</h1>
        <p className="text-[#b8a098]">Manage your account and preferences</p>
      </div>

      {/* Organization Profile */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg bg-primary/10">
            <Building2 className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-lg font-semibold">Organization Profile</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="orgName">Organization Name</Label>
            <Input
              id="orgName"
              value={profile.organizationName}
              onChange={(e) => setProfile({ ...profile, organizationName: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              value={profile.website}
              onChange={(e) => setProfile({ ...profile, website: e.target.value })}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            rows={3}
            value={profile.description}
            onChange={(e) => setProfile({ ...profile, description: e.target.value })}
          />
        </div>

        <Button onClick={handleSaveProfile} disabled={loading} className="bg-primary hover:bg-primary/90">
          {loading ? "Saving..." : "Save Changes"}
        </Button>
      </div>

      {/* Payout Settings */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg bg-success/10">
            <CreditCard className="h-5 w-5 text-success" />
          </div>
          <h2 className="text-lg font-semibold">Payout Settings</h2>
        </div>

        <div className="p-4 rounded-lg bg-background/50">
          <p className="text-sm text-muted-foreground mb-2">Bank Account</p>
          <p className="font-medium">•••• •••• •••• 4567</p>
          <p className="text-xs text-muted-foreground mt-1">Chase Bank - Checking</p>
        </div>

        <Button variant="outline" size="sm" className="border-[#E5D4CC]/25 text-[#F5EDE8] bg-[#2a1612] hover:bg-[#3a2018]">
          Update Payout Method
        </Button>
      </div>

      {/* Notifications */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg bg-accent/10">
            <Bell className="h-5 w-5 text-accent" />
          </div>
          <h2 className="text-lg font-semibold">Notifications</h2>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">Order Notifications (Email)</p>
              <p className="text-xs text-muted-foreground">Receive emails for new orders</p>
            </div>
            <Switch
              checked={notifications.emailOrders}
              onCheckedChange={(checked) => setNotifications({ ...notifications, emailOrders: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">Order Notifications (SMS)</p>
              <p className="text-xs text-muted-foreground">Receive SMS for new orders</p>
            </div>
            <Switch
              checked={notifications.smsOrders}
              onCheckedChange={(checked) => setNotifications({ ...notifications, smsOrders: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">Marketing Emails</p>
              <p className="text-xs text-muted-foreground">Receive tips and product updates</p>
            </div>
            <Switch
              checked={notifications.emailMarketing}
              onCheckedChange={(checked) => setNotifications({ ...notifications, emailMarketing: checked })}
            />
          </div>
        </div>
      </div>

      {/* Security */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg bg-destructive/10">
            <Shield className="h-5 w-5 text-destructive" />
          </div>
          <h2 className="text-lg font-semibold">Security</h2>
        </div>

        <div className="flex items-center justify-between p-4 rounded-lg bg-background/50">
          <div>
            <p className="font-medium text-sm">Password</p>
            <p className="text-xs text-[#b8a098]">Last changed 30 days ago</p>
          </div>
          <Button variant="outline" size="sm" className="border-[#E5D4CC]/25 text-[#F5EDE8] bg-[#2a1612] hover:bg-[#3a2018]">
            Change Password
          </Button>
        </div>

        <div className="flex items-center justify-between p-4 rounded-lg bg-background/50">
          <div>
            <p className="font-medium text-sm">Two-Factor Authentication</p>
            <p className="text-xs text-[#b8a098]">Add an extra layer of security</p>
          </div>
          <Button variant="outline" size="sm" className="border-[#E5D4CC]/25 text-[#F5EDE8] bg-[#2a1612] hover:bg-[#3a2018]">
            Enable 2FA
          </Button>
        </div>
      </div>
    </div>
  );
}
