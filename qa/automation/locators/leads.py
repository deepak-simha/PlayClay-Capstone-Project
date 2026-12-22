"""Leads page (/leads). Wanted test ids: leads-table, lead-row-{id}, lead-name, lead-company,
lead-email, lead-phone, lead-source, lead-status, lead-owner, lead-created, leads-empty, leads-error,
leads-filter-name, leads-filter-company, leads-search, leads-pager."""
FILTER_NAME = "input[aria-label='Filter by name']"
FILTER_COMPANY = "input[aria-label='Filter by company']"
SEARCH = "button[aria-label='Search']"
TABLE = "div.table-wrap table"
HEADER_CELLS = "div.table-wrap thead th"
ROWS = "div.table-wrap tbody tr"
NAME_LINK = "a.name-link"
STATUS_BADGE = ".pc-badge[data-status]"
PAGER = "nav[aria-label='Pagination']"
PAGE_LABEL = "nav[aria-label='Pagination'] .page-label"
NEXT = ("button", "Next")
PREVIOUS = ("button", "Previous")
ERROR = "p.pc-error[role=alert]"
LOADING = "p.pc-status[role=status]"
STATUS_TEXT = "p.pc-status"
COLUMNS = ["Name", "Company", "Email", "Phone", "Source", "Lead status", "Lead owner", "Created date"]
WRITE_CONTROLS = r"Create Lead|Upload Leads|Edit|Delete|Convert|Log activity|New quote|Actions"
