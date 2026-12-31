
import { describe, it, expect } from "vitest";
import goldDataset from "../evaluation/dataset/gold_dataset.json";
import { MANDATORY_KEYS } from "../schema/briefField";

describe("Gold Evaluation Dataset", () => {
  it("contains at least five test cases", () => {
    expect(goldDataset.test_cases.length).toBeGreaterThanOrEqual(5);
  });

  it("has a unique ID for every test case", () => {
    const ids = goldDataset.test_cases.map((testCase) => testCase.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("contains all six mandatory fields in every expected output", () => {
    const expectedKeys = [...MANDATORY_KEYS]
      .map((key) => (key === "revisions" ? "revision_cap" : key))
      .sort();

    for (const testCase of goldDataset.test_cases) {
      expect(Object.keys(testCase.expected_output).sort(), testCase.id).toEqual(
        expectedKeys
      );
    }
  });

  it("uses only valid field statuses", () => {
    const validStatuses = ["confirmed", "unclear", "missing"];

    for (const testCase of goldDataset.test_cases) {
      for (const field of Object.values(testCase.expected_output)) {
        expect(validStatuses, testCase.id).toContain(field.status);
      }
    }
  });

  it("provides evidence for confirmed and unclear fields", () => {
    for (const testCase of goldDataset.test_cases) {
      for (const field of Object.values(testCase.expected_output)) {
        if (field.status !== "missing") {
          expect(field.evidence.length, testCase.id).toBeGreaterThan(0);
        }
      }
    }
  });

  it("does not assign values or evidence to missing fields", () => {
    for (const testCase of goldDataset.test_cases) {
      for (const field of Object.values(testCase.expected_output)) {
        if (field.status === "missing") {
          expect(field.value, testCase.id).toBeNull();
          expect(field.evidence, testCase.id).toHaveLength(0);
        }
      }
    }
  });

  it("contains a client message for every test case", () => {
    for (const testCase of goldDataset.test_cases) {
      expect(testCase.client_message.trim().length, testCase.id).toBeGreaterThan(0);
    }
  });

  it("uses exact quotes and gives a value when not missing", () => {
    for (const testCase of goldDataset.test_cases) {
      for (const field of Object.values(testCase.expected_output)) {
        if (field.status === "missing") continue;

        expect(field.value, testCase.id).not.toBeNull();

        for (const quote of field.evidence) {
          expect(quote.length, testCase.id).toBeGreaterThan(0);
          expect(quote, testCase.id).toBe(quote.trim());
          expect(testCase.client_message, testCase.id).toContain(quote);
        }
      }
    }
  });

  it("covers all three required field statuses", () => {
    const statuses = new Set(
      goldDataset.test_cases.flatMap((testCase) =>
        Object.values(testCase.expected_output).map(
          (field) => field.status
        )
      )
    );

    expect(statuses).toEqual(
      new Set(["confirmed", "unclear", "missing"])
    );
  });

  it("does not contain duplicate evidence quotes for a field", () => {
    for (const testCase of goldDataset.test_cases) {
      for (const field of Object.values(testCase.expected_output)) {
        const uniqueEvidence = new Set(field.evidence);

        expect(uniqueEvidence.size, testCase.id).toBe(
          field.evidence.length
        );
      }
    }
  });
});
