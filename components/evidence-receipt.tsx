import { CheckCircle2, Fingerprint, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface Verdict {
  hashValid: boolean;
  signatureValid: boolean;
  chainValid: boolean;
  ok: boolean;
}

export interface EvidenceReceiptProps {
  sequence: number;
  contentHash: string;
  previousHash: string | null;
  signature: string;
  signatureAlgorithm: string;
  signingKeyId: string;
  capturedAt?: string | null;
  verdict?: Verdict;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_1fr] items-start gap-2 py-1.5">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-all font-mono text-xs">{value}</span>
    </div>
  );
}

function VerdictBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <Badge variant={ok ? "success" : "destructive"} className="gap-1">
      {ok ? <CheckCircle2 className="size-3" /> : <XCircle className="size-3" />}
      {label}
    </Badge>
  );
}

export function EvidenceReceipt(props: EvidenceReceiptProps) {
  const { verdict } = props;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Fingerprint className="size-4" /> Evidence receipt
          {verdict && (
            <span className="ml-auto">
              {verdict.ok ? <VerdictBadge ok label="Chain verified" /> : <VerdictBadge ok={false} label="Verification failed" />}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm">
        <Row label="Sequence" value={`#${props.sequence}`} />
        {props.capturedAt && <Row label="Captured at" value={props.capturedAt} />}
        <Row label="Content hash" value={props.contentHash} />
        <Row label="Previous hash" value={props.previousHash ?? "— (genesis)"} />
        <Row label="Signature" value={`${props.signatureAlgorithm.toLowerCase()}:${props.signature}`} />
        <Row label="Signing key" value={props.signingKeyId} />
        {verdict && (
          <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
            <VerdictBadge ok={verdict.hashValid} label="Hash intact" />
            <VerdictBadge ok={verdict.signatureValid} label="Signature valid" />
            <VerdictBadge ok={verdict.chainValid} label="Chain linked" />
          </div>
        )}
        <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">
          Attests GMBVault-verified integrity. Independent third-party notarization (published key + transparency
          log) is on the roadmap.
        </p>
      </CardContent>
    </Card>
  );
}
