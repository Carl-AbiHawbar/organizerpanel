import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Wallet, DollarSign, Download, Plus, CheckCircle, Clock, XCircle, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { fetchOrganizerWallet } from "@/services/organizerApi";

const payoutDestinations = [
  { id: "1", type: "Bank Transfer", details: "•••• 4567 - Chase Bank" },
  { id: "2", type: "Wish Money", details: "wallet@wish.com" },
  { id: "3", type: "Neo-to-Neo", details: "neo:org123" },
];

const withdrawals = [
  { id: "W001", amount: 5000, destination: "Bank Transfer", phone: "+1555-0100", note: "Monthly payout", status: "paid", date: "2025-01-20" },
  { id: "W002", amount: 3200, destination: "Wish Money", phone: "+1555-0100", note: "", status: "approved", date: "2025-01-25" },
  { id: "W003", amount: 1500, destination: "Bank Transfer", phone: "+1555-0100", note: "Urgent", status: "pending", date: "2025-01-28" },
  { id: "W004", amount: 800, destination: "Neo-to-Neo", phone: "+1555-0100", note: "", status: "rejected", date: "2025-01-15" },
];

const statusStyles: Record<string, { color: string; icon: typeof CheckCircle }> = {
  paid: { color: "bg-success/10 text-success", icon: CheckCircle },
  approved: { color: "bg-primary/10 text-primary", icon: AlertCircle },
  pending: { color: "bg-amber-100 text-amber-700", icon: Clock },
  rejected: { color: "bg-destructive/10 text-destructive", icon: XCircle },
};

export default function VendorFinance() {
  const { toast } = useToast();
  const [availableBalance, setAvailableBalance] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const w = await fetchOrganizerWallet();
        if (!cancelled) setAvailableBalance(w.balance);
      } catch (e) {
        if (!cancelled) toast({ title: e instanceof Error ? e.message : "Could not load wallet", variant: "destructive" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [toast]);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [selectedDest, setSelectedDest] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");

  const handleWithdraw = () => {
    if (!withdrawAmount || !selectedDest) {
      toast({ title: "Fill in amount and destination", variant: "destructive" });
      return;
    }
    toast({ title: "Withdrawal requested", description: `$${withdrawAmount} to ${selectedDest}` });
    setWithdrawAmount("");
    setNote("");
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold">Finance</h1>
          <p className="text-muted-foreground">Wallet, withdrawals, and payout destinations</p>
        </div>
        <Button variant="outline"><Download className="h-4 w-4 mr-2" /> Download Statement</Button>
      </div>

      {/* Wallet */}
      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-lg bg-primary/10"><Wallet className="h-6 w-6 text-primary" /></div>
          <div>
            <p className="text-sm text-muted-foreground">Available Balance</p>
            <p className="text-3xl font-bold">${availableBalance.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Withdraw */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <h2 className="font-semibold">Request Withdrawal</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label>Amount ($)</Label>
            <div className="flex gap-2 mt-1">
              <Input type="number" min={0} max={availableBalance} placeholder="0.00" value={withdrawAmount} onChange={e => setWithdrawAmount(e.target.value)} />
              <Button variant="outline" size="sm" onClick={() => setWithdrawAmount(availableBalance.toString())}>Max</Button>
            </div>
          </div>
          <div>
            <Label>Payout Destination</Label>
            <Select value={selectedDest} onValueChange={setSelectedDest}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Select destination" /></SelectTrigger>
              <SelectContent>
                {payoutDestinations.map(d => (
                  <SelectItem key={d.id} value={d.type}>{d.type} — {d.details}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div><Label>Phone</Label><Input placeholder="+1 555-0100" value={phone} onChange={e => setPhone(e.target.value)} className="mt-1" /></div>
          <div><Label>Note (optional)</Label><Input placeholder="Add a note..." value={note} onChange={e => setNote(e.target.value)} className="mt-1" /></div>
        </div>
        <Button className="bg-primary hover:bg-primary/90" onClick={handleWithdraw}>Request Withdrawal</Button>
      </div>

      {/* Payout Destinations */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Payout Destinations</h2>
          <Button variant="outline" size="sm"><Plus className="h-3 w-3 mr-1" /> Add Destination</Button>
        </div>
        <div className="space-y-2">
          {payoutDestinations.map(d => (
            <div key={d.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
              <div><p className="text-sm font-medium">{d.type}</p><p className="text-xs text-muted-foreground">{d.details}</p></div>
              <Button variant="ghost" size="sm" className="text-xs">Edit</Button>
            </div>
          ))}
        </div>
      </div>

      {/* Withdrawal History */}
      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border"><h2 className="font-semibold">Withdrawal History</h2></div>
        <Table>
          <TableHeader>
            <TableRow className="border-border">
              <TableHead>ID</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Destination</TableHead>
              <TableHead className="hidden md:table-cell">Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {withdrawals.map(w => {
              const s = statusStyles[w.status];
              const Icon = s.icon;
              return (
                <TableRow key={w.id} className="border-border">
                  <TableCell className="font-mono text-xs">{w.id}</TableCell>
                  <TableCell className="font-semibold">${w.amount.toLocaleString()}</TableCell>
                  <TableCell className="text-sm">{w.destination}</TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-muted-foreground">{new Date(w.date).toLocaleDateString()}</TableCell>
                  <TableCell><Badge variant="secondary" className={s.color}><Icon className="h-3 w-3 mr-1" />{w.status}</Badge></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
