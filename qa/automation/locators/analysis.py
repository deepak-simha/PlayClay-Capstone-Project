"""Lead Analysis (/leads/:id/analysis). Sections use the app's data-section attribute.
Wanted test ids: snapshot-status/source/owner/age/completeness/missing, fit-score, fit-band,
fit-criterion-{id}, activity-trend-{channel}-{30|60|90}, source-chip, risk-item, nba-action
(data-action-id), nba-accept, nba-dismiss, nba-recorded, analysis-generated-at, analysis-icp-version."""
SECTION_NAMES = ["Snapshot", "Fit", "Activity", "AI summary", "Risks and gaps", "Next best action"]
SECTION = "section[data-section='{name}']"
ALL_SECTIONS = "section[data-section]"
SECTION_TITLE = "header h2"
SECTION_ERROR = "p.pc-error"
SECTION_EMPTY = "p.empty"
BADGE = "header .pc-badge"
META = "p.meta-line"
PAGE_ERROR = "p.pc-error[role=alert]"
BACK = ("link", "← Back to Lead Details")
FACTS = "dl.facts > div"
GAP = "p.gap"
OK = "p.ok"
FIT_SCORE = "p.score"
FIT_ROWS = "ul.criteria li"
FIT_RESULT = "em[data-result]"
TREND_ROWS = "table.trends tbody tr"
TIMELINE = "ul.timeline li"
GROUNDED = "ul.grounded li"
CHIP = ".chip"
RISK_ROWS = "li.risk-row"
NBA_ACTION = ".nba-action"
NBA_REASON = ".nba-reason"
ACCEPT = ("button", "Accept")
DISMISS = ("button", "Dismiss")
DECISION_ERROR = "p.pc-error.strip"
