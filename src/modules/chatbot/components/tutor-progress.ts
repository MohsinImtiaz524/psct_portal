import type { AgentLoaderStage } from "@/components/feedback/agent-loader";

export type TutorProgress = { stage: AgentLoaderStage; label: string };
type Topic = "practice" | "math" | "science" | "writing" | "coding" | "general";

const stageCycle: AgentLoaderStage[] = ["Reading", "Analyzing", "Reasoning", "Drafting", "Checking", "Refining", "Finalizing", "Thinking", "Churning"];
function makeStatements(labels: string[]): TutorProgress[] {
  return labels.map((label, index) => ({ label, stage: stageCycle[index % stageCycle.length] }));
}

const progressByTopic: Record<Topic, TutorProgress[]> = {
  practice: makeStatements([
    "Let's compare your answer with the rule the question is testing.",
    "We can find the exact step where the two answers diverge.",
    "Your attempt gives us a useful starting point for the explanation.",
    "Let's connect the selected option to the key idea.",
    "We can work out why the correct option fits best.",
    "I'll separate the question facts from the answer choices.",
    "Let's turn this missed question into a clear worked example.",
    "We can check the reasoning behind each important step.",
    "The mistake can help us see which rule needs attention.",
    "Let's focus on the difference between your choice and the correct one.",
    "I'll explain the answer using the details in this question.",
    "We can build from what you already tried.",
    "Let's make the reason for the correct answer easy to follow.",
    "I'll point out the small detail that changes the result.",
    "We can review the concept without rushing through the steps.",
    "Let's check what each answer choice means in this context.",
    "Your answer helps narrow down the idea we should review.",
    "I'll show how the question leads to the right choice.",
    "Let's trace the reasoning from the given information to the answer.",
    "We can make the next question easier by understanding this one.",
  ]),
  math: makeStatements([
    "Let's identify the rule that makes this calculation work.",
    "We can break the numbers into small, clear steps.",
    "I'll check what is given and what the question asks us to find.",
    "Let's keep each calculation on its own line.",
    "We can choose the formula that matches these values.",
    "I'll show how the symbols connect to the numbers.",
    "Let's simplify the expression one step at a time.",
    "We can check the arithmetic after setting up the method.",
    "I'll make the transition from the rule to the result clear.",
    "Let's look for the key relationship in this problem.",
    "We can use the given values to build the equation.",
    "I'll explain what each term contributes to the result.",
    "Let's verify whether the answer has the right sign and size.",
    "We can compare the two probabilities carefully.",
    "I'll separate the setup from the final calculation.",
    "Let's check which quantity belongs in the numerator.",
    "We can make the algebra easier to follow line by line.",
    "I'll connect the graph or expression to its meaning.",
    "Let's confirm the final value follows from the earlier steps.",
    "We can explain why the tempting alternative does not fit.",
  ]),
  science: makeStatements([
    "Let's connect the observation to the scientific idea behind it.",
    "We can separate what happens from why it happens.",
    "I'll identify the principle that explains this result.",
    "Let's follow the cause and effect in order.",
    "We can define the key term before applying it.",
    "I'll relate the evidence to the conclusion step by step.",
    "Let's compare the two processes using their main differences.",
    "We can keep the units visible as we work through the values.",
    "I'll show how the scientific rule applies to this example.",
    "Let's look at what changes and what stays constant.",
    "We can connect the formula to the physical meaning.",
    "I'll organize the explanation around the key mechanism.",
    "Let's check which variables affect the outcome.",
    "We can distinguish the observation from the explanation.",
    "I'll clarify how the parts of this system interact.",
    "Let's use the evidence in the question to narrow the answer.",
    "We can explain this process without skipping the middle step.",
    "I'll check the direction of the change before calculating.",
    "Let's make the relationship between these concepts clear.",
    "We can finish by linking the result back to the question.",
  ]),
  writing: makeStatements([
    "Let's shape the main idea into a clear, direct answer.",
    "We can organize the points before polishing the wording.",
    "I'll keep the explanation focused on what the prompt asks.",
    "Let's make the connection between these sentences clearer.",
    "We can preserve your meaning while improving the structure.",
    "I'll separate the main claim from its supporting details.",
    "Let's choose wording that makes the point easy to understand.",
    "We can make the tone fit the audience and purpose.",
    "I'll check that each supporting point relates to the main idea.",
    "Let's make the paragraph flow in a natural order.",
    "We can trim repetition while keeping the important detail.",
    "I'll help turn the rough idea into a polished response.",
    "Let's make the evidence and explanation work together.",
    "We can clarify the sentence without changing its meaning.",
    "I'll keep the structure simple and easy to scan.",
    "Let's check whether the conclusion follows from the points above.",
    "We can improve clarity one sentence at a time.",
    "I'll focus on the strongest way to express your idea.",
    "Let's make the key point stand out from the details.",
    "We can use a concise structure that still answers the full prompt.",
  ]),
  coding: makeStatements([
    "Let's trace the input through the code one step at a time.",
    "We can narrow the issue to the part that changes the result.",
    "I'll explain what each important line is doing.",
    "Let's check the expected output before changing the code.",
    "We can break the logic into smaller pieces.",
    "I'll look for the condition that controls this behavior.",
    "Let's compare the actual result with the expected result.",
    "We can make the fix small and easy to verify.",
    "I'll connect the error message to the relevant code path.",
    "Let's check how this value changes through the function.",
    "We can identify the edge case that matters here.",
    "I'll keep the explanation focused on the cause and fix.",
    "Let's inspect the data shape before using it.",
    "We can reason through the condition with a concrete example.",
    "I'll explain why this approach works for the given case.",
    "Let's check whether the issue is in the input or the logic.",
    "We can make the code behavior clearer before optimizing it.",
    "I'll show how the pieces fit together in this solution.",
    "Let's validate the result against the original requirement.",
    "We can work through the fix without hiding the important steps.",
  ]),
  general: makeStatements([
    "Let's find the central idea and build the answer from there.",
    "We can work through this in clear, manageable steps.",
    "I'll start with the part that matters most to your question.",
    "Let's make the explanation useful, not just quick.",
    "We can define the key idea before applying it.",
    "I'll organize the answer so the reasoning is easy to follow.",
    "Let's connect the details back to the main question.",
    "We can take this one piece at a time.",
    "I'll point out the idea that makes the answer click.",
    "Let's separate the important facts from extra detail.",
    "We can check each step before settling on the answer.",
    "I'll make the explanation clear and focused.",
    "Let's use a simple example if it helps make the idea clearer.",
    "We can turn the question into a few easy steps.",
    "I'll explain the connection between the idea and the result.",
    "Let's keep the reasoning clear from start to finish.",
    "We can focus on understanding why the answer works.",
    "I'll make sure the final point answers your question directly.",
    "Let's check the key detail that guides the answer.",
    "We can make this concept easier to remember.",
  ]),
};

