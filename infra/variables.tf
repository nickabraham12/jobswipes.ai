variable "app_name" {
  type        = string
  default     = "jobswipe"
  description = "Short name used to prefix all resources."
}

variable "region" {
  type        = string
  default     = "us-east-2"
  description = "AWS region (matches the team's Leadbird stack)."
}

variable "vpc_cidr" {
  type    = string
  default = "10.43.0.0/16"
}

variable "image_tag" {
  type        = string
  default     = "latest"
  description = "Container image tag the services run (prod pins a git SHA)."
}

variable "zone_name" {
  type        = string
  default     = "jobswipes.ai"
  description = "Route53 hosted zone the DNS records live in (the registrable domain). The app host and the Webflow marketing site both live inside this zone."
}

variable "domain_name" {
  type        = string
  default     = "app.jobswipes.ai"
  description = "Canonical public hostname the app is served from (ACM cert + ALB). The apex (zone_name) is served by Webflow, so the app lives on this subdomain."
}

variable "redirect_subdomains" {
  type        = list(string)
  default     = []
  description = "Subdomains that 301-redirect to the canonical domain_name. Each is added as a cert SAN, a DNS record, and an ALB redirect rule."
}

# --- Webflow marketing site (served at the zone apex + www) ----------------
variable "webflow_enabled" {
  type        = bool
  default     = true
  description = "When true, point the zone apex + www at Webflow (the marketing site) and add the Webflow domain-verification TXT."
}

variable "webflow_apex_ip" {
  type        = string
  default     = "198.202.211.1"
  description = "Webflow's A-record IP for the root domain."
}

variable "webflow_cname_target" {
  type        = string
  default     = "cdn.webflow.com"
  description = "Webflow's CNAME target for the www subdomain."
}

variable "webflow_verification_txt" {
  type        = string
  default     = "one-time-verification=a897c8c1-1791-430d-9573-89ebd589be59"
  description = "Value for the _webflow TXT record Webflow uses to verify domain ownership (unique per domain). Empty = skip the TXT until Webflow provides the token."
}

variable "google_client_id" {
  type        = string
  default     = ""
  description = "Google OAuth client id for Cognito 'Sign in with Google'. Empty disables it."
}

variable "google_client_secret" {
  type        = string
  default     = ""
  sensitive   = true
  description = "Google OAuth client secret (paired with google_client_id)."
}

variable "db_username" {
  type    = string
  default = "jobswipe"
}

variable "db_instance_class" {
  type    = string
  default = "db.t4g.micro"
}

variable "web_desired_count" {
  type    = number
  default = 1
}

variable "worker_desired_count" {
  type    = number
  default = 1
}
