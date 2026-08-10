terraform {
  required_version = ">= 1.5"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

# Authenticate with an API token that has:
#   - Account > D1 > Edit
#   - Account > Workers R2 Storage > Edit
# Export it as CLOUDFLARE_API_TOKEN before running terraform.
provider "cloudflare" {}

resource "cloudflare_d1_database" "health_tracker" {
  account_id = var.cloudflare_account_id
  name       = var.d1_database_name

  read_replication = {
    mode = "disabled"
  }
}

resource "cloudflare_r2_bucket" "documents" {
  account_id = var.cloudflare_account_id
  name       = var.r2_bucket_name
  location   = var.r2_location
}
