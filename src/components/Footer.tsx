import { FooterReplica } from "@/components/FooterReplica";

interface FooterProps {
  /** Accepted for compatibility with existing call sites (light organizer-link styling hint). */
  organizerLinkLight?: boolean;
  /** Override the centered top emblem image — e.g. the cream IAMO emblem on /organizer/auth. */
  emblemSrc?: string;
}

/**
 * App footer: uses the premium FooterReplica (cream/dark block, overlapping logo, decorative lines).
 * Wrapper adds top spacing so the overlapping logo is not cut off.
 */
export const Footer = ({ emblemSrc }: FooterProps = {}) => {
  return (
    <div className="footer-replica-spacer">
      <FooterReplica logoSrc={emblemSrc} />
    </div>
  );
};
