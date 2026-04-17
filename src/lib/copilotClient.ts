import OpenAI from "openai";

/**
 * Creates an OpenAI-compatible client pointed at the GitHub Copilot API.
 * The `accessToken` must be a GitHub OAuth token from a user with
 * an active GitHub Copilot subscription.
 *
 * GitHub Copilot API is OpenAI-compatible:
 *   POST https://api.githubcopilot.com/chat/completions
 */
export function createCopilotClient(accessToken: string): OpenAI {
  return new OpenAI({
    baseURL: "https://api.githubcopilot.com",
    apiKey: accessToken,
    defaultHeaders: {
      "Editor-Version": "sdd-office/1.0",
      "Copilot-Integration-Id": "sdd-office",
    },
  });
}
