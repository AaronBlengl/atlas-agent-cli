import fs from 'fs/promises';
import path from 'path';
import { ToolDefinition, ToolContext } from './types.js';
import { createAtlasClient } from '../agent/client.js';

export const uploadMediaTool: ToolDefinition = {
  name: 'upload_media',
  description: 'Upload a local image, video, or file to AtlasCloud storage for multimodal vision/prediction inputs.',
  parameters: {
    type: 'object',
    properties: {
      file_path: { type: 'string', description: 'Relative or absolute path to local file to upload' },
      purpose: { type: 'string', description: 'Purpose of file (e.g. "vision", "prediction", "fine-tune")', default: 'vision' },
    },
    required: ['file_path'],
  },
  execute: async (args: { file_path: string; purpose?: string }, context: ToolContext) => {
    try {
      const fullPath = path.isAbsolute(args.file_path)
        ? args.file_path
        : path.resolve(context.config.cwd, args.file_path);

      const fileBuffer = await fs.readFile(fullPath);
      const fileName = path.basename(fullPath);

      const client = createAtlasClient(context.config);
      const fileObj = new File([fileBuffer], fileName);

      const uploaded = await client.files.create({
        file: fileObj,
        purpose: (args.purpose || 'assistants') as any,
      });

      return {
        success: true,
        output: `File uploaded successfully. File ID: ${uploaded.id}, Bytes: ${uploaded.bytes}, CreatedAt: ${uploaded.created_at}`,
      };
    } catch (err: any) {
      return {
        success: false,
        output: `Media upload failed: ${err.message}`,
      };
    }
  },
};
