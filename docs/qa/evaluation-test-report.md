
# BriefReady: Gold Evaluation Test Report

**Last updated:** 29 December 2026

## 1. Summary

| Item | Result |
|---|---|
| Latest recorded run | **22 of 22 tests passed** (0 failed, 2 test files) |
| Evaluation tests | 10 passed |
| Backend tests | 12 passed |
| Dataset size | 5 test cases, 30 labelled fields |
| AI extraction accuracy | **Not yet measured** |

## 2. Purpose

To check that BriefReady's gold dataset (the answer key) is complete and consistent, so it can later be used to measure the extraction pipeline.

## 3. Dataset

**File:** `evaluation/dataset/gold_dataset.json`

Each test case has a unique ID, a fictional client message and the expected output for six mandatory fields:

1. Pages
2. Features
3. Content owner
4. Timeline
5. Revision cap
6. Definition of Done

Each field has one status:

| Status | Meaning | Value and evidence | Fields in dataset |
|---|---|---|---:|
| Confirmed | Clearly stated by the client | Required | 8 |
| Unclear | Mentioned but needs clarification | Required | 7 |
| Missing | Not provided | Must be empty | 15 |

**Labelling status:** Draft labels prepared with AI assistance. Independent review by a second annotator is pending.

## 4. Automated Checks

**Test file:** `tests/evaluation.test.ts`

| Area | What is checked |
|---|---|
| Dataset structure | At least five cases; unique IDs; every case has a client message |
| Fields and statuses | All six fields present; only valid statuses; all three statuses used |
| Evidence | Confirmed and unclear fields have evidence; quotes match the message exactly; no duplicate quotes within a field; no leading or trailing spaces |
| Missing fields | No value and no evidence |

## 5. How to Run

From the project root:

```bash
npm test
```

This runs both the backend and evaluation tests with Vitest.

## 6. Limitations

- The evaluation tests check the dataset, not the AI's answers. Passing them does not show that extraction is accurate.
- Five cases are too few to support accuracy claims.
- Privacy integration tests depend on the browser-side PII masking implementation, which they are not yet connected to.
- Independent second-annotator review has not yet been completed.

## 7. Next Steps

1. Have a second annotator label the cases and resolve disagreements.
2. Expand to the planned 50 to 100 messy threads.
3. Run the extraction pipeline against the dataset.
4. Measure field-level precision and missing-field recall against targets agreed upon by the project team.
5. Check citation accuracy and faithfulness.
6. Test that raw personal information is neither transmitted nor stored.

## 8. Conclusion

The dataset and automated checks give a working foundation for evaluating BriefReady. The next milestone is testing real extraction output against reviewed labels.
