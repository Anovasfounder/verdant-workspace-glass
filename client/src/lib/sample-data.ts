import { demoSeeds, demoWorkspace } from "@/data/demo";
import { demoPipeline } from "@/data/demo/pipeline";
import { demoChatSeeds, demoChatsKey, demoFilesKey, storyClient, storyFiles, storyProject, withStory } from "@/data/demo/story";
import { seedMeetings } from "@/data/meetings";
import { seedAutomations, seedConnections, seedSubscription, seedTickets } from "@/data/settings";
import { storeKeys } from "./session";

/** Starting values for the editable stores in /demo only. Real accounts start empty. */
export const sampleStoreSeeds: Record<string, unknown> = {
  [storeKeys.members]: demoSeeds.members,
  [storeKeys.projects]: [...demoSeeds.projects, storyProject],
  [storeKeys.clients]: [...demoSeeds.clients, storyClient],
  [storeKeys.meetings]: seedMeetings(),
  [storeKeys.connections]: seedConnections,
  [storeKeys.automations]: seedAutomations,
  [storeKeys.subscription]: seedSubscription,
  [storeKeys.tickets]: seedTickets,
  [storeKeys.pipeline]: withStory(demoPipeline),
  [demoChatsKey]: demoChatSeeds,
  [demoFilesKey]: storyFiles,
  [storeKeys.methods]: demoWorkspace.money.methods,
  [storeKeys.business]: { services: demoWorkspace.marketing.page.services, gst: true },
};
