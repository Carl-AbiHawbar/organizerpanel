import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function VendorAccessDenied() {
  return (
    <div className="p-8 max-w-lg mx-auto text-center space-y-4">
      <h1 className="text-2xl font-heading font-bold">Access denied</h1>
      <p className="text-muted-foreground">
        You don&apos;t have access to this area. Ask your organizer admin to update your permissions under Users &amp; Permissions.
      </p>
      <Button asChild variant="outline">
        <Link to="/vendor/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  );
}
