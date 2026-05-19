import { Link } from "@/components/RouterLink";
import { FooterReplica } from "@/components/FooterReplica";

/**
 * App footer: uses the premium FooterReplica (cream/dark block, overlapping logo, decorative lines).
 * Wrapper adds top spacing so the overlapping logo is not cut off.
 */
export const Footer = () => {
  return (
    <div className="footer-replica-spacer">
      <FooterReplica />
    </div>
  );
};
