# AFFARI BRIDGE — Database Schema, Audit & Backup/Rollback Plan

> **Document Status**: Baseline Enterprise Audit (Pre-Implementation)
> **ORM / Engine**: Drizzle ORM `0.45.4` + `drizzle-kit 0.31.11` + PostgreSQL (`pg 8.23.1`)
> **Schema Source**: `backend/db/schema.ts` (1,569 lines) & `backend/db/drizzle.config.ts`
> **Migration Folder Status**: **MISSING** — `drizzle.config.ts` targets `./drizzle`, which does not exist in the repository. Schema changes currently rely on ad-hoc `drizzle-kit push` without versioned SQL migration history.

---

## 1. Existing Database Inventory (39 PostgreSQL Tables)

All 39 tables currently defined in `backend/db/schema.ts` belong to the legacy Innovista Fabriconix platform and INNOASSIST AI chatbot. **Zero dedicated relational tables exist for AFFARI BRIDGE real estate entities.**

### 1.1 Identity, Security & Audit (5 Tables)

| # | Table | Primary Key | Key Columns / Constraints | Foreign Keys | Indexes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `users` | `id` (serial) | `uid` (unique), `username`, `email` (unique), `role` (`CHECK: 'admin','staff','customer'`), `password_hash`, `is_verified`, `email_verified`, `account_status` (`CHECK: 'ACTIVE','SUSPENDED'`), `totp_secret_encrypted`, `totp_enabled`, `failed_login_attempts`, `locked_until`, `purchase_goods` (jsonb) | None | `users_uid_idx`, `users_email_idx`, `users_username_idx` (unique), `users_role_idx`, `users_account_status_idx` |
| 2 | `user_sessions` | `id` (serial) | `session_key` (unique), `user_id`, `refresh_token_hash`, `mfa_verified`, `expires_at`, `revoked_at`, `ip_address`, `user_agent` | `user_id -> users.id` (CASCADE) | `user_sessions_session_key_idx`, `user_sessions_user_id_idx`, `user_sessions_refresh_hash_idx` |
| 3 | `admin_secret_configs` | `id` (serial) | `config_key` (unique), `encrypted_key`, `key_hash`, `rotation_count`, `updated_by_user_id`, `updated_by_email` | `updated_by_user_id -> users.id` (SET NULL) | `admin_secret_configs_key_idx` |
| 4 | `security_challenges` | `id` (serial) | `challenge_id` (unique), `purpose`, `user_id`, `identifier`, `answer_hash`, `attempts`, `max_attempts`, `consumed`, `expires_at` | `user_id -> users.id` (CASCADE) | `security_challenges_id_idx`, `security_challenges_purpose_idx`, `security_challenges_expires_idx` |
| 5 | `audit_logs` | `id` (serial) | `event_code`, `actor_user_id`, `actor_email`, `actor_role`, `target_user_id`, `target_identifier`, `action`, `category`, `status`, `severity`, `ip_address`, `user_agent`, `account_classification`, `details`, `metadata` (jsonb) | `actor_user_id -> users.id` (SET NULL), `target_user_id -> users.id` (SET NULL) | `audit_logs_created_idx`, `audit_logs_category_idx`, `audit_logs_severity_idx`, `audit_logs_actor_idx`, `audit_logs_action_idx` |

### 1.2 Media, Catalog & Projects — Legacy Fabriconix (7 Tables)

