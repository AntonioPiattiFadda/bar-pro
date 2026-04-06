export const MP_BLUE = "#009EE3";

export type WizardStep = "type" | "credentials" | "store_pos" | "point_device" | "done";
export type CredMode = "checking" | "choice" | "input" | "tutorial";
export type StorePosPhase =
  | { phase: "form" }
  | { phase: "creating_store" }
  | { phase: "store_done"; storeId: string; storeExternalId: string }
  | { phase: "creating_pos" }
  | { phase: "pos_done"; qrImageUrl: string | null };
export type PointSubStep = "instructions" | "devices";

export type IntegrationType = "QR" | "POINT";
