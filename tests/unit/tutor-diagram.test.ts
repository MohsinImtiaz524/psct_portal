import { expect, it } from "vitest";
import { parseTutorDiagram, transformTutorProse, tutorDiagramsAsText } from "../../src/modules/chatbot/tutor-diagram";

const diagram = {
  title: "Stack state",
  steps: [{ label: "Before", detail: "30 is on top" }, { label: "After", detail: "20 is on top", highlight: true }],
  summary: "Popping removes 30.",
};
const diagramBlock = "```tutor-diagram\n" + JSON.stringify(diagram) + "\n```";
const codeBlock = "```python\nprint('Keep this code')\n```";

it("parses compact plain-text diagrams and rejects partial, oversized, and invalid diagrams", () => {
  expect(parseTutorDiagram(JSON.stringify(diagram))).toEqual(diagram);
  expect(parseTutorDiagram('{"title":')).toBeNull();
  expect(parseTutorDiagram(JSON.stringify({ ...diagram, steps: diagram.steps.slice(0, 1) }))).toBeNull();
  expect(parseTutorDiagram(JSON.stringify({ ...diagram, steps: [...diagram.steps, ...diagram.steps, ...diagram.steps] }))).toBeNull();
  expect(parseTutorDiagram(JSON.stringify({ ...diagram, svg: "<svg />" }))).toBeNull();
  expect(parseTutorDiagram(" ".repeat(3001))).toBeNull();
});

it("exports a readable diagram transcript while preserving regular code blocks", () => {
  const answer = `A stack uses LIFO.\n\n${diagramBlock}\n\n${codeBlock}\n\nWhat comes out next?`;
  expect(tutorDiagramsAsText(answer)).toBe(
    `A stack uses LIFO.\n\nStack state\n\n1. Before — 30 is on top\n2. After — 20 is on top\n\nPopping removes 30.\n\n${codeBlock}\n\nWhat comes out next?`,
  );
  expect(tutorDiagramsAsText("Stack reminder\n\n```tutor-diagram\n{\"title\":")).toBe("Stack reminder\n\n");
  const quoted = "````markdown\n" + diagramBlock + "\n````";
  expect(tutorDiagramsAsText(quoted)).toBe(quoted);
});

it("applies prose transformations without changing diagram data or code", () => {
  expect(transformTutorProse(`Before\n${diagramBlock}\n${codeBlock}\nAfter`, text => text.toUpperCase())).toBe(
    `BEFORE\n${diagramBlock}\n${codeBlock}\nAFTER`,
  );
});
