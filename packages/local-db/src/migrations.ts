export interface Migration {
  version: number
  name: string
  sql: string
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_offline_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS cached_conversations (
        owner_id TEXT NOT NULL,
        server_id TEXT NOT NULL,
        source TEXT NOT NULL,
        robot_id TEXT NOT NULL,
        chat_id TEXT NOT NULL,
        customer_json TEXT NOT NULL,
        support_level TEXT NOT NULL,
        status TEXT NOT NULL,
        assignee_json TEXT,
        last_message TEXT NOT NULL DEFAULT '',
        last_message_at TEXT,
        unread_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        synced_at TEXT NOT NULL,
        cache_status TEXT NOT NULL DEFAULT 'synced',
        PRIMARY KEY (owner_id, server_id),
        UNIQUE (owner_id, source, robot_id, chat_id)
      );

      CREATE INDEX IF NOT EXISTS idx_conversations_owner_updated
        ON cached_conversations (owner_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS cached_messages (
        owner_id TEXT NOT NULL,
        server_id TEXT NOT NULL,
        conversation_id TEXT NOT NULL,
        client_mutation_id TEXT,
        sender TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        text TEXT NOT NULL DEFAULT '',
        attachment_json TEXT,
        sent_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        delivery_status TEXT NOT NULL DEFAULT 'sent',
        synced_at TEXT NOT NULL,
        cache_status TEXT NOT NULL DEFAULT 'synced',
        PRIMARY KEY (owner_id, server_id),
        FOREIGN KEY (owner_id, conversation_id)
          REFERENCES cached_conversations (owner_id, server_id)
          ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_messages_owner_conversation
        ON cached_messages (owner_id, conversation_id, sent_at ASC, server_id ASC);

      CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_client_mutation
        ON cached_messages (owner_id, client_mutation_id)
        WHERE client_mutation_id IS NOT NULL;

      CREATE TABLE IF NOT EXISTS sync_state (
        owner_id TEXT NOT NULL,
        dataset TEXT NOT NULL,
        cursor TEXT,
        last_synced_at TEXT,
        status TEXT NOT NULL DEFAULT 'idle',
        PRIMARY KEY (owner_id, dataset)
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        owner_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (owner_id, key)
      );

      CREATE TABLE IF NOT EXISTS cached_orders (
        owner_id TEXT NOT NULL,
        server_id TEXT NOT NULL,
        code TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        status TEXT NOT NULL,
        payment_status TEXT NOT NULL,
        total_amount INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'IRR',
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        synced_at TEXT NOT NULL,
        PRIMARY KEY (owner_id, server_id)
      );

      CREATE INDEX IF NOT EXISTS idx_orders_owner_updated
        ON cached_orders (owner_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS cached_products (
        owner_id TEXT NOT NULL,
        server_id TEXT NOT NULL,
        title TEXT NOT NULL,
        slug TEXT NOT NULL,
        status TEXT NOT NULL,
        price_amount INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'IRR',
        inventory_quantity INTEGER NOT NULL DEFAULT 0,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        synced_at TEXT NOT NULL,
        PRIMARY KEY (owner_id, server_id)
      );

      CREATE INDEX IF NOT EXISTS idx_products_owner_updated
        ON cached_products (owner_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS cached_accounting_documents (
        owner_id TEXT NOT NULL,
        server_id TEXT NOT NULL,
        code TEXT NOT NULL,
        type TEXT NOT NULL,
        status TEXT NOT NULL,
        counterparty_name TEXT NOT NULL,
        total_amount INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'IRR',
        payload_json TEXT NOT NULL,
        issued_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        synced_at TEXT NOT NULL,
        PRIMARY KEY (owner_id, server_id)
      );

      CREATE INDEX IF NOT EXISTS idx_accounting_owner_updated
        ON cached_accounting_documents (owner_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS cached_reports (
        owner_id TEXT NOT NULL,
        report_key TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        synced_at TEXT NOT NULL,
        PRIMARY KEY (owner_id, report_key)
      );

      CREATE TABLE IF NOT EXISTS crm_contacts (
        owner_id TEXT NOT NULL,
        local_id TEXT NOT NULL,
        display_name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        tags_json TEXT NOT NULL DEFAULT '[]',
        notes_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        PRIMARY KEY (owner_id, local_id)
      );

      CREATE TABLE IF NOT EXISTS crm_tags (
        owner_id TEXT NOT NULL,
        local_id TEXT NOT NULL,
        title TEXT NOT NULL,
        color TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (owner_id, local_id)
      );

      CREATE TABLE IF NOT EXISTS crm_notes (
        owner_id TEXT NOT NULL,
        local_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        PRIMARY KEY (owner_id, local_id),
        FOREIGN KEY (owner_id, contact_id)
          REFERENCES crm_contacts (owner_id, local_id)
          ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS crm_tasks (
        owner_id TEXT NOT NULL,
        local_id TEXT NOT NULL,
        contact_id TEXT,
        title TEXT NOT NULL,
        due_at TEXT,
        completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        PRIMARY KEY (owner_id, local_id)
      );

      CREATE TABLE IF NOT EXISTS crm_interactions (
        owner_id TEXT NOT NULL,
        local_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        summary TEXT NOT NULL,
        occurred_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        PRIMARY KEY (owner_id, local_id),
        FOREIGN KEY (owner_id, contact_id)
          REFERENCES crm_contacts (owner_id, local_id)
          ON DELETE CASCADE
      );
    `,
  },
  {
    version: 2,
    name: 'scope_conversation_cache_by_operator',
    sql: `
      ALTER TABLE cached_conversations
        ADD COLUMN project_id TEXT NOT NULL DEFAULT '';

      DELETE FROM cached_messages;
      DELETE FROM cached_conversations;
    `,
  },
  {
    version: 3,
    name: 'add_chat_sync_versions',
    sql: `
      ALTER TABLE cached_conversations
        ADD COLUMN sync_version INTEGER NOT NULL DEFAULT 0;

      ALTER TABLE cached_messages
        ADD COLUMN sync_version INTEGER NOT NULL DEFAULT 0;
    `,
  },
  {
    version: 4,
    name: 'encrypt_financial_cache_payloads',
    sql: `
      DROP TABLE IF EXISTS cached_accounting_documents;

      CREATE TABLE cached_accounting_documents (
        owner_id TEXT NOT NULL,
        server_id TEXT NOT NULL,
        issued_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        synced_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        payload_ciphertext TEXT NOT NULL,
        PRIMARY KEY (owner_id, server_id)
      );

      CREATE INDEX IF NOT EXISTS idx_accounting_owner_issued
        ON cached_accounting_documents (owner_id, issued_at DESC, server_id DESC);

      CREATE INDEX IF NOT EXISTS idx_accounting_owner_expires
        ON cached_accounting_documents (owner_id, expires_at);

      ALTER TABLE cached_reports ADD COLUMN expires_at TEXT;

      DELETE FROM cached_reports WHERE report_key LIKE 'accounting:%';
      DELETE FROM sync_state WHERE dataset LIKE 'accounting:%';
    `,
  },
  {
    version: 5,
    name: 'index_local_cache_query_paths',
    sql: `
      CREATE INDEX IF NOT EXISTS idx_conversations_owner_list
        ON cached_conversations (owner_id, last_message_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_conversations_owner_source_list
        ON cached_conversations (owner_id, source, last_message_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_conversations_owner_support_list
        ON cached_conversations (owner_id, support_level, last_message_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_conversations_owner_status_list
        ON cached_conversations (owner_id, status, last_message_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_conversations_owner_assignee_list
        ON cached_conversations (owner_id, json_extract(assignee_json, '$.id'), last_message_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_conversations_owner_unread_list
        ON cached_conversations (owner_id, unread_count, last_message_at DESC, server_id DESC)
        WHERE deleted_at IS NULL AND unread_count > 0;

      CREATE INDEX IF NOT EXISTS idx_messages_owner_conversation_list
        ON cached_messages (owner_id, conversation_id, sent_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_orders_owner_list
        ON cached_orders (owner_id, updated_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_orders_owner_status_list
        ON cached_orders (owner_id, status, updated_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_products_owner_list
        ON cached_products (owner_id, updated_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_products_owner_status_list
        ON cached_products (owner_id, status, updated_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;

      ALTER TABLE cached_accounting_documents
        ADD COLUMN document_type TEXT;
      ALTER TABLE cached_accounting_documents
        ADD COLUMN document_status TEXT;
      ALTER TABLE cached_accounting_documents
        ADD COLUMN search_code TEXT;
      ALTER TABLE cached_accounting_documents
        ADD COLUMN search_counterparty_name TEXT;
      ALTER TABLE cached_accounting_documents
        ADD COLUMN search_description TEXT;

      -- Ciphertext-only rows cannot be backfilled without their owner key. Re-sync
      -- those documents instead of returning incomplete filtered pages.
      DELETE FROM cached_accounting_documents;
      DELETE FROM sync_state WHERE dataset LIKE 'accounting%';

      CREATE INDEX IF NOT EXISTS idx_accounting_owner_list
        ON cached_accounting_documents (owner_id, issued_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_accounting_owner_type_list
        ON cached_accounting_documents (owner_id, document_type, issued_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_accounting_owner_status_list
        ON cached_accounting_documents (owner_id, document_status, issued_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_accounting_owner_type_status_list
        ON cached_accounting_documents (owner_id, document_type, document_status, issued_at DESC, server_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_accounting_owner_deleted_issued
        ON cached_accounting_documents (owner_id, deleted_at, issued_at DESC, server_id DESC);

      CREATE INDEX IF NOT EXISTS idx_crm_contacts_owner_list
        ON crm_contacts (owner_id, display_name ASC, local_id ASC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_crm_tags_owner_list
        ON crm_tags (owner_id, title ASC, local_id ASC);
      CREATE INDEX IF NOT EXISTS idx_crm_notes_owner_list
        ON crm_notes (owner_id, created_at DESC, local_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_crm_notes_owner_contact_list
        ON crm_notes (owner_id, contact_id, created_at DESC, local_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_crm_tasks_owner_list
        ON crm_tasks (owner_id, completed ASC, due_at IS NULL ASC, due_at ASC, title ASC, local_id ASC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_crm_tasks_owner_contact_list
        ON crm_tasks (owner_id, contact_id, completed ASC, due_at IS NULL ASC, due_at ASC, title ASC, local_id ASC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_crm_interactions_owner_list
        ON crm_interactions (owner_id, occurred_at DESC, local_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_crm_interactions_owner_contact_list
        ON crm_interactions (owner_id, contact_id, occurred_at DESC, local_id DESC)
        WHERE deleted_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_crm_related_owner_contact
        ON crm_notes (owner_id, contact_id);
      CREATE INDEX IF NOT EXISTS idx_crm_tasks_owner_contact
        ON crm_tasks (owner_id, contact_id);
      CREATE INDEX IF NOT EXISTS idx_crm_interactions_owner_contact
        ON crm_interactions (owner_id, contact_id);
    `,
  },
]
