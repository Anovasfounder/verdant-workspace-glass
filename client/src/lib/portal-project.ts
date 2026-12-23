// Which of their projects a client is looking at, when the studio shares more than one.
import { persisted } from "./store";

/** A project id; "" until they pick, which means the one being worked on. */
export const portalProject = persisted<string>("verdant-portal-project:v1", "");
