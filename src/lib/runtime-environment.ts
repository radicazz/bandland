import { isSampleContentMode } from "@/lib/sample-content";

export type DataNamespace = "production" | "development";

/** Why this deployment cannot save content, or null when it can. */
export function getReadOnlyReason(): string | null {
  if (process.env.VERCEL_ENV === "preview") return "Preview deployments are read-only.";
  if (isSampleContentMode()) return "Sample content is read-only.";
  return null;
}

export class ReadOnlyDeploymentError extends Error {
  constructor(message = getReadOnlyReason() ?? "This deployment is read-only.") {
    super(message);
    this.name = "ReadOnlyDeploymentError";
  }
}

export function getDataNamespace(): DataNamespace {
  return process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview"
    ? "production"
    : "development";
}

/** Preview deployments and local sample-content mode never write content or media. */
export function isReadOnlyDeployment() {
  return getReadOnlyReason() !== null;
}

export function requireWritableDeployment() {
  if (isReadOnlyDeployment()) {
    throw new ReadOnlyDeploymentError();
  }
}
