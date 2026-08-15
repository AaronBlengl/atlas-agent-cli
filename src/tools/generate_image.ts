import fs from 'fs/promises';
import path from 'path';
import { ToolDefinition, ToolContext } from './types.js';
import { createAtlasClient } from '../agent/client.js';

export const generateImageTool: ToolDefinition = {
  name: 'generate_image',
  description: 'Generate an image from a prompt using AtlasCloud AI Image Generation API and save it to workspace.',
  parameters: {
    type: 'object',
    properties: {
      prompt: { type: 'string', description: 'Text prompt describing the image to generate' },
      output_path: { type: 'string', description: 'Relative or absolute target file path (e.g. "assets/logo.png")' },
      model: { type: 'string', description: 'Image generation model (e.g. "flux-1-dev", "stable-diffusion-3")', default: 'flux-1-dev' },
      size: { type: 'string', description: 'Image resolution (e.g. "1024x1024", "1024x576")', default: '1024x1024' },
    },
    required: ['prompt', 'output_path'],
  },
  execute: async (args: { prompt: string; output_path: string; model?: string; size?: string }, context: ToolContext) => {
    try {
      const fullPath = path.isAbsolute(args.output_path)
        ? args.output_path
        : path.resolve(context.config.cwd, args.output_path);

      await fs.mkdir(path.dirname(fullPath), { recursive: true });

      const client = createAtlasClient(context.config);
      const model = args.model || 'flux-1-dev';
      const size = (args.size || '1024x1024') as any;

      const response = await client.images.generate({
        model,
        prompt: args.prompt,
        n: 1,
        size,
        response_format: 'b64_json',
      });

      const b64Data = response.data?.[0]?.b64_json;
      const imageUrl = response.data?.[0]?.url;

      if (b64Data) {
        const buffer = Buffer.from(b64Data, 'base64');
        await fs.writeFile(fullPath, buffer);
        return {
          success: true,
          output: `Image successfully generated and saved to ${fullPath}`,
        };
      } else if (imageUrl) {
        const res = await fetch(imageUrl);
        const arrayBuffer = await res.arrayBuffer();
        await fs.writeFile(fullPath, Buffer.from(arrayBuffer));
        return {
          success: true,
          output: `Image successfully downloaded and saved to ${fullPath}`,
        };
      } else {
        return {
          success: false,
          output: 'Image generation succeeded but no b64_json or URL was returned.',
        };
      }
    } catch (err: any) {
      return {
        success: false,
        output: `Image generation failed: ${err.message}`,
      };
    }
  },
};
