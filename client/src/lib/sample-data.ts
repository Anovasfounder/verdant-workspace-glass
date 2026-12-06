import { demoSeeds } from "@/data/demo";
import { storeKeys } from "./session";

/** Starting values for the editable stores (members, projects, clients) when sample data is on. */
export const sampleStoreSeeds: Record<string, unknown> = {
  [storeKeys.members]: demoSeeds.members,
  [storeKeys.projects]: demoSeeds.projects,
  [storeKeys.clients]: demoSeeds.clients,
};