| # | Table | Primary Key | Key Columns / Constraints | Foreign Keys | Indexes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 6 | `media_assets` | `id` (serial) | `public_url`, `kind` (`CHECK: IMAGE,VIDEO,DOCUMENT,LINK`), `source_type` (`CHECK: UPLOAD,EXTERNAL_LINK,STATIC_ASSET`), `storage_key`, `mime_type`, `file_size_bytes`, `entity_scope`, `uploaded_by_user_id` | `uploaded_by_user_id -> users.id` (SET NULL) | `media_assets_kind_idx`, `media_assets_scope_idx`, `media_assets_url_idx` |
| 7 | `categories` | `id` (serial) | `slug` (unique), `name`, `tagline`, `description`, `hero_image`, `display_order`, `is_active`, `hero_theme` (jsonb), `metadata` (jsonb) | None | `categories_slug_idx`, `categories_order_idx` |
| 8 | `products` | `id` (serial) | `product_code` (unique), `slug` (unique), `name`, `primary_category_id`, `category_name`, `price_lkr`, `discount_pct`, `specifications` (jsonb), `detail_payload` (jsonb), `featured`, `is_active` | `primary_category_id -> categories.id` (SET NULL) | `products_code_idx`, `products_slug_idx`, `products_category_idx`, `products_featured_idx` |
| 9 | `product_categories` | Composite `(product_id, category_id)` | Join table (`is_primary`, `display_order`) | `product_id -> products.id` (CASCADE), `category_id -> categories.id` (CASCADE) | `product_categories_cat_idx` |
| 10 | `product_images` | `id` (serial) | `product_id`, `image_url`, `media_asset_id`, `is_primary`, `display_order` | `product_id -> products.id` (CASCADE), `media_asset_id -> media_assets.id` (SET NULL) | `product_images_product_idx` |
| 11 | `projects` | `id` (serial) | `project_code` (unique), `title`, `category`, `location`, `client_name`, `budget_lkr`, `status`, `cover_image`, `is_featured` | None | `projects_code_idx`, `projects_category_idx` |
| 12 | `project_images` | `id` (serial) | `project_id`, `image_url`, `media_asset_id`, `display_order` | `project_id -> projects.id` (CASCADE), `media_asset_id -> media_assets.id` (SET NULL) | `project_images_project_idx` |

### 1.3 Site Visits & Appointments (5 Tables)

| # | Table | Primary Key | Key Columns / Constraints | Foreign Keys | Indexes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 13 | `appointment_slots` | `id` (serial) | `slot_key` (unique), `slot_time`, `slot_label`, `is_active`, `display_order` | None | `appointment_slots_key_idx`, `appointment_slots_time_idx` |
| 14 | `appointment_dates` | `id` (serial) | `visit_date` (unique), `is_open`, `custom_slots` (jsonb), `note` | None | `appointment_dates_date_idx` |
| 15 | `appointment_slot_blocks` | `id` (serial) | `block_key` (unique), `visit_date`, `slot_time`, `reason`, `blocked_by_user_id` | `blocked_by_user_id -> users.id` (SET NULL) | `appointment_slot_blocks_key_idx`, `appointment_slot_blocks_date_idx` |
| 16 | `appointment_monthly_templates` | `id` (serial) | `month_key` (unique), `active_weekdays` (jsonb), `closed_dates` (jsonb), `slot_profile` (jsonb) | None | `appointment_monthly_templates_key_idx` |
| 17 | `appointments` | `id` (serial) | `booking_code` (unique), `user_id`, `visit_date`, `slot_time`, `slot_label`, `location_name`, `visitor_name`, `visitor_email`, `visitor_phone`, `notes`, `status` (`CHECK: CONFIRMED,COMPLETED,CANCELLED`), `calendar_event_id`, `email_sent` | `user_id -> users.id` (SET NULL) | `appointments_code_idx`, `appointments_date_slot_idx` (**NON-UNIQUE** — allows double-booking!) |

### 1.4 Orders, RFQs, Inquiries, Feedback, Blogs, Portals & CMS (10 Tables)

