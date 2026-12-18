/** Activity owner entry from PlayClay Activity API. */
export interface PlayClayActivityOwner {
  owner_id?: number;
  owner_name?: string;
  owner_username?: string;
}

export interface PlayClayRelatedToDetail {
  _id?: string;
  name?: string;
  related_to?: string;
}

/**
 * Activity record — shape from Postman / QA Activity responses
 * (`statusCode` + `records[]`; used by T8/T13).
 */
export interface PlayClayActivity {
  _id?: string;
  activity_type?: string;
  description?: string;
  status?: string | null;
  priority?: string | null;
  start_date?: string;
  start_time?: string;
  end_date?: string;
  end_time?: string;
  related_to?: string;
  lead_id?: string;
  is_active?: boolean;
  is_closed?: boolean;
  org_id?: string;
  username?: string;
  userEmail?: string;
  created_by_id?: number;
  owner?: PlayClayActivityOwner[];
  /** Observed as string or owner array depending on record. */
  ownerName?: string | PlayClayActivityOwner[];
  related_to_details?: PlayClayRelatedToDetail[];
  [key: string]: unknown;
}

export function activityType(activity: PlayClayActivity): string {
  return String(activity.activity_type ?? '').trim();
}

export function activityLeadId(activity: PlayClayActivity): string {
  return String(activity.lead_id ?? '');
}
