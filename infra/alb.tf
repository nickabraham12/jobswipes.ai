resource "aws_lb" "main" {
  name               = "${local.name}-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = aws_subnet.public[*].id
}

resource "aws_lb_target_group" "web" {
  name        = "${local.name}-web"
  port        = 3000
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
  target_type = "ip"

  health_check {
    path                = "/login"
    matcher             = "200-399"
    interval            = 30
    healthy_threshold   = 2
    unhealthy_threshold = 5
  }
}

# --- DNS + TLS (only when a domain is configured) --------------------------
# The hosted zone is created by the domain registration; we read it here.
data "aws_route53_zone" "main" {
  count        = var.zone_name != "" ? 1 : 0
  name         = "${var.zone_name}."
  private_zone = false
}

locals {
  # Fully-qualified redirect hosts, e.g. ["app.jinder.ai"]. These serve a 301 to
  # the canonical domain_name; they do not host the app.
  redirect_hosts = var.domain_name != "" ? [for s in var.redirect_subdomains : "${s}.${var.domain_name}"] : []
}

# ACM cert for the canonical domain + any redirect hosts (so HTTPS is valid on
# both, e.g. a browser hitting https://app.jinder.ai before the 301).
resource "aws_acm_certificate" "main" {
  count                     = var.domain_name != "" ? 1 : 0
  domain_name               = var.domain_name
  subject_alternative_names = local.redirect_hosts
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

# DNS records that prove we own the domain, written into the hosted zone.
resource "aws_route53_record" "cert_validation" {
  for_each = var.domain_name != "" ? {
    for dvo in aws_acm_certificate.main[0].domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      type   = dvo.resource_record_type
      record = dvo.resource_record_value
    }
  } : {}

  zone_id         = data.aws_route53_zone.main[0].zone_id
  name            = each.value.name
  type            = each.value.type
  records         = [each.value.record]
  ttl             = 60
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "main" {
  count                   = var.domain_name != "" ? 1 : 0
  certificate_arn         = aws_acm_certificate.main[0].arn
  validation_record_fqdns = [for r in aws_route53_record.cert_validation : r.fqdn]
}

# A/ALIAS record pointing the app host (var.domain_name, e.g. app.jinder.ai) at
# the load balancer. The zone apex itself (jinder.ai) is served by Webflow; see
# marketing-dns.tf.
resource "aws_route53_record" "apex" {
  count   = var.domain_name != "" ? 1 : 0
  zone_id = data.aws_route53_zone.main[0].zone_id
  name    = var.domain_name
  type    = "A"

  alias {
    name                   = aws_lb.main.dns_name
    zone_id                = aws_lb.main.zone_id
    evaluate_target_health = true
  }
}

# A/ALIAS records for each redirect host (e.g. app.jinder.ai). They point at the
# same load balancer; the ALB listener rule below turns them into a 301.
resource "aws_route53_record" "redirect" {
  for_each = toset(local.redirect_hosts)
  zone_id  = data.aws_route53_zone.main[0].zone_id
  name     = each.value
  type     = "A"

  alias {
    name                   = aws_lb.main.dns_name
    zone_id                = aws_lb.main.zone_id
    evaluate_target_health = true
  }
}

# HTTP listener: forwards to the app, or redirects to HTTPS once a cert exists.
resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.main.arn
  port              = 80
  protocol          = "HTTP"

  dynamic "default_action" {
    for_each = var.domain_name != "" ? [1] : []
    content {
      type = "redirect"
      redirect {
        port        = "443"
        protocol    = "HTTPS"
        status_code = "HTTP_301"
      }
    }
  }

  dynamic "default_action" {
    for_each = var.domain_name != "" ? [] : [1]
    content {
      type             = "forward"
      target_group_arn = aws_lb_target_group.web.arn
    }
  }
}

resource "aws_lb_listener" "https" {
  count             = var.domain_name != "" ? 1 : 0
  load_balancer_arn = aws_lb.main.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = aws_acm_certificate_validation.main[0].certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web.arn
  }
}

# Redirect requests on a redirect host (e.g. app.jinder.ai) to the canonical
# domain, preserving path + query. Port 80 already redirects to 443 keeping the
# host, so this catches both http and https hits to app.jinder.ai.
resource "aws_lb_listener_rule" "redirect_to_canonical" {
  count        = var.domain_name != "" && length(local.redirect_hosts) > 0 ? 1 : 0
  listener_arn = aws_lb_listener.https[0].arn
  priority     = 10

  action {
    type = "redirect"
    redirect {
      host        = var.domain_name
      path        = "/#{path}"
      query       = "#{query}"
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }

  condition {
    host_header {
      values = local.redirect_hosts
    }
  }
}