| # | Table | Primary Key | Key Columns / Constraints | Foreign Keys | Indexes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 18 | `orders` | `id` (serial) | `order_code` (unique), `user_id`, `customer_name`, `customer_email`, `customer_phone`, `status` (`CHECK: PENDING,CONFIRMED,IN_PROGRESS,COMPLETED,CANCELLED`), `total_amount_lkr`, `notes`, `metadata` (jsonb) | `user_id -> users.id` (SET NULL) | `orders_code_idx`, `orders_user_idx`, `orders_status_idx` |
| 19 | `order_items` | `id` (serial) | `order_id`, `product_id`, `product_name`, `quantity`, `unit_price_lkr`, `specifications` (jsonb) | `order_id -> orders.id` (CASCADE), `product_id -> products.id` (SET NULL) | `order_items_order_idx` |
| 20 | `rfq_requests` | `id` (serial) | `rfq_code` (unique), `user_id`, `customer_name`, `customer_email`, `customer_phone`, `inquiry_type`, `status`, `estimated_budget_lkr`, `details` (jsonb) | `user_id -> users.id` (SET NULL) | `rfq_requests_code_idx`, `rfq_requests_status_idx` |
| 21 | `rfq_attachments` | `id` (serial) | `rfq_id`, `media_asset_id`, `file_url`, `file_name` | `rfq_id -> rfq_requests.id` (CASCADE), `media_asset_id -> media_assets.id` (SET NULL) | `rfq_attachments_rfq_idx` |
| 22 | `contact_inquiries` | `id` (serial) | `inquiry_code` (unique), `name`, `email`, `phone`, `subject`, `message`, `source`, `status` | None | `contact_inquiries_status_idx` |
| 23 | `customer_feedbacks` | `id` (serial) | `feedback_code` (unique), `user_id`, `customer_name`, `company`, `rating` (`CHECK: 1..5`), `comment`, `show_on_home`, `display_order`, `is_approved` | `user_id -> users.id` (SET NULL) | `customer_feedbacks_home_idx` |
| 24 | `blog_posts` | `id` (serial) | `slug` (unique), `external_id`, `title`, `excerpt`, `content_html`, `category`, `labels` (jsonb), `author`, `cover_image`, `source` (`CHECK: local,blogger`), `blogger_url`, `featured`, `show_on_home`, `home_order`, `published_at` | None | `blog_posts_slug_idx`, `blog_posts_source_idx`, `blog_posts_home_idx` |
| 25 | `related_portals` | `id` (serial) | `portal_key` (unique), `name`, `url`, `category`, `image_url`, `display_order`, `is_active` | None | `related_portals_order_idx` |
| 26 | `notifications` | `id` (serial) | `notif_code` (unique), `recipient_user_id`, `title`, `message`, `category`, `is_read`, `metadata` (jsonb) | `recipient_user_id -> users.id` (CASCADE) | `notifications_read_idx`, `notifications_user_idx` |
| 27 | `cms_documents` | `id` (serial) | `key` (unique), `category`, `payload` (jsonb), `is_public` (**defaults `true`**!), `updated_by_user_id`, `updated_at` | `updated_by_user_id -> users.id` (SET NULL) | `cms_documents_key_idx`, `cms_documents_category_idx` |

### 1.5 INNOASSIST AI Chatbot Subsystem (12 Tables)

| # | Table | Purpose | Foreign Keys / Key Constraints |
| :--- | :--- | :--- | :--- |
| 28 | `chatbot_faqs` | Structured FAQ entries with keywords, priority, language, active flag | `faq_code` (unique) |
| 29 | `chatbot_knowledge_revisions` | Revision history for FAQ edits | `faq_id -> chatbot_faqs.id` (CASCADE) |
| 30 | `chatbot_documents` | Uploaded KB documents & extracted text chunks | `doc_code` (unique), `media_asset_id -> media_assets.id` (SET NULL) |
| 31 | `chatbot_workflows` | Interactive multi-step guided chatbot flows | `workflow_code` (unique) |
| 32 | `chatbot_sessions` | Chat conversation sessions, handover mode, assignee, status | `session_id` (unique), `user_id -> users.id` (SET NULL), `assigned_admin_id -> users.id` (SET NULL) |
| 33 | `chatbot_messages` | Individual messages within a session (`user`/`assistant`/`agent`) | `session_id -> chatbot_sessions.session_id` (CASCADE) |
| 34 | `chatbot_session_notes` | Internal admin notes attached to chat sessions | `session_id -> chatbot_sessions.session_id` (CASCADE), `author_user_id -> users.id` (SET NULL) |
| 35 | `chatbot_unanswered_questions` | Low-confidence/unanswered queries queued for FAQ conversion | `session_id` |
| 36 | `chatbot_leads` | Leads captured via chat workflows, optionally synced to `rfq_requests` | `session_id`, `rfq_id -> rfq_requests.id` (SET NULL) |
| 37 | `chatbot_ai_cache` | Prompt-hash response cache for Gemini calls | `cache_key` (unique), `expires_at` |
| 38 | `chatbot_ai_usage` | Daily token & request telemetry per model | `usage_date` |
| 39 | `chatbot_config_history` | Snapshot history of chatbot configuration changes | `updated_by_user_id -> users.id` (SET NULL) |

---

## 2. Critical Database Audit Findings

1. **Monolithic JSONB Anti-Pattern (`cms_documents.key = 'affari_bridge_ecosystem_v1'`)**:
   - `backend/db/affariStore.ts` stores ALL 13 Affari Bridge collections (`properties`, `requirements`, `nodes`, `cases`, `passports`, `serviceCatalog`, `workflows`, `first20`, `founderTasks`, `opportunities`, `researchEntries`, `campaigns`, `complaints`) in a single JSONB row.
   - Every write performs `load -> mutate array in JS -> overwrite entire JSONB row` without optimistic locking (`version`) or row-level locks, causing **silent lost updates** on concurrent requests.
   - Sensitive PII (`customerEmail`, `customerPhone`, `complaints`, `privateCommercialTerms`) sits inside `cms_documents` where `is_public` defaults to `true`.
