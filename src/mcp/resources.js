/**
 * MCP resource templates.
 *  - news://stories/{id}
 *  - news://summaries/{period_type}/{period_key}
 */

import { getStoryById } from '../storage/stories.js';
import { getSummary } from '../storage/summaries.js';

export async function readStoryResource(uri, id, env) {
  const story = await getStoryById(env.DB, Number(id));
  if (!story) {
    return { contents: [{ uri, mimeType: 'text/plain', text: `No article with id ${id}` }] };
  }
  return {
    contents: [
      {
        uri,
        mimeType: 'application/json',
        text: JSON.stringify(story, null, 2),
      },
    ],
  };
}

export async function readSummaryResource(uri, periodType, periodKey, env) {
  const summary = await getSummary(env.DB, periodType, periodKey);
  if (!summary) {
    return {
      contents: [{ uri, mimeType: 'text/plain', text: `No ${periodType} summary for ${periodKey}` }],
    };
  }
  return {
    contents: [
      {
        uri,
        mimeType: 'text/markdown',
        text: summary.content,
      },
    ],
  };
}
