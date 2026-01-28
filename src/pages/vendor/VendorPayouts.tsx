import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DollarSign, Clock, CheckCircle, AlertCircle, Download, Wallet, TrendingUp } from "lucide-react";

interface Payout {
  id: string;
  period: string;
  amount: number;
  fees: number;
  netAmount: number;
  status: "paid" | "pending" | "processing";
  paidDate: string | null;
}

const mockPayouts: Payout[] = [
  { id: "PAY001", period: "Jan 1-15, 2025", amount: 12500, fees: 312.50, netAmount: 12187.50, status: "paid", paidDate: "2025-01-20" },
  { id: "PAY002", period: "Jan 16-31, 2025", amount: 8750, fees: 218.75, netAmount: 8531.25, status: "processing", paidDate: null },
  { id: "PAY003", period: "Dec 16-31, 2024", amount: 15200, fees: 380, netAmount: 14820, status: "paid", paidDate: "2025-01-05" },
  { id: "PAY004", period: "Dec 1-15, 2024", amount: 9800, fees: 245, netAmount: 9555, status: "paid", paidDate: "2024-12-20" },
];

const statusConfig = {
  paid: { color: "bg-success/10 text-success", icon: CheckCircle },
  pending: { color: "bg-accent/10 text-accent", icon: Clock },
  processing: { color: "bg-primary/10 text-primary", icon: AlertCircle },
};

export default function VendorPayouts() {
  const totalEarnings = mockPayouts.reduce((sum, p) => sum + p.netAmount, 0);
  const pendingPayout = mockPayouts.filter(p => p.status !== "paid").reduce((sum, p) => sum + p.netAmount, 0);
  const totalPaid = mockPayouts.filter(p => p.status === "paid").reduce((sum, p) => sum + p.netAmount, 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold">Payouts</h1>
          <p className="text-muted-foreground">Track your earnings and payout history</p>
        </div>
        <Button variant="outline">
          <Download className="h-4 w-4 mr-2" />
          Download Statement
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-success/10">
              <Wallet className="h-5 w-5 text-success" />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">Total Paid Out</p>
          <p className="text-2xl font-bold">${totalPaid.toLocaleString()}</p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Clock className="h-5 w-5 text-primary" />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">Pending Payout</p>
          <p className="text-2xl font-bold">${pendingPayout.toLocaleString()}</p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-accent/10">
              <TrendingUp className="h-5 w-5 text-accent" />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">Total Earnings</p>
          <p className="text-2xl font-bold">${totalEarnings.toLocaleString()}</p>
        </div>
      </div>

      {/* Payout Schedule Info */}
      <div className="glass-card rounded-xl p-5">
        <div className="flex items-start gap-4">
          <div className="p-2 rounded-lg bg-primary/10">
            <DollarSign className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold mb-1">Payout Schedule</h3>
            <p className="text-sm text-muted-foreground">
              Payouts are processed bi-weekly, typically 7-10 business days after each period ends. 
              Funds are transferred directly to your registered bank account.
            </p>
          </div>
        </div>
      </div>

      {/* Payouts Table */}
      <div className="glass-card rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">Payout History</h2>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead>Period</TableHead>
              <TableHead>Gross Amount</TableHead>
              <TableHead className="hidden md:table-cell">Platform Fee</TableHead>
              <TableHead>Net Amount</TableHead>
              <TableHead className="hidden sm:table-cell">Paid Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mockPayouts.map((payout) => {
              const StatusIcon = statusConfig[payout.status].icon;
              return (
                <TableRow key={payout.id} className="border-border">
                  <TableCell className="font-medium">{payout.period}</TableCell>
                  <TableCell>${payout.amount.toLocaleString()}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">
                    -${payout.fees.toLocaleString()}
                  </TableCell>
                  <TableCell className="font-semibold">${payout.netAmount.toLocaleString()}</TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground">
                    {payout.paidDate ? new Date(payout.paidDate).toLocaleDateString() : "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className={statusConfig[payout.status].color}>
                      <StatusIcon className="h-3 w-3 mr-1" />
                      {payout.status.charAt(0).toUpperCase() + payout.status.slice(1)}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
