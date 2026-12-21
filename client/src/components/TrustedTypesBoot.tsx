"use client";

// Importing the module installs the Trusted Types default policy as soon as the browser bundle
// for the root layout runs. Renders nothing.
import "@/lib/trusted-types";

export function TrustedTypesBoot() {
  return null;
}
