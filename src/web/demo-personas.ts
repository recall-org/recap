import {
  PAYLOAD_SCHEMA_VERSION,
  type PersonaData,
  type RewindPayload
} from "../contracts/payload.js";
import { demoPersona } from "./demo/polyglot.js";
import { coldPersona, singlePersona } from "./demo/variants.js";

export const DEMO_PERSONAS: Record<string, PersonaData> = {
  demo: demoPersona,
  cold: coldPersona,
  single: singlePersona
};

export function buildDemoPayload(): RewindPayload {
  return {
    schema_version: PAYLOAD_SCHEMA_VERSION,
    mode: "demo",
    default_persona: "demo",
    extracted_seconds: 0.28,
    personas: DEMO_PERSONAS
  };
}
