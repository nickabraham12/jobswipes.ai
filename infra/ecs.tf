resource "aws_ecs_cluster" "main" {
  name = local.name
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

resource "aws_cloudwatch_log_group" "web" {
  name              = "/ecs/${local.name}/web"
  retention_in_days = 30
}

resource "aws_cloudwatch_log_group" "worker" {
  name              = "/ecs/${local.name}/worker"
  retention_in_days = 30
}

locals {
  image = "${aws_ecr_repository.app.repository_url}:${var.image_tag}"

  # Secrets injected per key from the app secret + the database url secret.
  secret_refs = [
    { name = "DATABASE_URL", valueFrom = aws_secretsmanager_secret.database_url.arn },
    { name = "OPENAI_API_KEY", valueFrom = "${aws_secretsmanager_secret.app.arn}:OPENAI_API_KEY::" },
    { name = "APIFY_TOKEN", valueFrom = "${aws_secretsmanager_secret.app.arn}:APIFY_TOKEN::" },
    { name = "ZOOMINFO_CLIENT_ID", valueFrom = "${aws_secretsmanager_secret.app.arn}:ZOOMINFO_CLIENT_ID::" },
    { name = "ZOOMINFO_CLIENT_SECRET", valueFrom = "${aws_secretsmanager_secret.app.arn}:ZOOMINFO_CLIENT_SECRET::" },
    { name = "NEVERBOUNCE_API_KEY", valueFrom = "${aws_secretsmanager_secret.app.arn}:NEVERBOUNCE_API_KEY::" },
    { name = "UNIPILE_API_KEY", valueFrom = "${aws_secretsmanager_secret.app.arn}:UNIPILE_API_KEY::" },
    { name = "UNIPILE_DSN", valueFrom = "${aws_secretsmanager_secret.app.arn}:UNIPILE_DSN::" },
    { name = "UNIPILE_WEBHOOK_SECRET", valueFrom = "${aws_secretsmanager_secret.app.arn}:UNIPILE_WEBHOOK_SECRET::" },
    { name = "COGNITO_CLIENT_SECRET", valueFrom = aws_secretsmanager_secret.cognito_client_secret.arn },
  ]

  base_env = [
    { name = "NODE_ENV", value = "production" },
    { name = "USE_MOCKS", value = "false" },
    { name = "AWS_REGION", value = var.region },
    { name = "S3_BUCKET", value = aws_s3_bucket.files.bucket },
    { name = "COGNITO_USER_POOL_ID", value = aws_cognito_user_pool.main.id },
    { name = "COGNITO_CLIENT_ID", value = aws_cognito_user_pool_client.web.id },
    { name = "COGNITO_ISSUER", value = "https://cognito-idp.${var.region}.amazonaws.com/${aws_cognito_user_pool.main.id}" },
    { name = "COGNITO_DOMAIN", value = "https://${aws_cognito_user_pool_domain.main.domain}.auth.${var.region}.amazoncognito.com" },
    { name = "GOOGLE_SSO_ENABLED", value = var.google_client_id != "" ? "true" : "false" },
    { name = "APP_BASE_URL", value = var.domain_name != "" ? "https://${var.domain_name}" : "http://${aws_lb.main.dns_name}" },
  ]
}

# --- web service -----------------------------------------------------------
resource "aws_ecs_task_definition" "web" {
  family                   = "${local.name}-web"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "512"
  memory                   = "1024"
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  container_definitions = jsonencode([{
    name         = "web"
    image        = local.image
    essential    = true
    command      = ["node", "server.js"]
    portMappings = [{ containerPort = 3000, protocol = "tcp" }]
    environment  = concat(local.base_env, [{ name = "INLINE_JOBS", value = "false" }])
    secrets      = local.secret_refs
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.web.name
        "awslogs-region"        = var.region
        "awslogs-stream-prefix" = "web"
      }
    }
  }])
}

resource "aws_ecs_service" "web" {
  name            = "${local.name}-web"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.web.arn
  desired_count   = var.web_desired_count
  launch_type     = "FARGATE"

  network_configuration {
    subnets         = aws_subnet.private[*].id
    security_groups = [aws_security_group.ecs.id]
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.web.arn
    container_name   = "web"
    container_port   = 3000
  }

  # New code ships by registering a new revision out of band (deploy.sh / CI),
  # so Terraform ignores task-definition drift on the service.
  lifecycle {
    ignore_changes = [task_definition, desired_count]
  }

  depends_on = [aws_lb_listener.http]
}

# --- worker service (no public traffic) ------------------------------------
resource "aws_ecs_task_definition" "worker" {
  family                   = "${local.name}-worker"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "512"
  memory                   = "1024"
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn

  container_definitions = jsonencode([{
    name        = "worker"
    image       = local.image
    essential   = true
    command     = ["node", "dist/worker.cjs"]
    environment = local.base_env
    secrets     = local.secret_refs
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.worker.name
        "awslogs-region"        = var.region
        "awslogs-stream-prefix" = "worker"
      }
    }
  }])
}

resource "aws_ecs_service" "worker" {
  name            = "${local.name}-worker"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.worker.arn
  desired_count   = var.worker_desired_count
  launch_type     = "FARGATE"

  network_configuration {
    subnets         = aws_subnet.private[*].id
    security_groups = [aws_security_group.ecs.id]
  }

  lifecycle {
    ignore_changes = [task_definition, desired_count]
  }
}
