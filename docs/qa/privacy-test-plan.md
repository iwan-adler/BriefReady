# BriefReady: Privacy QA Test Plan

| Field | Details |
|---|---|
| **Last updated** | 29 December 2026 |
| **Status** | Pending integration |
| **Primary test runner** | Vitest |
| **Key dependency** | Browser-side PII masking implementation (Ved) |
| **Test data policy** | Synthetic / fictional data only (no real client data) |

---

## 1. Purpose

This document defines the privacy requirements, acceptance criteria, and planned verification tests for protecting personally identifiable information (PII) in BriefReady.

The primary goal is to verify that personal data in client messages is **detected and masked in the browser before any request leaves the client**, and is never transmitted raw, leaked into logs/telemetry, or written to persistent browser storage.

---

## 2. Scope

### In Scope
- Detection and masking of personal names, email addresses, and any additional PII types supported by the masking implementation.
- Browser-side transformation of client messages prior to API transmission.
- Outgoing backend requests (body, query parameters, and headers).
- Temporary in-memory handling and cleanup of original unmasked text.
- Browser storage (`localStorage`, `sessionStorage`, `IndexedDB`, cookies) and client-side error/console logging.
- Fail-closed behaviour when masking throws an error or produces invalid output.

### Out of Scope
- Server-side storage encryption, retention policies, and infrastructure security.
- Third-party backend model/LLM vendor privacy audits.
- Formal legal or regulatory compliance certification (e.g., GDPR, DPDP).
- PII categories not declared as supported by the masking specification.

---

## 3. Privacy Requirements

| ID | Requirement | Acceptance Criteria | Priority |
|---|---|---|---|
| PR-01 | Name detection | Supported personal-name patterns are reliably detected. | High |
| PR-02 | Email detection | Valid email addresses (including common formats and mixed case) are detected and masked. | High |
| PR-03 | Browser-side masking | All detected PII is masked client-side **before** any backend request is initiated. | Critical |
| PR-04 | No raw PII transmission | Original unmasked text never appears in outgoing request payloads, query parameters, or headers. | Critical |
| PR-05 | Temporary handling | Original PII exists only inside the intended in-memory mechanism and is cleared once its lifecycle ends. | High |
| PR-06 | No persistent storage | Raw PII is never written to `localStorage`, `sessionStorage`, `IndexedDB`, cookies, or persistent caches. | Critical |
| PR-07 | Fail-closed masking | If masking fails, throws, times out, or returns invalid output, the unmasked message is blocked from transmission. | Critical |
| PR-08 | No log/error leakage | Raw PII is not emitted to browser console logs, client-side error messages, or telemetry payloads during normal or failure flows. | High |

---

## 4. Planned Privacy Test Cases

| Test ID | Covers | Type | Scenario | Expected Result | Status |
|---|---|---|---|---|---|
| PT-01 | PR-01, PR-03 | Unit | Message contains a single supported personal name. | Name is detected and replaced according to the agreed masking format; surrounding text remains intact. | Pending |
| PT-02 | PR-02, PR-03 | Unit | Message contains a valid email address (e.g., standard, subdomain, `+` alias, mixed case). | Email address is detected and masked without breaking adjacent punctuation or text. | Pending |
| PT-03 | PR-01, PR-02, PR-03 | Unit | Message contains multiple PII values (mixed types and repeated occurrences). | Every supported PII value is masked consistently per the masking spec; no partial leakage remains. | Pending |
| PT-04 | PR-01, PR-02 | Unit | Message contains no detectable PII (including look-alikes such as common non-name words or invalid email strings). | Message text is returned unchanged with no unintended redactions. | Pending |
| PT-05 | PR-03, PR-04 | Integration | Submit a message containing synthetic PII and intercept the outgoing backend request. | Request body, URL query parameters, and headers contain only masked text—never raw PII. | Pending |
| PT-06 | PR-06 | Integration | Process and submit messages containing synthetic PII, then inspect browser storage. | No raw PII appears in `localStorage`, `sessionStorage`, `IndexedDB`, or cookies. | Pending |
| PT-07 | PR-07 | Integration | Force masking failure (thrown exception, rejected promise, or `null`/`undefined`/empty output). | Request is blocked; no network call containing raw text is sent; user receives a safe error state. | Pending |
| PT-08 | PR-05 | Integration | Inspect temporary in-memory handling across submission, cancellation, and cleanup/unmount. | Original PII is not retained in memory or accessible state beyond its intended lifecycle. | Pending |
| PT-09 | PR-08 | Integration | Spy on console output and error/telemetry hooks during both success and masking-failure flows. | No raw PII is logged or included in error payloads. | Pending |
| PT-10 | PR-03, PR-04 | Unit / Integration | Message is edited after initial masking or resubmitted with newly added PII. | Re-submission runs masking on the latest input; newly added PII is never transmitted raw. | Pending |
| PT-11 | PR-01, PR-02 | Unit | Edge cases: empty string, whitespace-only input, very long message, punctuation-adjacent PII, and special/Unicode characters. | Masking completes safely without errors, crashes, or unmasked PII leaks. | Pending |

