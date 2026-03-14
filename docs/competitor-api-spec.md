# Competitor Analysis API Spec

## Goal

This document defines the MVP API contract for the homepage-based competitor analysis tool.

The API should support:

- submitting a URL for analysis
- tracking analysis progress
- retrieving the final report
- listing previously generated reports

Related files:

- `docs/competitor-extraction-pipeline.md`
- `schemas/competitor-analysis.schema.json`
- `docs/competitor-report-template.md`

## API Design Principles

- Keep the API resource model simple.
- Treat analysis as an asynchronous job.
- Return stable IDs immediately.
- Render the frontend from normalized report data only.
- Separate job state from final report payload.

## Base Assumptions

- Base path: `/api`
- JSON request and response bodies
- Auth can be added later, but the contract should be auth-ready
- Analysis is asynchronous because crawling and AI normalization take time

## Core Resources

- `analysis job`: tracks pipeline progress
- `report`: stores the validated normalized analysis payload

## Status Model

Allowed job statuses:

- `queued`
- `crawling`
- `extracting`
- `classifying`
- `analyzing`
- `validating`
- `completed`
- `failed`

## 1. Create Analysis Job

`POST /api/analyze`

Creates a new analysis job from a user-provided URL.

### Request Body

```json
{
  "url": "https://example.com",
  "label": "Example competitor",
  "locale": "en",
  "mode": "single_site"
}
```

### Field notes

- `url`: required, target homepage or root URL
- `label`: optional, user-friendly name for saved reports
- `locale`: optional, frontend display or prompt preference
- `mode`: optional for future expansion, default `single_site`

### Validation rules

- URL must be absolute and use `http` or `https`
- URL must not point to a file download
- URL must not point to a social-only page or app store listing

### Success Response

`202 Accepted`

```json
{
  "job_id": "job_01JXYZ123",
  "report_id": "rpt_01JXYZ123",
  "status": "queued",
  "url": "https://example.com",
  "created_at": "2026-03-15T10:00:00Z"
}
```

### Failure examples

`400 Bad Request`

```json
{
  "error": {
    "code": "INVALID_URL",
    "message": "The provided URL is not a valid website homepage."
  }
}
```

`409 Conflict`

```json
{
  "error": {
    "code": "DUPLICATE_ACTIVE_ANALYSIS",
    "message": "An analysis for this URL is already in progress."
  }
}
```

## 2. Get Analysis Job Status

`GET /api/analyze/{job_id}`

Returns the current pipeline state for a submitted analysis.

### Success Response

`200 OK`

```json
{
  "job_id": "job_01JXYZ123",
  "report_id": "rpt_01JXYZ123",
  "status": "extracting",
  "progress_percent": 40,
  "current_stage": "extracting",
  "created_at": "2026-03-15T10:00:00Z",
  "updated_at": "2026-03-15T10:00:18Z",
  "target_url": "https://example.com",
  "resolved_url": "https://www.example.com/",
  "site_type": null,
  "error": null
}
```

### Completed Response Example

```json
{
  "job_id": "job_01JXYZ123",
  "report_id": "rpt_01JXYZ123",
  "status": "completed",
  "progress_percent": 100,
  "current_stage": "completed",
  "created_at": "2026-03-15T10:00:00Z",
  "updated_at": "2026-03-15T10:01:07Z",
  "target_url": "https://example.com",
  "resolved_url": "https://www.example.com/",
  "site_type": "saas_platform",
  "error": null
}
```

### Failed Response Example

```json
{
  "job_id": "job_01JXYZ123",
  "report_id": "rpt_01JXYZ123",
  "status": "failed",
  "progress_percent": 65,
  "current_stage": "analyzing",
  "created_at": "2026-03-15T10:00:00Z",
  "updated_at": "2026-03-15T10:01:07Z",
  "target_url": "https://example.com",
  "resolved_url": "https://www.example.com/",
  "site_type": "unknown",
  "error": {
    "code": "ANALYSIS_VALIDATION_FAILED",
    "message": "The generated payload did not pass validation."
  }
}
```

## 3. Get Report

`GET /api/reports/{report_id}`

Returns the saved report metadata plus the normalized analysis payload used by the frontend.

### Success Response

`200 OK`

