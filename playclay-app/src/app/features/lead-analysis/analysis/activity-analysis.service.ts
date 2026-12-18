import { Injectable } from '@angular/core';
import {
  TimelineEntry,
  buildTimeline,
  parseActivityInstant,
} from '../../../core/models/activity.helpers';
import { PlayClayActivity, activityType } from '../../../core/models/activity.model';

export type ActivityChannel = 'emails' | 'calls' | 'meetings' | 'notes';

export interface ChannelTrend {
  channel: ActivityChannel;
  label: string;
  d30: number;
  d60: number;
  d90: number;
}

export interface ActivityAnalysisResult {
  empty: boolean;
  timeline: TimelineEntry[];
  trends: ChannelTrend[];
}

const CHANNELS: Array<{ channel: ActivityChannel; label: string; types: string[] }> = [
  { channel: 'emails', label: 'Emails', types: ['email'] },
  { channel: 'calls', label: 'Calls', types: ['call'] },
  { channel: 'meetings', label: 'Meetings', types: ['meeting'] },
  { channel: 'notes', label: 'Notes', types: ['note', 'task', 'notes'] },
];

@Injectable({ providedIn: 'root' })
export class ActivityAnalysisService {
  compute(activities: PlayClayActivity[], createdDate?: string): ActivityAnalysisResult {
    if (!activities.length) {
      return {
        empty: true,
        timeline: buildTimeline([], createdDate),
        trends: CHANNELS.map((c) => ({
          channel: c.channel,
          label: c.label,
          d30: 0,
          d60: 0,
          d90: 0,
        })),
      };
    }

    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const trends = CHANNELS.map((def) => {
      const matching = activities.filter((a) =>
        def.types.includes(activityType(a).toLowerCase()),
      );
      return {
        channel: def.channel,
        label: def.label,
        d30: matching.filter((a) => now - parseActivityInstant(a) <= 30 * day).length,
        d60: matching.filter((a) => now - parseActivityInstant(a) <= 60 * day).length,
        d90: matching.filter((a) => now - parseActivityInstant(a) <= 90 * day).length,
      };
    });

    return {
      empty: false,
      timeline: buildTimeline(activities, createdDate),
      trends,
    };
  }
}
