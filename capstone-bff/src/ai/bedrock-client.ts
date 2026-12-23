import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

export interface LlmConfig {
  version: string;
  modelId: string;
  inferenceProfileId: string;
  maxTokens: number;
}

export interface BedrockConverseResult {
  text: string;
  modelId: string;
}

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadLlmConfig(): LlmConfig {
  const path = join(__dirname, '../../config/llm.json');
  return JSON.parse(readFileSync(path, 'utf8')) as LlmConfig;
}

export type ConverseFn = (
  system: string,
  user: string,
) => Promise<BedrockConverseResult>;

/**
 * Creates a Bedrock Converse invoker. When AWS keys are missing, returns a
 * function that throws a clear configuration error (tests inject mocks).
 */
export function createBedrockConverse(
  overrides: Partial<{
    accessKeyId: string;
    secretAccessKey: string;
    region: string;
    modelId: string;
    maxTokens: number;
  }> = {},
): ConverseFn {
  const llm = loadLlmConfig();
  const accessKeyId = overrides.accessKeyId ?? config.aws.accessKeyId;
  const secretAccessKey = overrides.secretAccessKey ?? config.aws.secretAccessKey;
  const region = overrides.region ?? config.aws.region;
  const modelId =
    overrides.modelId ?? (config.aws.bedrockModelId || llm.inferenceProfileId);
  const maxTokens = overrides.maxTokens ?? llm.maxTokens;

  if (!accessKeyId || !secretAccessKey) {
    return async () => {
      throw new Error(
        'AWS credentials are not configured on the Capstone BFF (set AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY)',
      );
    };
  }

  const client = new BedrockRuntimeClient({
    region,
    credentials: { accessKeyId, secretAccessKey },
  });

  return async (system, user) => {
    const command = new ConverseCommand({
      modelId,
      system: [{ text: system }],
      messages: [{ role: 'user', content: [{ text: user }] }],
      inferenceConfig: { maxTokens },
    });
    const response = await client.send(command);
    const text =
      response.output?.message?.content
        ?.map((block) => ('text' in block ? block.text ?? '' : ''))
        .join('')
        .trim() ?? '';
    return { text, modelId };
  };
}
