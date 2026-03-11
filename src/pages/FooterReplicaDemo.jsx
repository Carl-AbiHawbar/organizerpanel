import React from "react";
import { FooterReplica } from "@/components/FooterReplica";

/**
 * Standalone demo to preview FooterReplica alone.
 * Desktop only (~1440px). Cream background, footer at bottom with overlapping logo.
 */
export default function FooterReplicaDemo() {
  return (
    <section className="footer-replica-section">
      <div className="footer-replica-wrapper">
        <FooterReplica />
      </div>
    </section>
  );
}