---

## 5. Testing Approach & Environment

### Strategy
- **Unit tests (Vitest):** Import and test the project's actual browser-side masking module directly against supported patterns, multiple/repeated values, non-PII text, and edge cases.
- **Integration tests (Vitest + mocked network/storage):** Exercise the frontend submission flow with stubbed `fetch`/API clients, storage spies, and console spies to confirm transmission blocking, storage hygiene, log safety, and cleanup.
- **Manual/browser verification (recommended post-integration):** Spot-check outgoing requests in browser DevTools (Network and Application tabs) against a real local build to confirm end-to-end behaviour.

### Test Data Rules
- Use **only** fictional names, synthetic email addresses (e.g., `alex.rivera@example.com`), and dummy identifiers.
- Never copy real client messages, production logs, or personal contact details into test fixtures or bug reports.

---

## 6. Exit Criteria

Privacy QA passes when:
- [ ] All Critical and High requirements (`PR-01`–`PR-08`) have automated tests running in Vitest.
- [ ] All planned test cases (`PT-01`–`PT-11`) pass with zero unresolved leakage defects.
- [ ] No raw PII is observed in intercepted requests, browser storage, or console/error logs.
- [ ] Simulated masking failures reliably block network transmission (fail-closed).
- [ ] At least one spot-check is completed against the live frontend submission flow before release.

---

## 7. Current Implementation Status

**Overall Status:** Pending integration

The inspected API route currently accepts message text and passes it directly into the backend pipeline. Browser-side PII masking has not yet been implemented in the inspected codebase.

| Area | Status |
|---|---|
| Privacy requirements documented (`PR-01`–`PR-08`) | Done |
| Test plan and scenarios prepared (`PT-01`–`PT-11`) | Done |
| Browser-side masking module integrated | Pending (assigned to Ved) |
| Automated Vitest suite implemented | Pending |
| End-to-end verification against live request flow | Pending |

> **Important:** Until browser-side masking is integrated and these tests pass, protection against raw PII transmission has **not** been verified.

---

## 8. Dependencies & Open Questions

The following items must be confirmed before privacy integration tests can be written:

- [ ] Browser-side PII detection and masking implementation is merged/available.
- [ ] Import path, public API, and expected input/output contract of the masking module are shared.
- [ ] Supported PII types beyond personal names and email addresses are confirmed.
- [ ] Masking placeholder / output format is agreed (including whether repeated values map consistently).
- [ ] Temporary in-memory storage and cleanup lifecycle for original text are confirmed.
- [ ] Frontend request submission flow is accessible for integration testing and network interception.
- [ ] Expected UX behaviour on masking failure is confirmed (error message, retry, or block).

---

## 9. Next Steps

1. Sync with **Ved** to close the dependencies and open questions in Section 8.
2. Implement `PT-01`–`PT-11` in Vitest against the actual masking module and frontend submission flow.
3. Run a browser DevTools spot-check on the integrated flow and record pass/fail results in Section 4.
4. Update the status of this document once all exit criteria in Section 6 are met.