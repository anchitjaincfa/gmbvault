"use client";

import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inviteMember } from "@/lib/actions";

export function InviteForm() {
  return (
    <form action={inviteMember} className="flex flex-wrap items-end gap-3">
      <div className="min-w-56 flex-1 space-y-2">
        <Label htmlFor="inviteEmail">Email</Label>
        <Input id="inviteEmail" name="email" type="email" placeholder="teammate@business.com" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="inviteRole">Role</Label>
        <Select name="role" defaultValue="viewer">
          <SelectTrigger id="inviteRole" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="viewer">Viewer</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button type="submit">
        <UserPlus className="size-4" /> Send invite
      </Button>
    </form>
  );
}
