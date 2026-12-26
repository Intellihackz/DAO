import { QUEST_ADMINS } from "@/lib/constants";

/** Whether an address is a quest admin's (glossary, Admin). */
export const isAdmin = (address: string): boolean =>
  QUEST_ADMINS.includes(address.toLowerCase());