function topicForQuery(query: string): Topic {
  const text = query.toLowerCase();
  if (/practice question wrong|my answer:|correct answer:|review explanation:/.test(text)) return "practice";
  if (/\b(derivative|differentiat|integral|equation|probability|fraction|algebra|calculus|slope|solve|calculate|percentage|ratio|matrix|geometry|statistics)\b|[=+*\/]/.test(text)) return "math";
  if (/\b(physics|chemistry|biology|cell|force|energy|atom|molecule|reaction|gravity|velocity|ecosystem|genetics|photosynthesis|scientific)\b/.test(text)) return "science";
  if (/\b(code|coding|program|function|debug|javascript|typescript|python|html|css|api|database|algorithm|error|compile)\b/.test(text)) return "coding";
  if (/\b(essay|paragraph|write|writing|grammar|summari[sz]e|rephrase|proofread|thesis|conclusion|draft|sentence)\b/.test(text)) return "writing";
  return "general";
}

function shuffle<T>(items: T[]) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

export function tutorProgressForQuery(query: string, previouslyShown: Set<string>): TutorProgress[] {
  const topic = topicForQuery(query);
  const candidates = topic === "general" ? progressByTopic.general : [...progressByTopic[topic], ...progressByTopic.general];
  let pool = shuffle(candidates).filter(item => !previouslyShown.has(item.label));
  if (pool.length < 5) {
    previouslyShown.clear();
    pool = shuffle(candidates);
  }
  const stageOffset = Math.floor(Math.random() * stageCycle.length);
  const sequence = pool.slice(0, 8).map((item, index) => ({
    ...item,
    stage: stageCycle[(stageOffset + index) % stageCycle.length],
  }));
  sequence.forEach(item => previouslyShown.add(item.label));
  return sequence;
}
