import { Injectable } from '@angular/core';
import { TimelineEntry, buildTimeline } from '../../../core/models/activity.helpers';
import { PlayClayActivity, activityType } from '../../../core/models/activity.model';
import {
  isWithinUtcCalendarDays,
  parseActivityUtcInstant,
} from '../../../core/models/utc-calendar';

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
    const trends = CHANNELS.map((def) => {
      const matching = activities.filter((a) =>
        def.types.includes(activityType(a).toLowerCase()),
      );
      const inWindow = (activity: PlayClayActivity, days: number) => {
        const instant = parseActivityUtcInstant(activity);
        return instant !== null && isWithinUtcCalendarDays(instant, days, now);
      };
      return {
        channel: def.channel,
        label: def.label,
        d30: matching.filter((a) => inWindow(a, 30)).length,
        d60: matching.filter((a) => inWindow(a, 60)).length,
        d90: matching.filter((a) => inWindow(a, 90)).length,
      };
    });

    return {
      empty: false,
      timeline: buildTimeline(activities, createdDate),
      trends,
    };
  }
}
