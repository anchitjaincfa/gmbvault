import { notFound } from "next/navigation";
import { requireSession } from "@/lib/authz";
import { getPacket, getIncident, getSnapshot } from "@/lib/data";
import { verifySnapshotReceipt } from "@/lib/verify";
import type { PacketManifest } from "@/lib/packets";
import { Logo } from "@/components/logo";
import { RenderedSnapshot } from "@/components/rendered-snapshot";
import { EvidenceReceipt } from "@/components/evidence-receipt";
import { PrintButton } from "@/components/print-button";
import { fmtDate, fmtDateTime, SEVERITY_LABELS } from "@/lib/format";
import type { SnapshotStateV1 } from "@/lib/gbp/types";

export const metadata = { title: "Print packet" };

interface ExhibitInfo {
  id: string;
  sequence: number;
  takenAt: string | Date;
}

interface ChangeInfo {
  id: string;
  type: string;
  severity: string;
  fieldPath?: string | null;
}

export default async function PrintPacketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireSession();
  const data = await getPacket(s.orgId, id);
  if (!data) notFound();
  const { packet, profile, versions } = data;

  const latestVersion = versions[0] ?? null;
  const manifest = (latestVersion?.manifest as PacketManifest | undefined) ?? null;

  let exhibits: ExhibitInfo[] = [];
  let changeList: ChangeInfo[] = [];

  if (manifest) {
    exhibits = manifest.snapshots.map((sn) => ({ id: sn.id, sequence: sn.sequence, takenAt: sn.takenAt }));
    changeList = manifest.changes.map((c) => ({ id: c.id, type: c.type, severity: c.severity }));
  } else if (packet.incidentId) {
    const inc = await getIncident(s.orgId, packet.incidentId);
    if (inc) {
      const snaps = [inc.baseline, inc.incidentSnap].filter(Boolean) as NonNullable<typeof inc.baseline>[];
      exhibits = snaps.map((sn) => ({ id: sn.id, sequence: sn.sequence, takenAt: sn.takenAt }));
      changeList = inc.changes.map((c) => ({ id: c.id, type: c.type, severity: c.severity, fieldPath: c.fieldPath }));
    }
  }

  const exhibitData = await Promise.all(
    exhibits.map(async (ex) => {
      const [full, receipt] = await Promise.all([getSnapshot(ex.id), verifySnapshotReceipt(ex.id)]);
      return { ...ex, state: (full?.state as SnapshotStateV1 | undefined) ?? null, receipt };
    }),
  );

  return (
    <div className="min-h-dvh bg-white text-black">
      <div className="mx-auto max-w-3xl px-6 py-10 print:px-0 print:py-0">
        <div className="no-print mb-6 flex justify-end">
          <PrintButton />
        </div>

        <header className="mb-8 border-b border-black/20 pb-6" style={{ pageBreakInside: "avoid" }}>
          <Logo />
          <p className="mt-3 text-sm uppercase tracking-wide text-black/60">
            Google Business Profile — Evidence Packet
          </p>
          <h1 className="mt-1 text-2xl font-bold">{packet.title}</h1>
          <p className="mt-1 text-sm text-black/70">
            {profile?.name} {profile?.externalLocationId ? `· Location ID ${profile.externalLocationId}` : ""}
          </p>
          <p className="mt-1 text-xs text-black/50">Generated {fmtDate(new Date())}</p>
        </header>

        {packet.coverLetter && (
          <section className="mb-8" style={{ pageBreakInside: "avoid" }}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-black/60">Cover letter</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{packet.coverLetter}</p>
          </section>
        )}

        {exhibitData.length === 0 ? (
          <p className="text-sm text-black/60">No evidence has been attached to this packet yet.</p>
        ) : (
          exhibitData.map((ex, i) => (
            <section key={ex.id} className="mb-10" style={{ pageBreakInside: "avoid" }}>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-black/60">
                Exhibit {i + 1} — captured {fmtDateTime(ex.takenAt)}
              </h2>
              {ex.state ? (
                <div className="mb-4">
                  <RenderedSnapshot state={ex.state} />
                </div>
              ) : (
                <p className="mb-4 text-sm text-black/60">Snapshot data unavailable.</p>
              )}
              {ex.receipt && (
                <EvidenceReceipt
                  sequence={ex.receipt.snapshot.sequence}
                  contentHash={ex.receipt.snapshot.contentHash}
                  previousHash={ex.receipt.snapshot.previousHash}
                  signature={ex.receipt.snapshot.signature}
                  signatureAlgorithm={ex.receipt.snapshot.signatureAlgorithm}
                  signingKeyId={ex.receipt.snapshot.signingKeyId}
                  capturedAt={fmtDateTime(ex.receipt.snapshot.takenAt)}
                  verdict={ex.receipt.verdict}
                />
              )}
            </section>
          ))
        )}

        {changeList.length > 0 && (
          <section className="mb-10" style={{ pageBreakInside: "avoid" }}>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-black/60">Detected changes</h2>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/20 text-left">
                  <th className="py-1.5 pr-3 font-medium">Type</th>
                  <th className="py-1.5 pr-3 font-medium">Field</th>
                  <th className="py-1.5 font-medium">Severity</th>
                </tr>
              </thead>
              <tbody>
                {changeList.map((c) => (
                  <tr key={c.id} className="border-b border-black/10">
                    <td className="py-1.5 pr-3">{c.type.replace(/_/g, " ")}</td>
                    <td className="py-1.5 pr-3 text-black/60">{c.fieldPath ?? "—"}</td>
                    <td className="py-1.5">{SEVERITY_LABELS[c.severity] ?? c.severity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <footer className="mt-12 border-t border-black/20 pt-4 text-xs text-black/50">
          This document was generated by GMBVault, an independent evidence-vault service for Google Business
          Profiles. It is not affiliated with, endorsed by, or issued by Google. It attests GMBVault-verified
          integrity of the captured data, not third-party notarization.
        </footer>
      </div>
    </div>
  );
}