2. **Rigid RBAC Constraint on `users.role`**:
   - `users.role` enforces `CHECK (role IN ('admin', 'staff', 'customer'))`. This blocks the 37-role multi-tenant RBAC taxonomy defined in `shared/affariDomain.ts` (`AFFARI_ROLE_CATALOG`) and prevents partner/legal/valuer/agency logins.
3. **Double-Booking Vulnerability on `appointments`**:
   - `appointments_date_slot_idx` is non-unique; concurrent `POST /api/site-visits` calls can both pass the JS availability check and insert duplicate confirmed bookings for the same `(visit_date, slot_time)`.
   - **Fix**: Add partial unique index `CREATE UNIQUE INDEX appointments_active_slot_uidx ON appointments (visit_date, slot_time) WHERE status <> 'CANCELLED';`.
4. **Full-Table Scans & Missing Pagination**:
   - `backend/db/repositories.ts` executes full-table `db.select().from(...)` in `resolveProductRowByAnyId()`, `updateCategoryRecord()`, `deleteCategoryRecord()`, `updateAppointmentStatusRecord()`, `updateAppointmentMetadataRecord()`, `listMediaAssets()`, and `loadSessionsList()`.
5. **No Versioned SQL Migrations**:
   - Missing `./drizzle` migration directory makes production rollouts non-deterministic and un-auditable.
6. **Weak Database TLS Configuration**:
   - `backend/db/index.ts:94` and `backend/db/drizzle.config.ts:16` configure `ssl: { rejectUnauthorized: false }`, allowing MitM against PostgreSQL connections.

---

## 3. Target Normalized AFFARI BRIDGE Relational Schema

All new tables are **additive** (preserving all 39 legacy tables and existing customer data without breaking changes).

### 3.1 Multi-Tenant Identity & RBAC Extension

| Table | Key Columns | Constraints / Indexes |
| :--- | :--- | :--- |
| `organizations` | `id` (uuid PK), `org_code` (unique), `name`, `org_type` (`AFFARI_CORE`, `LEGAL_CHAMBER`, `VALUATION_FIRM`, `SURVEY_PRACTICE`, `CONTRACTOR`, `AGENCY`, `BANK_PARTNER`, `DEVELOPER`, `PROPERTY_MANAGER`, `FABRICATION`), `registration_number`, `is_legal_entity` (bool), `verified` (bool), `compliance_cleared` (bool), `suspended` (bool), `contact_email`, `contact_phone`, `districts` (jsonb), `max_capacity`, `created_at`, `updated_at` | `UNIQUE (org_code)`, `INDEX (org_type, verified, suspended)` |
| `rbac_roles` | `id` (serial PK), `role_key` (unique — maps to `AFFARI_ROLE_CATALOG`), `display_name`, `scope` (`PLATFORM`, `TENANT`, `LEGAL`, `CUSTOMER`), `permissions` (jsonb) | `UNIQUE (role_key)` |
| `user_organization_roles` | `id` (uuid PK), `user_id` (FK `users.id`), `organization_id` (FK `organizations.id`, nullable for platform/customer roles), `role_key` (FK `rbac_roles.role_key`), `is_primary`, `granted_by_user_id`, `revoked_at`, `created_at` | `UNIQUE (user_id, organization_id, role_key) WHERE revoked_at IS NULL`, `INDEX (organization_id)` |
| `partner_kyc_documents` | `id` (uuid PK), `organization_id` (FK `organizations.id`), `doc_type`, `storage_object_key`, `status` (`PENDING`, `APPROVED`, `REJECTED`), `reviewed_by_user_id`, `expires_at` | `INDEX (organization_id, status)` |

> **Backward Compatibility**: Existing `users.role` (`admin | staff | customer`) is preserved while `user_organization_roles` becomes the authoritative RBAC table for all new endpoints and tenant guards.

### 3.2 Real Estate Marketplace & Verification

