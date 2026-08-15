import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { glob } from 'glob';
import { ToolDefinition, ToolContext } from '../tools/types.js';

export interface SkillInfo {
  name: string;
  description: string;
  filePath: string;
}

const skillDirectories = [
  path.join(os.homedir(), '.gemini', 'config', 'skills'),
  path.join(os.homedir(), '.agents', 'skills'),
  path.join(os.homedir(), '.claude', 'skills'),
];

export async function discoverSkills(workspaceCwd: string): Promise<SkillInfo[]> {
  const searchPaths = [...skillDirectories, workspaceCwd];
  const skills: SkillInfo[] = [];

  for (const dir of searchPaths) {
    try {
      const files = await glob('**/SKILL.md', { cwd: dir, nodir: true, absolute: true, maxDepth: 4 });
      for (const filePath of files) {
        try {
          const content = await fs.readFile(filePath, 'utf-8');
          const nameMatch = content.match(/name:\s*([^\r\n]+)/i);
          const descMatch = content.match(/description:\s*([^\r\n]+)/i);

          const name = nameMatch ? nameMatch[1].trim().replace(/^['"]|['"]$/g, '') : path.basename(path.dirname(filePath));
          const description = descMatch ? descMatch[1].trim().replace(/^['"]|['"]$/g, '') : 'No description provided';

          if (!skills.some((s) => s.name === name)) {
            skills.push({ name, description, filePath });
          }
        } catch {
          // ignore unreadable
        }
      }
    } catch {
      // ignore non-existing dir
    }
  }

  return skills;
}

export const useSkillTool: ToolDefinition = {
  name: 'use_skill',
  description: 'Load and read the full instruction documentation for an available skill by name.',
  parameters: {
    type: 'object',
    properties: {
      skill_name: { type: 'string', description: 'The exact name of the skill to load' },
    },
    required: ['skill_name'],
  },
  execute: async (args: { skill_name: string }, context: ToolContext) => {
    const skills = await discoverSkills(context.config.cwd);
    const skill = skills.find((s) => s.name.toLowerCase() === args.skill_name.toLowerCase());

    if (!skill) {
      return {
        success: false,
        output: `Skill "${args.skill_name}" not found. Available skills: ${skills.map((s) => s.name).join(', ')}`,
      };
    }

    try {
      const content = await fs.readFile(skill.filePath, 'utf-8');
      return {
        success: true,
        output: `[Skill: ${skill.name}]\nPath: ${skill.filePath}\n\n${content}`,
      };
    } catch (err: any) {
      return { success: false, output: `Failed to read skill file: ${err.message}` };
    }
  },
};
