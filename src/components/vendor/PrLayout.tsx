import { Outlet, Navigate } from "react-router-dom";
import { useOrganizer } from "@/contexts/OrganizerContext";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Megaphone, LogOut } from "lucide-react";
import { clearOrganizerSession } from "@/services/api";
import { redirectToOrganizerAuth } from "@/lib/organizerAuth";

export default function PrLayout() {
  const { me, loading } = useOrganizer();

  if (!loading && me && me.user.role !== "pr") {
    return <Navigate to="/vendor/pr" replace />;
  }

  const signOut = () => {
    clearOrganizerSession();
    redirectToOrganizerAuth(window.location.origin + "/pr");
  };

  return (
    <div className="min-h-screen vendor-organizer-console text-tzc-e8e8c4">
      <div className="vendor-console-glow" aria-hidden />
      <header className="relative z-10 border-b border-tzc-f6f6d6/10 bg-black/40 backdrop-blur-md">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone className="h-5 w-5 text-primary shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">PR portal</p>
              <p className="text-[11px] text-tzc-9c9c78 break-words">{me?.user.displayName || me?.org.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <Button variant="outline" size="sm" className="h-9 shrink-0" onClick={signOut}>
              <LogOut className="h-3.5 w-3.5 mr-1.5" /> Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="relative z-10 max-w-3xl mx-auto p-4 sm:p-6">
        <Outlet />
      </main>
    </div>
  );
}
