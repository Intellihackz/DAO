import { z } from "zod";

/** How many people Intuition's Discord has, and how many are there now. */
export interface DiscordCrowd {
  members: number;
  online: number;
}

const inviteSchema = z.object({
  approximate_member_count: z.number().int().nonnegative(),
  approximate_presence_count: z.number().int().nonnegative(),
});

/** What Discord says of the server an invitation leads to. */
export function crowdOf(answer: unknown): DiscordCrowd {
  const invite = inviteSchema.parse(answer);
  return {
    members: invite.approximate_member_count,
    online: invite.approximate_presence_count,
  };
}
