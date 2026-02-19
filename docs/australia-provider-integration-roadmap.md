# Australia Pathology + Imaging Integration Roadmap

## Goal
Build an Australian health data intake system that can automatically pull pathology and imaging reports for family members, with a fallback to document upload when a provider integration is unavailable.

Scope includes:
- Pathology providers (including Melbourne Pathology, Dorevitch, and peers)
- Imaging providers (including I-MED and peers)
- Family sharing model already present in this app

Out of scope for v1:
- Direct ingestion of raw imaging pixel data from provider systems (DICOM binaries) when only reports are available
- iOS native app dependency

## Strategy (Decision)
Use a tiered connector model:

1. National aggregator first: My Health Record FHIR Gateway
2. Provider direct connectors second: where legal and technically supported
3. User controlled fallback: multi-file upload, email-forward intake, portal export upload

Reason:
- Fastest broadest Australian coverage for pathology and imaging reports
- Reduces one-off provider integrations
- Keeps product usable even when a source is not connected

## Architecture Target

### Connector Layers
- `ConnectorAdapter` interface remains the integration boundary
- `connector_provider` values expanded:
  - `my_health_record`
  - `provider_direct`
  - `manual_upload`
- Each connector writes normalized events into one canonical ingest pipeline

### Canonical Data Model
Add and standardize these entities:
- `source_accounts`: per-member account link details, consent scope, status
- `source_sync_runs`: idempotent pull runs, checkpoints, error snapshots
- `clinical_documents`: incoming reports (pathology and imaging report PDFs/structured payloads)
- `diagnostic_reports`: normalized report metadata (FHIR DiagnosticReport aligned)
- `observations`: normalized pathology values (FHIR Observation aligned, LOINC optional)
- `imaging_studies`: imaging metadata (modality, study date, provider, report link)
- `document_evidence_links`: traceability between extracted values and source files

### Security and Compliance Controls
- Household-aware RLS for all source and observation tables
- Consent flags per source account and per member
- Full audit log for every sync call and every data mutation
- No credential scraping unless explicit provider contract permits it

## Delivery Plan

## Phase 0: Foundations and Compliance Gate
Duration: 1-2 weeks

Deliverables:
- Legal and compliance checklist for handling Australian health data
- Provider source matrix:
  - supported channel
  - auth method
  - data format
  - contract requirement
- Security baseline doc (encryption, token storage, audit, retention)

Acceptance:
- No connector development starts until compliance checklist is signed off

## Phase 1: My Health Record Connector (Primary)
Duration: 3-5 weeks

Deliverables:
- `my_health_record` adapter implementation:
  - link start
  - callback handling
  - sync endpoint
  - cursor/checkpoint support
- Pull and normalize:
  - pathology reports
  - imaging reports (report metadata and document references)
- Map to canonical tables (`diagnostic_reports`, `observations`, `imaging_studies`)
- Idempotent sync behavior with replay protection

API additions:
- `POST /api/connectors/my_health_record/link/start`
- `POST /api/connectors/my_health_record/link/callback`
- `POST /api/connectors/my_health_record/sync`
- `GET /api/members/:id/documents?source=my_health_record`

Acceptance:
- First successful end-to-end pull for one test member account
- Duplicate sync does not duplicate observations
- RLS verified for household admin/member access

## Phase 2: Pathology Normalization Hardening
Duration: 2-3 weeks

Deliverables:
- Stronger biomarker mapping pipeline:
  - alias map growth
  - punctuation and casing normalization
  - configurable mapping overrides
- "Create new slug" flow (already started in current code) extended with governance:
  - review queue for new custom slugs
  - merge custom slug into canonical biomarker list workflow
- Retest rule assignment for newly discovered biomarkers

Acceptance:
- Unmatched pathology test can be created and saved in one pass
- New custom biomarker appears in trends/retest screens without manual DB patching

## Phase 3: Imaging Provider Plan (I-MED + Others)
Duration: 3-4 weeks

