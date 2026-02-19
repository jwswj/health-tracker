export type ConnectorProvider = "human_api" | "particle";

export type NormalizedObservation = {
  userId: string;
  biomarkerSlug: string;
  value: number;
  unit: string;
  recordedAt: string;
  source: "pdf_extraction" | "text_extraction" | "manual" | "fhir";
  sourceRecordId?: string;
  documentId?: string;
  loincCode?: string;
  confidence?: number;
};

export type ExtractedBiomarkerResult = {
  name: string;
  value: number;
  unit: string;
  date?: string;
  referenceRangeText?: string;
  matchedSlug?: string;
  confidence: number;
};

export type ExtractionResult = {
  schemaVersion: "v1";
  laboratory: string | null;
  reportDate: string | null;
  patientName: string | null;
  confidence: number;
  requiresReview: boolean;
  issues: string[];
  results: ExtractedBiomarkerResult[];
  rawEvidence: Record<string, unknown>;
};

export type RetestRule = {
  userId: string;
  biomarkerTypeId: string;
  intervalDays: number;
  dueSoonWindowDays: number;
  reason?: string;
};

export type RetestEvaluation = {
  biomarkerTypeId: string;
  latestReadingId: string | null;
  dueAt: string;
  daysUntilDue: number;
  status: "upcoming" | "due-soon" | "overdue";
  reason: string;
};

export type ConnectorSyncResult = {
  recordsFetched: number;
  recordsUpserted: number;
  nextCursor?: string;
  observations: NormalizedObservation[];
};

export type ConnectorLinkPayload = {
  userId: string;
  redirectUri: string;
  metadata?: Record<string, unknown>;
};

export type ConnectorCallbackPayload = {
  userId: string;
  code: string;
  state?: string;
  metadata?: Record<string, unknown>;
};

export interface ConnectorAdapter {
  readonly provider: ConnectorProvider;
  startLink(payload: ConnectorLinkPayload): Promise<{ url: string; state?: string }>;
  handleCallback(payload: ConnectorCallbackPayload): Promise<{
    externalAccountId: string;
    encryptedAccessToken: string;
    encryptedRefreshToken?: string;
    metadata?: Record<string, unknown>;
  }>;
  sync(params: {
    userId: string;
    connectionId: string;
    cursor?: string | null;
    idempotencyKey: string;
  }): Promise<ConnectorSyncResult>;
}
