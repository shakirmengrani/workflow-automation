import { Chat } from "../openrouter";

export async function enhanceTodo(input: any): Promise<string> {
  return Chat({
    systemPrompt: "You are a productivity assistant. Improve and clarify short todo items.",
    prompt: input.text,
    headers: input.headers
  });
}

export async function saveTodo(finalTodo: string | undefined): Promise<void> {
  // Replace with DB call later
  console.log("Saved todo:", finalTodo);
}