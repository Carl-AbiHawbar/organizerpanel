import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShieldOff } from "lucide-react";
import { ORG_DISPLAY } from "@/lib/organizerBrand";

export default function VendorAccessDenied() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-8">
      <div className="vendor-panel max-w-md w-full text-center p-8 sm:p-10 space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#AA2C1F]/20 border border-[#E04A2F]/30 flex items-center justify-center">
          <ShieldOff className="h-7 w-7 text-[#E04A2F]" />
        </div>
        <h1 className="text-xl font-bold text-[#F5EDE8]" style={{ fontFamily: ORG_DISPLAY }}>
          Access denied
        </h1>
        <p className="text-sm text-[#C4B0A8] font-light leading-relaxed">
          You don&apos;t have access to this module. Ask your organizer admin to update your permissions under{" "}
          <strong className="text-[#E5D4CC]">Users &amp; Permissions</strong>, then refresh.
        </p>
        <Button asChild className="bg-gradient-to-r from-[#AA2C1F] to-[#E04A2F] border-0 text-white hover:opacity-90">
          <Link to="/vendor/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
