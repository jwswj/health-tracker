variable "cloudflare_account_id" {
  description = "Cloudflare account ID (visible in the dashboard URL or `wrangler whoami`)."
  type        = string
}

variable "d1_database_name" {
  description = "Name of the D1 database that backs the app."
  type        = string
  default     = "health-tracker-db"
}

variable "r2_bucket_name" {
  description = "Name of the R2 bucket that stores uploaded medical documents."
  type        = string
  default     = "health-tracker-documents"
}

variable "r2_location" {
  description = "R2 location hint (APAC, EEUR, ENAM, WEUR, WNAM, OC)."
  type        = string
  default     = "OC"
}
