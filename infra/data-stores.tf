# --- ECR -------------------------------------------------------------------
resource "aws_ecr_repository" "app" {
  name                 = local.name
  image_tag_mutability = "MUTABLE"
  image_scanning_configuration {
    scan_on_push = true
  }
}

# --- S3 (private; resume + LinkedIn PDFs) ----------------------------------
resource "aws_s3_bucket" "files" {
  bucket = "${local.name}-files-${random_id.suffix.hex}"
}

resource "random_id" "suffix" {
  byte_length = 4
}

resource "aws_s3_bucket_public_access_block" "files" {
  bucket                  = aws_s3_bucket.files.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# --- RDS Postgres (private subnets) ----------------------------------------
resource "aws_db_subnet_group" "main" {
  name       = "${local.name}-db"
  subnet_ids = aws_subnet.private[*].id
}

resource "random_password" "db" {
  length  = 24
  special = false
}

resource "aws_db_instance" "main" {
  identifier              = "${local.name}-db"
  engine                  = "postgres"
  engine_version          = "16"
  instance_class          = var.db_instance_class
  allocated_storage       = 20
  db_name                 = "jobswipe"
  username                = var.db_username
  password                = random_password.db.result
  db_subnet_group_name    = aws_db_subnet_group.main.name
  vpc_security_group_ids  = [aws_security_group.rds.id]
  skip_final_snapshot     = true
  backup_retention_period = 7
  storage_encrypted       = true
  publicly_accessible     = false
}

# --- Cognito (email + Google + Microsoft) ----------------------------------
resource "aws_cognito_user_pool" "main" {
  name = "${local.name}-users"
  password_policy {
    minimum_length = 8
  }
  auto_verified_attributes = ["email"]
  username_attributes      = ["email"]
}

# Hosted-UI domain (Cognito prefix domain). Gives Google a redirect target at
# https://<domain>.auth.<region>.amazoncognito.com/oauth2/idpresponse.
resource "aws_cognito_user_pool_domain" "main" {
  domain       = "${local.name}-${random_id.suffix.hex}"
  user_pool_id = aws_cognito_user_pool.main.id
}

# Google identity provider (only when Google OAuth creds are supplied).
resource "aws_cognito_identity_provider" "google" {
  count         = var.google_client_id != "" ? 1 : 0
  user_pool_id  = aws_cognito_user_pool.main.id
  provider_name = "Google"
  provider_type = "Google"

  provider_details = {
    client_id        = var.google_client_id
    client_secret    = var.google_client_secret
    authorize_scopes = "openid email profile"
  }

  attribute_mapping = {
    email          = "email"
    email_verified = "email_verified"
    name           = "name"
    username       = "sub"
  }
}

resource "aws_cognito_user_pool_client" "web" {
  name            = "${local.name}-web"
  user_pool_id    = aws_cognito_user_pool.main.id
  generate_secret = true
  # Server-side email+password sign-in (InitiateAuth) from our own API, plus
  # refresh. The hosted OAuth code flow is used for Google sign-in.
  explicit_auth_flows                  = ["ALLOW_USER_PASSWORD_AUTH", "ALLOW_REFRESH_TOKEN_AUTH", "ALLOW_USER_SRP_AUTH"]
  allowed_oauth_flows                  = ["code"]
  allowed_oauth_scopes                 = ["email", "openid", "profile"]
  allowed_oauth_flows_user_pool_client = true
  supported_identity_providers         = concat(["COGNITO"], var.google_client_id != "" ? ["Google"] : [])
  callback_urls                        = [var.domain_name != "" ? "https://${var.domain_name}/api/auth/callback" : "http://localhost:3000/api/auth/callback"]
  logout_urls                          = [var.domain_name != "" ? "https://${var.domain_name}/login" : "http://localhost:3000/login"]

  depends_on = [aws_cognito_identity_provider.google]
}

# --- Secrets Manager (loaded into tasks at start) --------------------------
resource "aws_secretsmanager_secret" "app" {
  name = "${local.name}/app"
}

# Seed the app secret with every JSON key the task definitions reference, so a
# fresh deploy's tasks can start (a missing valueFrom key crash-loops the task).
# Values are placeholders; drop real provider keys in out of band (console/CLI)
# without Terraform reverting them.
resource "aws_secretsmanager_secret_version" "app" {
  secret_id = aws_secretsmanager_secret.app.id
  secret_string = jsonencode({
    OPENAI_API_KEY         = ""
    APIFY_TOKEN            = ""
    ZOOMINFO_CLIENT_ID     = ""
    ZOOMINFO_CLIENT_SECRET = ""
    NEVERBOUNCE_API_KEY    = ""
    UNIPILE_API_KEY        = ""
    UNIPILE_DSN            = ""
    UNIPILE_WEBHOOK_SECRET = ""
  })

  lifecycle {
    ignore_changes = [secret_string]
  }
}

resource "aws_secretsmanager_secret" "database_url" {
  name = "${local.name}/database-url"
}

resource "aws_secretsmanager_secret_version" "database_url" {
  secret_id     = aws_secretsmanager_secret.database_url.id
  secret_string = "postgres://${var.db_username}:${random_password.db.result}@${aws_db_instance.main.address}:5432/jobswipe"
}
