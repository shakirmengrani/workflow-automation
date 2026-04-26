import { proxyActivities, defineSignal, setHandler, condition } from "@temporalio/workflow";
import type * as activities from '../activities/todo';

const { enhanceTodo, saveTodo } = proxyActivities<typeof activities>({startToCloseTimeout: "2 minutes", retry: { maximumInterval: "2s", maximumAttempts: 2, backoffCoefficient: 2 } });

export const humanResponseSignal = defineSignal<[string]>("humanResponse");

export async function todoWorkflow(payload: any): Promise<string | undefined> {
  // Step 1: AI enhancement
  const aiDraft = await enhanceTodo(payload);
  let humanResponse: string | undefined;
  setHandler(humanResponseSignal, (response: string) => {
    humanResponse = response;
  });
  // Step 2: Wait for human
  await condition(() => humanResponse !== undefined);
  const finalTodo = humanResponse === "approve" ? aiDraft : humanResponse;
  // Step 3: Save
  await saveTodo(finalTodo);
  return finalTodo;
}