Deliverables:
- Imaging ingestion pathways:
  - My Health Record imaging report intake (primary)
  - Provider direct adapter stubs for I-MED and other targets
  - Manual upload optimized for imaging CD exports and report PDFs
- Imaging metadata extraction:
  - modality
  - study date
  - provider
  - accession/reference identifiers when available
- Link reports to uploaded DICOM studies when member confirms match

Acceptance:
- Member sees unified imaging timeline regardless of ingestion source
- Imaging report and local DICOM study can be linked and viewed together

## Phase 4: Provider Direct Connectors
Duration: 4-8 weeks (depends on partner contracts)

Deliverables:
- `provider_direct` adapter framework:
  - pluggable auth strategy
  - per-provider mapping modules
  - per-provider throttling and retry policy
- First provider direct production connector from approved partner docs
- Shared parser contracts for HL7/FHIR/PDF payloads from provider direct feeds

Acceptance:
- One direct connector in production with contract-approved auth/data flow
- Observability dashboards for error rate, latency, and data freshness

## Phase 5: User-Controlled Fallback Intake
Duration: 2-3 weeks

Deliverables:
- Multi-file uploads for pathology and imaging report PDFs (already started for lab PDFs)
- "Forward to inbox" email intake for report PDFs (member-specific inbound alias)
- Bulk review queue:
  - assign slugs
  - confirm values
  - resolve duplicates

Acceptance:
- Member can ingest 20+ documents in one session without manual per-file restarts
- Review queue supports sequential confirmation with low friction

## Phase 6: Data Quality, Alerts, and Operations
Duration: 2-3 weeks

Deliverables:
- Data quality scoring and confidence metrics per observation
- Sync freshness monitor and stale source alerts
- Household notifications:
  - new report received
  - abnormal marker detected
  - retest due
- Runbooks for connector outages and token expiration

Acceptance:
- Operations dashboard identifies failing source in under 5 minutes
- Retest dashboard uses both pulled and uploaded results consistently

## Implementation Backlog (Concrete Tasks)

1. Schema and migrations
- Add `source_accounts`, `source_sync_runs`, `diagnostic_reports`, `imaging_studies`, `document_evidence_links`
- Add indexes for member/time/source filtering
- Add RLS policies for household roles

2. Connector SDK
- Add shared auth token envelope utilities
- Add sync checkpoint utility with strict idempotency keys
- Add common mapping result contract with confidence + provenance

3. Normalization
- Add FHIR Observation to internal `NormalizedObservation` mapper
- Add DiagnosticReport mapper with attachment links
- Add imaging report mapper to `imaging_studies`

4. UI
- Add "Connected sources" settings page
- Add source status chip on member dashboard
- Add combined pathology + imaging timeline views
- Add bulk review queue page

5. Testing
- Unit:
  - slug normalization
  - provider payload mapping
  - idempotent dedupe logic
- Integration:
  - RLS for source tables
  - connector sync checkpoint resume
  - document to observation trace links
- E2E:
  - connect source, sync, review, save, and trend display

## Release Plan

## Milestone A
- My Health Record connector operational in staging
- pathology and imaging reports visible for one member account

## Milestone B
- production launch for household beta users
- custom slug flow + retest flow stable

## Milestone C
- first provider direct connector productionized
- operational dashboards and runbooks complete

## Risks and Mitigations
- Risk: Provider direct integration delays due to contracts
  - Mitigation: Keep My Health Record + manual intake as primary path
- Risk: Inconsistent biomarker naming across reports
  - Mitigation: custom slug flow + mapping governance queue
- Risk: Duplicate observations from overlapping sources
  - Mitigation: deterministic dedupe keys (member, slug, recorded_at, value, source_doc_hash)
- Risk: Imaging availability differences by provider
  - Mitigation: separate report ingestion from raw DICOM ingestion

## Definition of Done
- Member can connect at least one automatic source
- Member can ingest pathology and imaging reports automatically or via fallback
- Unmatched tests can be assigned or created as slugs during review
- Trends, status classification, and retest schedules update from ingested data
- Audit trail exists for every imported value and source document