```json
{
  "report_id": "rpt_01JXYZ123",
  "job_id": "job_01JXYZ123",
  "status": "completed",
  "label": "Example competitor",
  "created_at": "2026-03-15T10:00:00Z",
  "updated_at": "2026-03-15T10:01:07Z",
  "target_url": "https://example.com",
  "resolved_url": "https://www.example.com/",
  "site_type": "saas_platform",
  "analysis_version": "v1",
  "report_payload": {
    "meta": {},
    "executive_summary": {},
    "site_identity": {},
    "core_offer": {},
    "messaging": {},
    "audience": {},
    "conversion": {},
    "information_architecture": {},
    "trust_signals": {},
    "seo": {},
    "visual_brand": {},
    "keyword_map": {},
    "type_specific": {},
    "final_insights": {}
  }
}
```

### Notes

- `report_payload` must validate against `schemas/competitor-analysis.schema.json`
- frontend should render from `report_payload` only
- if the report is not yet complete, return `409` or redirect the client to job status polling behavior

## 4. List Reports

`GET /api/reports`

Returns saved reports for the current user or current workspace.

### Query Parameters

- `status`
- `site_type`
- `q`
- `page`
- `page_size`

### Success Response

`200 OK`

```json
{
  "items": [
    {
      "report_id": "rpt_01JXYZ123",
      "job_id": "job_01JXYZ123",
      "label": "Example competitor",
      "target_url": "https://example.com",
      "site_name": "Example",
      "site_type": "saas_platform",
      "status": "completed",
      "created_at": "2026-03-15T10:00:00Z",
      "updated_at": "2026-03-15T10:01:07Z"
    }
  ],
  "pagination": {
    "page": 1,
    "page_size": 20,
    "total_items": 1,
    "total_pages": 1
  }
}
```

## 5. Delete Report

`DELETE /api/reports/{report_id}`

Optional for MVP, but useful if reports are user-generated and stored.

### Success Response

`204 No Content`

## Shared Types

### Error Object

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable explanation"
  }
}
```

### Report Summary Item

```json
{
  "report_id": "rpt_01JXYZ123",
  "job_id": "job_01JXYZ123",
  "label": "Example competitor",
  "target_url": "https://example.com",
  "site_name": "Example",
  "site_type": "saas_platform",
  "status": "completed",
  "created_at": "2026-03-15T10:00:00Z",
  "updated_at": "2026-03-15T10:01:07Z"
}
```

### Analysis Job Object

```json
{
  "job_id": "job_01JXYZ123",
  "report_id": "rpt_01JXYZ123",
  "status": "queued",
  "progress_percent": 0,
  "current_stage": "queued",
  "created_at": "2026-03-15T10:00:00Z",
  "updated_at": "2026-03-15T10:00:00Z",
  "target_url": "https://example.com",
  "resolved_url": "https://www.example.com/",
  "site_type": null,
  "error": null
}
```

## Recommended Backend Storage Shape

### analysis_jobs

- `id`
- `user_id`
- `report_id`
- `target_url`
- `resolved_url`
- `status`
- `progress_percent`
- `current_stage`
- `site_type`
- `error_code`
- `error_message`
- `created_at`
- `updated_at`

### reports

- `id`
- `user_id`
- `label`
- `target_url`
- `resolved_url`
- `site_name`
- `site_type`
- `status`
- `analysis_version`
- `report_payload_json`
- `created_at`
- `updated_at`

## Suggested Frontend Polling Flow

1. Call `POST /api/analyze`
2. Receive `job_id` and `report_id`
3. Poll `GET /api/analyze/{job_id}` every 2 to 3 seconds
4. When `status=completed`, request `GET /api/reports/{report_id}`
5. Render the report payload

## State Transition Rules

- `queued -> crawling`
- `crawling -> extracting`
- `extracting -> classifying`
- `classifying -> analyzing`
- `analyzing -> validating`
- `validating -> completed`
- any stage can move to `failed`

## Recommended Error Codes

- `INVALID_URL`
- `UNREACHABLE_URL`
- `BLOCKED_BY_TARGET`
- `CRAWL_TIMEOUT`
- `NO_MEANINGFUL_CONTENT`
- `CLASSIFICATION_FAILED`
- `ANALYSIS_VALIDATION_FAILED`
- `REPORT_NOT_FOUND`
- `UNAUTHORIZED`

## V1 Scope Recommendation

Required endpoints:

- `POST /api/analyze`
- `GET /api/analyze/{job_id}`
- `GET /api/reports/{report_id}`
- `GET /api/reports`

Optional for V1:

- `DELETE /api/reports/{report_id}`
- webhook or server-sent events
- compare mode endpoints

## Next Step Recommendation

The next best artifact is the AI prompt spec for:

- site type classification
- normalized schema filling
- section-level retry and repair

At this point, frontend and backend teams can already start implementation from the API and schema contracts.
