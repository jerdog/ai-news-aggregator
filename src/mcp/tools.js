/**
 * MCP tool handlers — wrap existing storage and summary helpers.
 */

import { z } from 'zod';
import { listStories, getStoryById } from '../storage/stories.js';
import { listSummaries, getSummary } from '../storage/summaries.js';
import { ensureSummaryForPeriod } from '../summaries/generate.js';

const TOPIC_ENUM = ['ai_native_development', 'agentic_ai_platforms'];
const PERIOD_ENUM = ['day', 'week', 'month'];

function jsonBlock(data) {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

function textBlock(text) {
  return { content: [{ type: 'text', text }] };
}

function errorBlock(message) {
  return { content: [{ type: 'text', text: message }], isError: true };
}

export const searchArticles = {
  name: 'search_articles',
  title: 'Search Articles',
  description:
    'List AI news articles from the aggregator with optional filters. Returns top-scoring stories first.',
  inputSchema: {
    topic: z.enum(TOPIC_ENUM).optional().describe('Topic filter'),
    since: z.string().optional().describe('ISO 8601 lower bound on published_at (inclusive)'),
    until: z.string().optional().describe('ISO 8601 upper bound on published_at (inclusive)'),
    limit: z.number().int().min(1).max(500).optional().describe('Max rows (default 50, max 500)'),
    offset: z.number().int().min(0).optional().describe('Pagination offset (default 0)'),
  },
  handler: async (args, env) => {
    const stories = await listStories(env.DB, {
      topic: args.topic,
      since: args.since,
      until: args.until,
      limit: args.limit ?? 50,
      offset: args.offset ?? 0,
    });
    return jsonBlock({ count: stories.length, stories });
  },
};

export const getArticle = {
  name: 'get_article',
  title: 'Get Article',
  description: 'Fetch a single article by its numeric id.',
  inputSchema: {
    id: z.number().int().positive().describe('Story id'),
  },
  handler: async (args, env) => {
    const story = await getStoryById(env.DB, args.id);
    if (!story) return errorBlock(`No article with id ${args.id}`);
    return jsonBlock(story);
  },
};

export const listSummariesTool = {
  name: 'list_summaries',
  title: 'List Summaries',
  description: 'List generated AI digests. Optionally filter by period_type (day, week, month).',
  inputSchema: {
    period_type: z.enum(PERIOD_ENUM).optional().describe('Period type filter'),
  },
  handler: async (args, env) => {
    const summaries = await listSummaries(env.DB, { period_type: args.period_type });
    return jsonBlock({ count: summaries.length, summaries });
  },
};

export const getSummaryTool = {
  name: 'get_summary',
  title: 'Get Summary',
  description: 'Fetch one digest by period_type and period_key (e.g. day 2026-04-19).',
  inputSchema: {
    period_type: z.enum(PERIOD_ENUM),
    period_key: z.string().describe('Date key: YYYY-MM-DD for day/week, YYYY-MM for month'),
  },
  handler: async (args, env) => {
    const summary = await getSummary(env.DB, args.period_type, args.period_key);
    if (!summary) return errorBlock(`No ${args.period_type} summary for ${args.period_key}`);
    return textBlock(summary.content);
  },
};

export const generateSummary = {
  name: 'generate_summary',
  title: 'Generate Summary',
  description:
    'Run Gemma 3 12B to generate a digest for the given period. Returns cached content if one already exists. Requires MCP_SECRET bearer token.',
  inputSchema: {
    period_type: z.enum(PERIOD_ENUM),
  },
  requiresAuth: true,
  handler: async (args, env) => {
    const result = await ensureSummaryForPeriod(env, args.period_type);
    if (!result) return errorBlock(`Could not generate ${args.period_type} summary (AI binding missing?)`);
    return jsonBlock(result);
  },
};

export const ALL_TOOLS = [
  searchArticles,
  getArticle,
  listSummariesTool,
  getSummaryTool,
  generateSummary,
];
