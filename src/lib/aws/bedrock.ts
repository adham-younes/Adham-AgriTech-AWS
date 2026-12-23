import "server-only"

import {
  BedrockRuntimeClient,
  ConverseCommand,
  ConverseStreamCommand,
  type ContentBlock,
  type Message,
} from "@aws-sdk/client-bedrock-runtime"

import { getAwsRuntimeConfig } from "./config"

export interface BedrockMessageInput {
  role: "user" | "assistant"
  content: string
}

export interface BedrockConverseResult {
  text: string
  modelId: string
  region: string
  stopReason?: string
  usage: {
    inputTokens: number
    outputTokens: number
    totalTokens: number
  }
}

let bedrockClientInstance: BedrockRuntimeClient | null = null

function getBedrockClient(): BedrockRuntimeClient {
  if (!bedrockClientInstance) {
    const cfg = getAwsRuntimeConfig()
    bedrockClientInstance = new BedrockRuntimeClient({ region: cfg.bedrockRegion })
  }
  return bedrockClientInstance
}

function assertBedrockEnabled() {
  const cfg = getAwsRuntimeConfig()
  if (!cfg.bedrockEnabled) {
    throw new Error(
      "Amazon Bedrock is disabled (BEDROCK_ENABLED!=true). Verify model access, EU inference profile quotas, and pricing approval before enabling."
    )
  }
  return cfg
}

function toBedrockMessages(messages: BedrockMessageInput[]): Message[] {
  return messages.map((msg) => ({
    role: msg.role,
    content: [{ text: msg.content } satisfies ContentBlock],
  }))
}

/**
 * Calls Amazon Bedrock Converse API using IAM execution role / default credential chain.
 * Never accepts model agreements automatically and enforces explicit BEDROCK_ENABLED gate.
 */
export async function converseWithBedrock(params: {
  messages: BedrockMessageInput[]
  systemPrompt?: string
  modelId?: string
  maxTokens?: number
  temperature?: number
  abortSignal?: AbortSignal
}): Promise<BedrockConverseResult> {
  const cfg = assertBedrockEnabled()
  const modelId = params.modelId ?? cfg.bedrockModelId

  const response = await getBedrockClient().send(
    new ConverseCommand({
      modelId,
      messages: toBedrockMessages(params.messages),
      ...(params.systemPrompt ? { system: [{ text: params.systemPrompt }] } : {}),
      inferenceConfig: {
        maxTokens: Math.min(Math.max(params.maxTokens ?? 1024, 1), 4096),
        temperature: params.temperature ?? 0.2,
      },
    }),
    { abortSignal: params.abortSignal }
  )

  const text = (response.output?.message?.content ?? [])
    .map((block) => ("text" in block && typeof block.text === "string" ? block.text : ""))
    .join("")

  return {
    text,
    modelId,
    region: cfg.bedrockRegion,
    stopReason: response.stopReason,
    usage: {
      inputTokens: response.usage?.inputTokens ?? 0,
      outputTokens: response.usage?.outputTokens ?? 0,
      totalTokens: response.usage?.totalTokens ?? 0,
    },
  }
}

export async function* streamWithBedrock(params: {
  messages: BedrockMessageInput[]
  systemPrompt?: string
  modelId?: string
  maxTokens?: number
  temperature?: number
  abortSignal?: AbortSignal
}): AsyncGenerator<{ delta?: string; usage?: BedrockConverseResult["usage"] }> {
  const cfg = assertBedrockEnabled()
  const modelId = params.modelId ?? cfg.bedrockModelId

  const response = await getBedrockClient().send(
    new ConverseStreamCommand({
      modelId,
      messages: toBedrockMessages(params.messages),
      ...(params.systemPrompt ? { system: [{ text: params.systemPrompt }] } : {}),
      inferenceConfig: {
        maxTokens: Math.min(Math.max(params.maxTokens ?? 1024, 1), 4096),
        temperature: params.temperature ?? 0.2,
      },
    }),
    { abortSignal: params.abortSignal }
  )

  if (!response.stream) return
  for await (const event of response.stream) {
    if (event.contentBlockDelta?.delta?.text) {
      yield { delta: event.contentBlockDelta.delta.text }
    }
    if (event.metadata?.usage) {
      yield {
        usage: {
          inputTokens: event.metadata.usage.inputTokens ?? 0,
          outputTokens: event.metadata.usage.outputTokens ?? 0,
          totalTokens: event.metadata.usage.totalTokens ?? 0,
        },
      }
    }
  }
}
