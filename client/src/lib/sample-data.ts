import { demoSeeds } from "@/data/demo";
import { seedMeetings } from "@/data/meetings";
import { seedAutomations, seedConnections, seedSubscription, seedTickets } from "@/data/settings";
import { storeKeys } from "./session";
import { sampleDays, streakKey } from "@/data/rewards";

/** Starting values for the editable stores in /demo only. Real accounts start empty. */
export const sampleStoreSeeds: Record<string, unknown> = {
  [storeKeys.members]: demoSeeds.members,
  [storeKeys.projects]: demoSeeds.projects,
  [storeKeys.clients]: demoSeeds.clients,
  [storeKeys.meetings]: seedMeetings(),
  [storeKeys.connections]: seedConnections,
  [storeKeys.automations]: seedAutomations,
  [storeKeys.subscription]: seedSubscription,
  [storeKeys.tickets]: seedTickets,
  // 22 days in a row before today, so the demo opens on a 23-day Wildfire streak.
  [streakKey]: sampleDays(23).slice(0, -1),
};
