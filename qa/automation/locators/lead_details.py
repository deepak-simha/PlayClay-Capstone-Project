"""Lead Details (/leads/:id). Wanted test ids: detail-name, detail-status, detail-company,
detail-owner, detail-analyse, status-path (with aria-current), tile-*, about-row-*, timeline-entry,
timeline-empty, timeline-error, next-up."""
BREADCRUMB = "nav[aria-label='Breadcrumb']"
NAME = "div.header-card h1"
STATUS_BADGE = "div.header-card .pc-badge"
COMPANY = "div.header-card .company"
OWNER = "div.header-card .owner-label"
ANALYSE_ROLE = ("link", "Analyse lead")
TILES = "div.tiles article"
TILE_VALUE = ".tile-value"
ABOUT = "aside.about"
ABOUT_ROWS = "aside.about dl > div"
SHOW_EMPTY = "aside.about button.pc-link-accent"
TIMELINE = "section.timeline"
TIMELINE_ENTRIES = "section.timeline ul.entries li"
TIMELINE_STATUS = "section.timeline p.pc-status"
TIMELINE_ERROR = "section.timeline p.pc-error"
NEXT_UP = "aside.next-up"
STATUS_PATH = "ol[aria-label='Lead status path'], ol.status-path"
STATUS_CURRENT = "li.current"
PAGE_ERROR = "p.pc-error[role=alert]"
BACK_TO_LEADS = ("link", "Back to leads")
WRITE_CONTROLS = r"^(Edit|Convert|Log activity|New quote|Delete|Create Lead|Upload Leads)$"
