output "alb_dns_name" {
  value       = aws_lb.main.dns_name
  description = "Public hostname of the load balancer."
}

output "ecr_repository_url" {
  value = aws_ecr_repository.app.repository_url
}

output "ecs_cluster" {
  value = aws_ecs_cluster.main.name
}

output "cognito_user_pool_id" {
  value = aws_cognito_user_pool.main.id
}

output "cognito_client_id" {
  value = aws_cognito_user_pool_client.web.id
}

output "s3_bucket" {
  value = aws_s3_bucket.files.bucket
}

output "rds_endpoint" {
  value = aws_db_instance.main.address
}
