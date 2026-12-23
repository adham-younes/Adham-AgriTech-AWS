// Auto-maintained schema metadata for the guarded PostgREST-compatible adapter.
// Only tables listed here can be queried through /api/db/query and the server client.

export const ALLOWED_TABLES = new Set<string>([
'agro_memory_editions', 'agro_memory_submissions', 'ai_chat_history', 'ai_conversations', 'ai_messages', 'alerts', 'articles', 'audit_events', 'crop_categories', 'crop_diseases', 'crop_monitoring', 'crop_propagation', 'crops', 'data_quality_events', 'device_tokens', 'devices', 'disease_pests', 'diseases', 'external_api_cache', 'farm_owners', 'farms', 'fertigation_events', 'fertilizer_types', 'fertilizers', 'field_observation_interpretations', 'field_refresh_capacity', 'field_refresh_status', 'field_satellite_snapshots', 'field_scouting_notes', 'fields', 'forum_comments', 'forum_likes', 'forum_posts', 'gateways', 'greenhouses', 'growth_stages', 'incident_actions', 'incidents', 'ingestion_jobs', 'innovations', 'invoices', 'irrigation_events', 'irrigation_recommendations_daily', 'irrigation_schedules', 'irrigation_systems', 'issue_treatments', 'job_runs', 'knowledge_chunks', 'knowledge_documents', 'marketplace_orders', 'marketplace_products', 'memberships', 'ml_models_registry', 'mvp_observations', 'mvp_private_assistant_history', 'ndvi_indices', 'ndvi_records', 'notifications', 'pesticide_types', 'pesticides', 'plan_limits', 'plans', 'profiles', 'propagation_methods', 'reports', 'satellite_images', 'satellite_ndvi_timeseries', 'satellite_ndvi_timeseries_archive', 'sensor_readings', 'sensors', 'service_health_snapshots', 'sites', 'soil_analysis', 'soil_standards', 'soil_tests', 'soil_types', 'subscriptions', 'tasks', 'tenants', 'treatments', 'usage_events', 'usage_metrics', 'users', 'weather_data', 'weather_forecasts', 'weather_snapshots_daily', 'weather_snapshots_daily_archive', 'work_order_assignments', 'work_order_tasks', 'work_orders', 'zones'
])

/** Tables whose rows belong to a workspace through tenant_id. */
export const TENANT_TABLES = new Set<string>([
'ai_conversations', 'ai_messages', 'alerts', 'audit_events', 'data_quality_events', 'device_tokens', 'devices', 'farms', 'fertigation_events', 'field_observation_interpretations', 'field_refresh_status', 'field_scouting_notes', 'fields', 'gateways', 'greenhouses', 'incident_actions', 'incidents', 'invoices', 'irrigation_events', 'job_runs', 'knowledge_chunks', 'knowledge_documents', 'mvp_observations', 'ndvi_records', 'plans', 'reports', 'sensor_readings', 'sensors', 'sites', 'soil_tests', 'subscriptions', 'usage_events', 'weather_forecasts', 'work_order_assignments', 'work_order_tasks', 'work_orders', 'zones'
])

/** Tables belonging to a field (scoped through fields.tenant_id). */
export const FIELD_CHILD_TABLES = new Set<string>([
'agro_memory_submissions', 'ai_chat_history', 'crop_monitoring', 'field_satellite_snapshots', 'irrigation_recommendations_daily', 'irrigation_systems', 'ndvi_indices', 'satellite_images', 'satellite_ndvi_timeseries', 'satellite_ndvi_timeseries_archive', 'soil_analysis', 'tasks', 'weather_snapshots_daily', 'weather_snapshots_daily_archive'
])

/** Tables belonging to a farm (scoped through farms.tenant_id). */
export const FARM_CHILD_TABLES = new Set<string>(['weather_data'])

/** Tables with an owner column and no tenant_id. */
export const OWNED_TABLES: Record<string, string> = {
  profiles: 'id',
  mvp_private_assistant_history: 'user_id',
  usage_metrics: 'user_id',
  notifications: 'user_id',
  ai_chat_history: 'user_id',
  forum_posts: 'author_id',
  forum_comments: 'author_id',
  forum_likes: 'user_id',
  marketplace_products: 'seller_id',
  marketplace_orders: 'buyer_id',
}

/** Tables the browser may read but never write. */
export const READ_ONLY_TABLES = new Set<string>([
  'crop_categories', 'crops', 'propagation_methods', 'crop_propagation', 'growth_stages',
  'disease_pests', 'crop_diseases', 'fertilizers', 'pesticides', 'treatments', 'issue_treatments',
  'soil_types', 'innovations', 'diseases', 'fertilizer_types', 'pesticide_types', 'soil_standards',
  'ml_models_registry', 'articles', 'agro_memory_editions', 'plans', 'plan_limits',
  'external_api_cache', 'service_health_snapshots', 'field_refresh_capacity',
  'weather_snapshots_daily', 'weather_snapshots_daily_archive', 'irrigation_recommendations_daily',
  'satellite_ndvi_timeseries', 'satellite_ndvi_timeseries_archive', 'users',
])

/** Public/readable reference tables that are not tied to a workspace. */
export const PUBLIC_READ_TABLES = new Set<string>([
  'crop_categories', 'crops', 'propagation_methods', 'crop_propagation', 'growth_stages',
  'disease_pests', 'crop_diseases', 'fertilizers', 'pesticides', 'treatments', 'issue_treatments',
  'soil_types', 'innovations', 'diseases', 'fertilizer_types', 'pesticide_types', 'soil_standards',
  'ml_models_registry', 'articles', 'agro_memory_editions', 'plans', 'plan_limits',
  'external_api_cache', 'service_health_snapshots', 'field_refresh_capacity',
  'profiles', 'marketplace_products', 'marketplace_orders', 'forum_posts', 'forum_comments', 'forum_likes',
])

export function isAllowedTable(name: string): boolean {
  return ALLOWED_TABLES.has(name)
}
