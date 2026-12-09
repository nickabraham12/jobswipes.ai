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

variable "domain_name" {
  type        = string
  default     = "jinder.ai"
  description = "Canonical public hostname for the app (ACM cert + ALB). Optional until DNS is ready."
}

variable "redirect_subdomains" {
  type        = list(string)
  default     = ["app"]
  description = "Subdomains that 301-redirect to the canonical domain_name (e.g. app.jinder.ai -> jinder.ai). Each is added as a cert SAN, a DNS record, and an ALB redirect rule."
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
