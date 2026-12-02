# Infrastructure (Terraform)

Committed but **not applied**. This mirrors the team's Leadbird AWS stack
(ECS Fargate + ECR + RDS + ALB + Cognito + S3) for the Job Swipe App. Nothing is
provisioned until someone runs `terraform apply` with real credentials during
the contest window.

## What it builds

- VPC with 2 public + 2 private subnets, NAT, routes (`network.tf`).
- Security groups: ALB (public), ECS (from ALB only), RDS (from ECS only).
- ECR repo, S3 private bucket, RDS Postgres (private), Cognito user pool.
- IAM execution + task roles (secrets read, S3 via role - no stored keys).
- ALB + target group + HTTP listener (HTTPS once `domain_name` is set).
- ECS cluster with a `web` service (behind the ALB) and a `worker` service
  (no public traffic), both running the same image with different commands.
- Secrets Manager: `jobswipe/app` (JSON, per-key) + `jobswipe/database-url`.

## Usage (when ready)

```bash
cp terraform.tfvars.example terraform.tfvars   # edit values
terraform init
terraform validate
terraform plan
# terraform apply   # only with intent + real AWS creds
```

## Deploy model

One image, two services. New code ships by registering a new task-definition
revision out of band (see `../DEPLOYMENT.md`); Terraform ignores
`task_definition` drift on the services so deploys are not reverted. Prod pins a
git SHA image tag, never `:latest`.