| Table | Key Columns | Constraints / Indexes |
| :--- | :--- | :--- |
| `properties` | `id` (uuid PK), `property_code` (unique), `owner_user_id` (FK `users.id`), `organization_id` (FK `organizations.id`, nullable), `title`, `intent` (`BUY`, `RENT`, `COMMERCIAL`, `INVEST`), `property_type`, `district`, `city`, `address_summary`, `latitude`, `longitude`, `price_lkr` (bigint), `price_unit`, `area_sqft`, `land_perches`, `bedrooms`, `bathrooms`, `parking_spaces`, `condition`, `availability_status`, `moderation_status` (`PENDING_REVIEW`, `APPROVED`, `UNDER_REVIEW`, `REJECTED`, `ARCHIVED`), `report_count`, `owner_provided` (jsonb), `independently_verified` (jsonb), `version` (int optimistic lock), `created_at`, `updated_at` | `INDEX (moderation_status, availability_status, intent, district)`, `INDEX (price_lkr)`, `INDEX (owner_user_id)` |
| `property_media` | `id` (uuid PK), `property_id` (FK `properties.id` CASCADE), `media_asset_id` (FK `media_assets.id`), `object_key`, `public_url`, `media_type` (`IMAGE`, `VIDEO`, `FLOORPLAN`, `TOUR_360`), `is_cover`, `display_order` | `INDEX (property_id, display_order)` |
| `property_reports` | `id` (uuid PK), `property_id` (FK `properties.id` CASCADE), `reporter_user_id` (FK `users.id`), `reporter_ip_hash`, `reason`, `status`, `created_at` | `UNIQUE (property_id, reporter_user_id) WHERE reporter_user_id IS NOT NULL` (prevents single-user auto-suspend abuse!) |
| `property_bookmarks` | `user_id` (FK `users.id` CASCADE), `property_id` (FK `properties.id` CASCADE), `created_at` | `PK (user_id, property_id)` |
| `property_enquiries` | `id` (uuid PK), `property_id` (FK `properties.id`), `user_id` (FK `users.id`, nullable), `case_id` (FK `service_cases.id`), `inquirer_name`, `inquirer_email`, `inquirer_phone`, `note`, `created_at` | `INDEX (property_id)`, `INDEX (case_id)` |

### 3.3 Anonymous Reverse Property Demand

| Table | Key Columns | Constraints / Indexes |
| :--- | :--- | :--- |
| `reverse_requirements` | `id` (uuid PK), `requirement_code` (unique), `customer_user_id` (FK `users.id`, nullable), `objective`, `property_types` (jsonb), `preferred_location`, `alternative_locations` (jsonb), `budget_min_lkr` (bigint), `budget_max_lkr` (bigint), `timeframe`, `financing_needed`, `notes`, `customer_name_enc`, `customer_email_enc`, `customer_phone_enc`, `identity_disclosed` (bool default `false`), `status` (`OPEN`, `MATCHED`, `CLOSED`, `EXPIRED`), `expires_at`, `created_at` | `INDEX (status, objective, preferred_location)`, `INDEX (expires_at)` |
| `reverse_requirement_responses` | `id` (uuid PK), `requirement_id` (FK `reverse_requirements.id` CASCADE), `responder_user_id` (FK `users.id`), `organization_id` (FK `organizations.id`), `responder_role`, `property_id` (FK `properties.id`, nullable), `property_summary`, `offered_price_lkr` (bigint), `location`, `off_market` (bool), `consent_granted_at`, `status` | `INDEX (requirement_id)`, `INDEX (responder_user_id)` |

### 3.4 Service Case Orchestration, Quotations & Legal Privilege Vault

