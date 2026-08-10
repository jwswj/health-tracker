output "d1_database_id" {
  description = "Paste this into wrangler.jsonc under d1_databases[0].database_id."
  value       = cloudflare_d1_database.health_tracker.id
}

output "d1_database_name" {
  value = cloudflare_d1_database.health_tracker.name
}

output "r2_bucket_name" {
  description = "Referenced by wrangler.jsonc under r2_buckets[0].bucket_name."
  value       = cloudflare_r2_bucket.documents.name
}
