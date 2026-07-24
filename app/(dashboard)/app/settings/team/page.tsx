import { Mail, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InviteForm } from "@/components/settings/invite-form";
import { requireSession, canManage } from "@/lib/authz";
import { listMembers, listOutbox } from "@/lib/data";
import { fmtDate, fmtDateTime, initials } from "@/lib/format";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export const metadata = { title: "Team" };

const ROLE_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  owner: "default",
  admin: "secondary",
  viewer: "outline",
};

const OUTBOX_STATUS_VARIANT: Record<string, "success" | "secondary" | "destructive" | "outline"> = {
  sent: "success",
  queued: "secondary",
  noop: "outline",
  error: "destructive",
};

export default async function TeamPage() {
  const s = await requireSession();
  const manage = canManage(s.role);
  const [members, outbox] = await Promise.all([listMembers(s.orgId), listOutbox(s.orgId, 20)]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Team</h1>
        <p className="text-sm text-muted-foreground">
          Members with access to this workspace, and pending invitations.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <h2 className="text-lg font-semibold">Members</h2>
          {members.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No members yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map(({ membership, user }) => (
                  <TableRow key={membership.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <Avatar className="size-6">
                          <AvatarFallback className="text-[10px]">{initials(user.name)}</AvatarFallback>
                        </Avatar>
                        {user.name}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{user.email}</TableCell>
                    <TableCell>
                      <Badge variant={ROLE_VARIANT[membership.role] ?? "outline"}>{membership.role}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{fmtDate(membership.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Invite a teammate</h2>
            <p className="text-sm text-muted-foreground">
              Give someone view-only or admin access to this workspace.
            </p>
          </div>
          {manage ? (
            <InviteForm />
          ) : (
            <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              You have view-only access. Ask an owner or admin to invite teammates.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <Mail className="size-4 text-muted-foreground" />
            <h2 className="text-lg font-semibold">Pending invitations / email outbox</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            In the demo, invitation emails are recorded here instead of being sent.
          </p>
          {outbox.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Users className="size-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No invitations sent yet.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>To</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {outbox.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">{o.to}</TableCell>
                    <TableCell className="max-w-72 truncate text-muted-foreground">{o.subject}</TableCell>
                    <TableCell>
                      <Badge variant={OUTBOX_STATUS_VARIANT[o.status] ?? "outline"}>{o.status}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{fmtDateTime(o.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
