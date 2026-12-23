import { useOutletContext } from "react-router-dom";
import type { MyProject } from "../api/projects";

/** What the workspace shares with the page inside it. */
export interface WorkspaceContext {
  /** The apps the user can open. */
  apps: MyProject[];
  /** True until the list of apps has arrived. */
  loadingApps: boolean;
}

export const useWorkspace = () => useOutletContext<WorkspaceContext>();
