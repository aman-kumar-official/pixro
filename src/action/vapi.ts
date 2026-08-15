"use server";

import { aiAgentPrompt } from "@/lib/data";
import { prismaClient } from "@/lib/prismaClient";
import { vapiServer } from "@/lib/vapi/vapiServer";

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;

export const createAssistant = async (name: string, userId: string) => {
  try {
    const createAssistant = await vapiServer.assistants.create({
      name,
      firstMessage: `Hi there, this is ${name} from customer support. How can I help you today?`,
      model: {
        model: "gemini-1.5-pro",
        provider: "google",
        messages: [
          {
            role: "system",
            content: aiAgentPrompt,
          },
        ],
        temperature: 0.5,
      },
      serverMessages: [],
    });

    console.log("Assistant created:", createAssistant);

    const aiAgent = await prismaClient.aiAgents.create({
      data: {
        id: createAssistant.id,
        model: "gemini-1.5-pro",
        provider: "google",
        prompt: aiAgentPrompt,
        name,
        firstMessage: `Hi there, this is ${name} from customer support. How can I help you today?`,
        userId,
        User: {
          connect: { id: userId },
        },
      },
    });

    return { success: true, status: 200, data: aiAgent };
  } catch (error) {
    console.error("Error creating agent:", error);
    return { success: false, status: 500, message: "Failed to create agent" };
  }
};

export const updateAssistant = async (
  assistantId: string,
  firstMessage: string,
  systemPrompt: string
) => {
  try {
    const updateAssistant = await vapiServer.assistants.update(assistantId, {
      firstMessage,
      model: {
        model: "gemini-1.5-pro",
        provider: "google",
        messages: [{ role: "system", content: systemPrompt }],
      },
      serverMessages: [],
    });

    console.log("Assistant updated:", updateAssistant);

    const updateAiAgent = await prismaClient.aiAgents.update({
      where: { id: assistantId },
      data: { firstMessage, prompt: systemPrompt },
    });

    return { success: true, status: 200, data: updateAiAgent };
  } catch (error) {
    console.error("Error updating agent:", error);
    return { success: false, status: 500, error, message: "Failed to update agent" };
  }
};
