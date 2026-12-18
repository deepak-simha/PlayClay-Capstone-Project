/** Lead owner entry from PlayClay Leads API (Postman list response). */
export interface PlayClayLeadOwner {
  owner_id?: number | string;
  owner_name?: string;
  owner_username?: string;
  owner_phoneNumber?: string;
}

/**
 * Lead record — shape from Postman Leads List (`statusCode` + `records[]` + `total`).
 * Fields vary by record; empty strings / nulls are shown blank (R5.AC2).
 */
export interface PlayClayLead {
  _id?: string;
  leadId?: string;
  org_id?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  lead_name?: string;
  company?: string;
  email?: string;
  phone?: string | number;
  mobile_phone?: string | number;
  title?: string;
  designation?: string;
  industry?: string;
  website_url?: string;
  website?: string;
  lead_source?: string;
  enquiry_source?: string;
  lead_status?: string;
  lead_stage?: string;
  lead_description?: string;
  description?: string;
  rating?: string;
  expected_revenue?: number | string | null;
  amount?: number | string | null;
  urgency_level?: string;
  key_interests?: string[];
  account_id?: string;
  gender?: string;
  product?: string;
  product_name?: string;
  second_email?: string;
  email2?: string;
  second_phone?: string | number;
  phone2?: string | number;
  mobile?: string | number;
  referred_by?: string;
  expected_delivery?: string;
  address?: string;
  owner?: PlayClayLeadOwner[];
  ownerName?: string;
  username?: string;
  userEmail?: string;
  created_by_id?: number;
  last_modified_by_id?: number;
  customerId?: number;
  appName?: string;
  created_date?: string;
  lastModified?: string;
  is_closed?: boolean;
  is_active?: boolean;
  is_deleted?: boolean;
  is_duplicate?: boolean | string;
  [key: string]: unknown;
}

export function leadRouteId(lead: PlayClayLead): string {
  return String(lead._id ?? lead.leadId ?? '');
}

/** Display name: lead_name, else first+last. */
export function leadDisplayName(lead: PlayClayLead): string {
  const named = String(lead.lead_name ?? '').trim();
  if (named) {
    return named;
  }
  const parts = [lead.first_name, lead.last_name]
    .map((p) => String(p ?? '').trim())
    .filter(Boolean);
  return parts.join(' ');
}

/** Enquiry source preferred, else lead_source (R5 notes). */
export function leadEnquirySource(lead: PlayClayLead): string {
  const enquiry = String(lead.enquiry_source ?? '').trim();
  if (enquiry) {
    return enquiry;
  }
  return String(lead.lead_source ?? '').trim();
}

export function leadOwnerDisplay(lead: PlayClayLead): string {
  const fromArray = lead.owner
    ?.map((o) => String(o.owner_name ?? '').trim())
    .filter(Boolean)
    .join(', ');
  if (fromArray) {
    return fromArray;
  }
  return String(lead.ownerName ?? '').trim();
}

/** Blank fields stay blank; never invent values (R5.AC2). */
export function displayOrBlank(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).trim();
}

export function formatLeadCreatedDate(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) {
    return '';
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    return raw;
  }
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
