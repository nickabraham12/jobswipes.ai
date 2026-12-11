terraform {
  required_version = ">= 1.6.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.100"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.9"
    }
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = {
      app      = var.app_name
      business = "leadbird"
      managed  = "terraform"
    }
  }
}

data "aws_availability_zones" "available" {
  state = "available"
}

locals {
  name = var.app_name
  azs  = slice(data.aws_availability_zones.available.names, 0, 2)
}