| Table | Key Columns | Constraints / Indexes |
| :--- | :--- | :--- |
| `service_cases` | `id` (uuid PK), `case_code` (unique), `customer_user_id` (FK `users.id`), `property_id` (FK `properties.id`, nullable), `intention_id`, `title`, `objective_summary`, `district`, `property_type`, `budget_lkr` (bigint), `coordinator_user_id` (FK `users.id`), `stage` (14-stage enum), `qa_verified` (bool), `qa_verified_by` (FK `users.id`), `customer_accepted` (bool), `customer_accepted_at`, `target_completion_date`, `closed_at`, `created_at`, `updated_at` | `INDEX (customer_user_id, stage)`, `INDEX (coordinator_user_id, stage)`, `CHECK (stage <> 'CASE_CLOSURE' OR (qa_verified = true AND customer_accepted = true))` |
| `case_node_assignments` | `id` (uuid PK), `case_id` (FK `service_cases.id` CASCADE), `organization_id` (FK `organizations.id`), `service_category`, `status`, `sla_due_at`, `assigned_at` | `UNIQUE (case_id, organization_id, service_category)` |
| `case_quotations` | `id` (uuid PK), `quote_code` (unique), `case_id` (FK `service_cases.id` CASCADE), `organization_id` (FK `organizations.id`), `service_category`, `is_legal_service` (bool), `scope_summary`, `provider_fee_lkr` (bigint), `affari_coordination_fee_lkr` (bigint), `government_statutory_lkr` (bigint), `total_lkr` (bigint), `validity_date`, `status` (`DRAFT`, `SENT`, `ACCEPTED`, `REVISION_REQUESTED`, `REJECTED`, `EXPIRED`), `accepted_at`, `accepted_by_user_id` | **`CHECK (NOT is_legal_service OR affari_coordination_fee_lkr = 0)`** (DB-enforced Sri Lanka Bar compliance!) |
| `case_messages` | `id` (uuid PK), `case_id` (FK `service_cases.id` CASCADE), `sender_user_id` (FK `users.id`), `sender_role`, `visibility` (`ALL_PARTICIPANTS`, `INTERNAL_COORDINATOR`), `body`, `created_at` | `INDEX (case_id, created_at)` |
| `legal_privilege_vault_entries` | `id` (uuid PK), `case_id` (FK `service_cases.id` CASCADE), `legal_organization_id` (FK `organizations.id`), `client_user_id` (FK `users.id`), `author_user_id` (FK `users.id`), `entry_type` (`MESSAGE`, `DEED`, `TITLE_REPORT`, `PEDIGREE_EXTRACT`), `encrypted_payload` (text), `storage_object_key`, `created_at` | **Strict Policy**: Only `client_user_id` and active verified lawyers of `legal_organization_id` can read/write; platform `admin`/`staff` blocked at middleware + audit logged. |

### 3.5 Digital Property Passport, Payments, Locations & Founder Ops

| Table | Key Columns | Constraints / Indexes |
| :--- | :--- | :--- |
| `property_passports` | `id` (uuid PK), `passport_code` (unique), `owner_user_id` (FK `users.id`), `property_id` (FK `properties.id`, nullable), `property_title`, `property_type`, `district`, `land_extent_summary`, `built_area_sqft`, `utility_accounts_summary`, `insurance_summary`, `created_at` | `INDEX (owner_user_id)` |
| `passport_records` | `id` (uuid PK), `passport_id` (FK `property_passports.id` CASCADE), `record_type`, `title`, `record_date`, `expiry_date`, `provider_name`, `amount_lkr`, `verified_source`, `storage_object_key`, `notes`, `created_by_user_id` | `INDEX (passport_id, record_date)`, `INDEX (expiry_date)` |
| `payment_transactions` | `id` (uuid PK), `tx_code` (unique), `case_id` (FK `service_cases.id`), `quotation_id` (FK `case_quotations.id`), `payer_user_id` (FK `users.id`), `gateway` (`PAYHERE`, `STRIPE`, `BANK_TRANSFER_VERIFIED`), `gateway_reference` (unique), `currency` (`LKR`, `USD`), `amount_minor` (bigint), `fee_type` (`COORDINATION_FEE`, `SUBSCRIPTION`, `LISTING_PROMO`), `status` (`INITIATED`, `PENDING`, `SETTLED`, `FAILED`, `REFUNDED`), `webhook_verified_at`, `created_at` | `UNIQUE (gateway, gateway_reference)`, `INDEX (payer_user_id, status)` |
| `complaints` | `id` (uuid PK), `ticket_code` (unique), `case_id` (FK `service_cases.id`, nullable), `reporter_user_id` (FK `users.id`, nullable), `reporter_name`, `reporter_email`, `category`, `severity`, `description`, `status` (`OPEN`, `INVESTIGATING`, `RESOLVED`), `resolution_notes`, `resolved_at`, `created_at` | `INDEX (status, severity)` |
| `location_guides` | `id` (uuid PK), `slug` (unique), `name`, `district`, `region_tag`, `design_template`, `payload` (jsonb), `is_published`, `display_order`, `updated_at` | `UNIQUE (slug)`, `INDEX (district, is_published)` |
| `founder_first20_records`, `founder_tasks`, `founder_opportunities`, `founder_research_entries`, `marketing_campaigns` | Normalized tables mirroring `First20CustomerRecord` & founder ops entities with FK links to `service_cases` and `users` | Indexed by `status`, `stream`, `district`, `stage` |

