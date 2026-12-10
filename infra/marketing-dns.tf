# --- Webflow marketing site (zone apex + www) ------------------------------
# The registrable domain (var.zone_name, e.g. jinder.ai) and its www host are
# served by Webflow, not this app. The app itself lives on var.domain_name
# (e.g. app.jinder.ai) via the ALB records in alb.tf. These records only point
# DNS at Webflow and prove domain ownership; Webflow issues its own TLS.
locals {
  webflow_on = var.zone_name != "" && var.webflow_enabled
}

# Root domain -> Webflow (A record).
resource "aws_route53_record" "webflow_apex" {
  count           = local.webflow_on ? 1 : 0
  zone_id         = data.aws_route53_zone.main[0].zone_id
  name            = var.zone_name
  type            = "A"
  ttl             = 300
  records         = [var.webflow_apex_ip]
  allow_overwrite = true
}

# www -> Webflow CDN (CNAME).
resource "aws_route53_record" "webflow_www" {
  count           = local.webflow_on ? 1 : 0
  zone_id         = data.aws_route53_zone.main[0].zone_id
  name            = "www.${var.zone_name}"
  type            = "CNAME"
  ttl             = 300
  records         = [var.webflow_cname_target]
  allow_overwrite = true
}

# Domain-ownership verification for Webflow (unique token per domain; added once
# Webflow provides it for this zone).
resource "aws_route53_record" "webflow_verify" {
  count           = local.webflow_on && var.webflow_verification_txt != "" ? 1 : 0
  zone_id         = data.aws_route53_zone.main[0].zone_id
  name            = "_webflow.${var.zone_name}"
  type            = "TXT"
  ttl             = 300
  records         = [var.webflow_verification_txt]
  allow_overwrite = true
}
