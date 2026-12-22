"""Sign-in page (/sign-in). Wanted test ids: signin-username, signin-password, signin-submit,
signin-username-error, signin-password-error, signin-error."""
USERNAME_LABEL = "User name"
PASSWORD_LABEL = "Password"
SUBMIT_ROLE = ("button", r"^\s*(Sign in|Signing in…)\s*$")
FIELD_ERROR = "p.field-error[role=alert]"
FORM_ERROR = "p.pc-error[role=alert]"
HEADING = "h1"