---

## 4. Mandatory Backup & Rollback Plan (Before Any Destructive Database Change)

> **Policy**: No schema modification, constraint addition, data migration, or destructive column/table operation may run in staging or production until Steps 1–4 below are verified and signed off.

### 4.1 Pre-Change Backup Procedure
1. **Logical Full Snapshot (`pg_dump`)**:
   ```bash
   pg_dump --format=custom --no-owner --no-acl \
     --file="backup_affari_$(date -u +%Y%m%dT%H%M%SZ).dump" \
     "postgresql://${SQL_ADMIN_USER}@${SQL_HOST}:${SQL_PORT}/${SQL_DB_NAME}?sslmode=verify-full"
   ```
2. **Cloud SQL Managed On-Demand Backup**:
   - Trigger an automated Cloud SQL point-in-time recovery (PITR) checkpoint / on-demand snapshot prior to applying migrations.
   - Verify PITR binary/WAL archiving is enabled (`RPO <= 5 minutes`, `RTO <= 30 minutes`).
3. **Export Critical JSONB & Customer Tables Separately (Safety Net)**:
   ```bash
   psql ... -c "\copy (SELECT * FROM cms_documents WHERE key IN ('affari_bridge_ecosystem_v1','affari_locations_cms')) TO 'cms_affari_backup.csv' CSV HEADER"
   psql ... -c "\copy (SELECT id, uid, email, role, created_at FROM users) TO 'users_checksum_backup.csv' CSV HEADER"
   ```
4. **Restore Verification Drill**:
   - Restore the `.dump` file into an ephemeral staging database (`pg_restore --clean --if-exists`) and validate row counts on `users`, `orders`, `rfq_requests`, `appointments`, `products`, `blog_posts`, and `cms_documents` before touching production.

### 4.2 Zero-Downtime Expand-and-Contract Migration Protocol
1. **Phase A — Expand (Non-Destructive)**:
   - Generate versioned SQL migrations via `drizzle-kit generate` into `./drizzle/`.
   - Create all new normalized Affari tables (`organizations`, `properties`, `service_cases`, etc.) alongside existing tables. **Do NOT drop `cms_documents` rows or alter `users.role` destructively.**
   - Before adding the partial unique index on `appointments(visit_date, slot_time)`, run a read-only duplicate detection query and resolve any historic duplicate active slots first.
2. **Phase B — Backfill & Dual-Write Verification**:
   - Run an idempotent backfill script (`backend/db/migrations/backfillAffariFromCms.ts`) inside a transaction to hydrate normalized tables from `cms_documents.key = 'affari_bridge_ecosystem_v1'` and `affari_locations_cms`.
   - Verify record counts and checksums match 100% between the JSONB source and new tables.
   - Keep `affari_bridge_ecosystem_v1` frozen as an immutable archive record (`affari_bridge_ecosystem_v1_archive_<date>`).
3. **Phase C — Switch Reads/Writes & Monitor**:
   - Flip feature flag `AFFARI_RELATIONAL_STORE=true` to serve `/api/affari/*` from normalized PostgreSQL tables.
   - Monitor error rates, latency, and audit logs for 72 hours.
4. **Phase D — Contract (Only After Full Sign-Off)**:
   - Only after 72h clean production telemetry and a fresh backup, remove deprecated JSONB write paths (never delete archived snapshots for 90 days).

### 4.3 Rollback Playbook
| Failure Scenario | Immediate Rollback Action | Data Preservation Guarantee |
| :--- | :--- | :--- |
| Migration SQL fails mid-apply | Drizzle wraps DDL statements in a transaction; PostgreSQL rolls back atomically. | Zero partial schema state. |
| New Affari relational endpoints regress after cutover | Toggle `AFFARI_RELATIONAL_STORE=false` and redeploy previous container revision; legacy `cms_documents` blob remains intact. | Restore any delta rows written during the cutover window via export script. |
| Corrupted data or accidental destructive DDL | Put app in maintenance mode (`503`), restore Cloud SQL PITR to timestamp `T-1m` or `pg_restore` pre-change `.dump`, re-verify row counts and checksums, resume traffic. | Full recovery within RTO <= 30 min. |
