import fs from 'fs/promises';
import path from 'path';
import { ToolDefinition, ToolContext } from './types.js';

export const generateVideoTool: ToolDefinition = {
  name: 'generate_video',
  description: 'Generate a video from a prompt or image input via AtlasCloud Video Inference API (e.g. Kling, Luma, Runway, CogVideo).',
  parameters: {
    type: 'object',
    properties: {
      prompt: { type: 'string', description: 'Detailed prompt describing the video scene and motion' },
      output_path: { type: 'string', description: 'Relative or absolute target file path for MP4 (e.g. "assets/promo.mp4")' },
      image_url: { type: 'string', description: 'Optional starting frame image URL for Image-to-Video' },
      model: { type: 'string', description: 'Video generation model ID', default: 'kling-v1-5' },
      duration_seconds: { type: 'number', description: 'Video duration in seconds (5 or 10)', default: 5 },
    },
    required: ['prompt', 'output_path'],
  },
  execute: async (args: { prompt: string; output_path: string; image_url?: string; model?: string; duration_seconds?: number }, context: ToolContext) => {
    try {
      const fullPath = path.isAbsolute(args.output_path)
        ? args.output_path
        : path.resolve(context.config.cwd, args.output_path);

      await fs.mkdir(path.dirname(fullPath), { recursive: true });

      const model = args.model || 'kling-v1-5';
      const endpoint = `${context.config.baseUrl}/predictions`;

      console.log(`Submitting AtlasCloud video prediction task (${model})...`);

      const payload = {
        model,
        input: {
          prompt: args.prompt,
          image: args.image_url,
          duration: args.duration_seconds || 5,
        },
      };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${context.config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text();
        return {
          success: false,
          output: `Video generation task submission failed (HTTP ${response.status}): ${errText}`,
        };
      }

      const taskData: any = await response.json();
      const taskId = taskData.id || taskData.task_id;

      if (!taskId) {
        return {
          success: false,
          output: `No prediction task ID returned from API: ${JSON.stringify(taskData)}`,
        };
      }

      console.log(`Polling AtlasCloud prediction task ${taskId}...`);
      let videoUrl: string | null = null;
      const pollEndpoint = `${endpoint}/${taskId}`;

      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 5000));
        const statusRes = await fetch(pollEndpoint, {
          headers: { 'Authorization': `Bearer ${context.config.apiKey}` },
        });

        if (statusRes.ok) {
          const statusData: any = await statusRes.json();
          if (statusData.status === 'succeeded' || statusData.status === 'completed') {
            videoUrl = Array.isArray(statusData.output) ? statusData.output[0] : statusData.output;
            break;
          } else if (statusData.status === 'failed') {
            return { success: false, output: `Video generation prediction failed: ${statusData.error || 'Unknown error'}` };
          }
        }
      }

      if (!videoUrl) {
        return { success: false, output: 'Video generation timed out after 5 minutes.' };
      }

      const vidRes = await fetch(videoUrl);
      const arrayBuf = await vidRes.arrayBuffer();
      await fs.writeFile(fullPath, Buffer.from(arrayBuf));

      return {
        success: true,
        output: `Video generated successfully and saved to ${fullPath}`,
      };
    } catch (err: any) {
      return {
        success: false,
        output: `Video generation failed: ${err.message}`,
      };
    }
  },
};
