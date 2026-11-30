import type {
  AccountingDashboard,
  AccountingDocument,
  CanonicalMessage,
  Conversation,
  Order,
  Product,
} from '@superapp/chat-contracts'
import type { LocalDatabase, SqlValue } from './database'
import type { PayloadCipher } from './payload-cipher'

interface ConversationRow {
  owner_id: string
  project_id: string
  server_id: string
  source: Conversation['source']
  robot_id: string
  chat_id: string
  customer_json: string
  support_level: Conversation['support_level']
  status: Conversation['status']
  assignee_json: string | null
  last_message: string
  last_message_at: string | null
  unread_count: number
  created_at: string
  updated_at: string
  deleted_at: string | null
  sync_version: number
}

interface MessageRow {
  owner_id: string
  server_id: string
  conversation_id: string
  client_mutation_id: string | null
  sender: CanonicalMessage['sender']
  sender_id: string
  text: string
  attachment_json: string | null
  sent_at: string
  created_at: string
  updated_at: string
  deleted_at: string | null
  delivery_status: CanonicalMessage['delivery_status']
  sync_version: number
}

interface OrderRow {
  owner_id: string
  server_id: string
  code: string
  customer_name: string
  status: Order['status']
  payment_status: Order['payment_status']
  total_amount: number
  currency: 'IRR'
  payload_json: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

interface ProductRow {
  owner_id: string
  server_id: string
  title: string
  slug: string
  status: Product['status']
  price_amount: number
  currency: 'IRR'
  inventory_quantity: number
  payload_json: string
  updated_at: string
  deleted_at: string | null
}

interface AccountingRow {
  owner_id: string
  server_id: string
  issued_at: string
  updated_at: string
  deleted_at: string | null
  synced_at: string
  expires_at: string
  payload_ciphertext: string
  document_type: string | null
  document_status: string | null
  search_code: string | null
  search_counterparty_name: string | null
  search_description: string | null
}

const WRITE_BATCH_SIZE = 200

function batches<T>(items: T[]): T[][] {
  const result: T[][] = []
  for (let index = 0; index < items.length; index += WRITE_BATCH_SIZE) {
    result.push(items.slice(index, index + WRITE_BATCH_SIZE))
  }
  return result
}

function parseJson<T>(value: string | null): T | null {
  return value === null ? null : (JSON.parse(value) as T)
}

function parseOffset(cursor?: string) {
  const match = /^offset_(\d+)$/.exec(cursor || '')
  return match ? Number(match[1]) : 0
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, '\\$&')
}

function toConversation(row: ConversationRow): Conversation {
  return {
    id: row.server_id,
    project_id: row.project_id,
    source: row.source,
    robot_id: row.robot_id,
    chat_id: row.chat_id,
    customer: parseJson<Conversation['customer']>(row.customer_json)!,
    support_level: row.support_level,
    status: row.status,
    assignee: parseJson<Conversation['assignee']>(row.assignee_json),
    last_message: row.last_message,
    last_message_at: row.last_message_at,
    unread_count: row.unread_count,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at,
  }
}

function toMessage(row: MessageRow): CanonicalMessage {
  return {
    id: row.server_id,
    conversation_id: row.conversation_id,
    client_mutation_id: row.client_mutation_id,
    sender: row.sender,
    sender_id: row.sender_id,
    text: row.text,
    attachment: parseJson<CanonicalMessage['attachment']>(row.attachment_json),
    sent_at: row.sent_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at,
    delivery_status: row.delivery_status,
  }
}

function toOrder(row: OrderRow): Order {
  return parseJson<Order>(row.payload_json)!
}

function toProduct(row: ProductRow): Product {
  return parseJson<Product>(row.payload_json)!
}

export class ConversationRepository {
  constructor(private readonly database: LocalDatabase) {}

  async upsert(ownerId: string, conversation: Conversation, syncedAt: string, syncVersion = 0) {
    await this.upsertMany(ownerId, [conversation], syncedAt, syncVersion)
  }

  async upsertMany(
    ownerId: string,
    conversations: Conversation[],
    syncedAt: string,
    syncVersion = 0,
  ) {
    for (const batch of batches(conversations)) {
      const rows = batch.map((conversation) => ({
        owner_id: ownerId,
        project_id: conversation.project_id,
        server_id: conversation.id,
        source: conversation.source,
        robot_id: conversation.robot_id,
        chat_id: conversation.chat_id,
        customer_json: JSON.stringify(conversation.customer),
        support_level: conversation.support_level,
        status: conversation.status,
        assignee_json: conversation.assignee ? JSON.stringify(conversation.assignee) : null,
        last_message: conversation.last_message,
        last_message_at: conversation.last_message_at,
        unread_count: conversation.unread_count,
        created_at: conversation.created_at,
        updated_at: conversation.updated_at,
        deleted_at: conversation.deleted_at,
        synced_at: syncedAt,
        cache_status: 'synced',
        sync_version: syncVersion,
      }))
      await this.database.run(
        `INSERT INTO cached_conversations (
          owner_id, project_id, server_id, source, robot_id, chat_id, customer_json,
          support_level, status, assignee_json, last_message, last_message_at,
          unread_count, created_at, updated_at, deleted_at, synced_at, cache_status, sync_version
        ) SELECT
          json_extract(value, '$.owner_id'), json_extract(value, '$.project_id'),
          json_extract(value, '$.server_id'), json_extract(value, '$.source'),
          json_extract(value, '$.robot_id'), json_extract(value, '$.chat_id'),
          json_extract(value, '$.customer_json'), json_extract(value, '$.support_level'),
          json_extract(value, '$.status'), json_extract(value, '$.assignee_json'),
          json_extract(value, '$.last_message'), json_extract(value, '$.last_message_at'),
          json_extract(value, '$.unread_count'), json_extract(value, '$.created_at'),
          json_extract(value, '$.updated_at'), json_extract(value, '$.deleted_at'),
          json_extract(value, '$.synced_at'), json_extract(value, '$.cache_status'),
          json_extract(value, '$.sync_version')
        FROM json_each(?)
        WHERE TRUE
        ON CONFLICT(owner_id, server_id) DO UPDATE SET
          project_id = excluded.project_id,
          source = excluded.source,
          robot_id = excluded.robot_id,
          chat_id = excluded.chat_id,
          customer_json = excluded.customer_json,
          support_level = excluded.support_level,
          status = excluded.status,
          assignee_json = excluded.assignee_json,
          last_message = excluded.last_message,
          last_message_at = excluded.last_message_at,
          unread_count = excluded.unread_count,
          created_at = excluded.created_at,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          synced_at = excluded.synced_at,
          cache_status = excluded.cache_status,
          sync_version = excluded.sync_version
        WHERE (cached_conversations.deleted_at IS NULL
          AND (excluded.updated_at > cached_conversations.updated_at
            OR (excluded.updated_at = cached_conversations.updated_at
              AND excluded.sync_version >= cached_conversations.sync_version)))
          OR (cached_conversations.deleted_at IS NOT NULL
          AND (excluded.updated_at > cached_conversations.updated_at
            OR (excluded.updated_at = cached_conversations.updated_at
              AND excluded.sync_version > cached_conversations.sync_version)))`,
        [JSON.stringify(rows)],
      )
    }
  }

  async markDeleted(
    ownerId: string,
    id: string,
    deletedAt: string,
    syncedAt: string,
    syncVersion = 0,
  ) {
    await this.database.run(
      `UPDATE cached_conversations
       SET deleted_at = ?, updated_at = ?, synced_at = ?, cache_status = 'deleted', sync_version = ?
       WHERE owner_id = ? AND server_id = ?
         AND (? > updated_at OR (? = updated_at AND ? > sync_version))`,
      [deletedAt, deletedAt, syncedAt, syncVersion, ownerId, id, deletedAt, deletedAt, syncVersion],
    )
  }

  async markDeletedMany(
    ownerId: string,
    deletions: { id: string; deletedAt: string; syncVersion?: number }[],
    syncedAt: string,
  ) {
    for (const batch of batches(
      deletions.map((deletion) => ({ ...deletion, syncVersion: deletion.syncVersion ?? 0 })),
    )) {
      await this.database.run(
        `UPDATE cached_conversations
         SET deleted_at = json_extract(change.value, '$.deletedAt'),
             updated_at = json_extract(change.value, '$.deletedAt'),
             synced_at = ?, cache_status = 'deleted',
             sync_version = json_extract(change.value, '$.syncVersion')
         FROM json_each(?) AS change
         WHERE cached_conversations.owner_id = ?
           AND cached_conversations.server_id = json_extract(change.value, '$.id')
           AND (json_extract(change.value, '$.deletedAt') > cached_conversations.updated_at
             OR (json_extract(change.value, '$.deletedAt') = cached_conversations.updated_at
               AND json_extract(change.value, '$.syncVersion') > cached_conversations.sync_version))`,
        [syncedAt, JSON.stringify(batch), ownerId],
      )
    }
  }

  async markMissingDeleted(
    ownerId: string,
    retainedIds: string[],
    deletedAt: string,
    syncedAt: string,
  ) {
    await this.database.run(
      `UPDATE cached_conversations
       SET deleted_at = ?, updated_at = MAX(updated_at, ?), synced_at = ?, cache_status = 'deleted',
           sync_version = sync_version + 1
       WHERE owner_id = ? AND deleted_at IS NULL
         AND server_id NOT IN (SELECT value FROM json_each(?))`,
      [deletedAt, deletedAt, syncedAt, ownerId, JSON.stringify(retainedIds)],
    )
  }

  async get(ownerId: string, id: string) {
    const row = await this.database.get<ConversationRow>(
      'SELECT * FROM cached_conversations WHERE owner_id = ? AND server_id = ? AND deleted_at IS NULL',
      [ownerId, id],
    )
    return row ? toConversation(row) : null
  }

  async list(
    ownerId: string,
    filters: {
      search?: string
      source?: Conversation['source']
      supportLevel?: Conversation['support_level']
      status?: Conversation['status']
      assigneeId?: string
      unreadOnly?: boolean
      cursor?: string
      limit?: number
    } = {},
  ) {
    const conditions = ['owner_id = ?', 'deleted_at IS NULL']
    const params: SqlValue[] = [ownerId]
    if (filters.search) {
      conditions.push(
        "(last_message LIKE ? ESCAPE '\\' OR json_extract(customer_json, '$.display_name') LIKE ? ESCAPE '\\' OR chat_id LIKE ? ESCAPE '\\' OR json_extract(assignee_json, '$.name') LIKE ? ESCAPE '\\')",
      )
      const search = `%${escapeLike(filters.search)}%`
      params.push(search, search, search, search)
    }
    if (filters.source) {
      conditions.push('source = ?')
      params.push(filters.source)
    }
    if (filters.supportLevel) {
      conditions.push('support_level = ?')
      params.push(filters.supportLevel)
    }
    if (filters.status) {
      conditions.push('status = ?')
      params.push(filters.status)
    }
    if (filters.assigneeId) {
      conditions.push("json_extract(assignee_json, '$.id') = ?")
      params.push(filters.assigneeId)
    }
    if (filters.unreadOnly) conditions.push('unread_count > 0')

    const limit = Math.min(Math.max(filters.limit || 30, 1), 100)
    const offset = parseOffset(filters.cursor)
    params.push(limit + 1, offset)
    const rows = await this.database.all<ConversationRow>(
      `SELECT * FROM cached_conversations
       WHERE ${conditions.join(' AND ')}
       ORDER BY last_message_at DESC, server_id DESC
       LIMIT ? OFFSET ?`,
      params,
    )
    const hasMore = rows.length > limit
    const items = rows.slice(0, limit).map(toConversation)
    const nextOffset = offset + items.length
    return {
      items,
      next_cursor: hasMore ? `offset_${nextOffset}` : null,
      has_more: hasMore,
    }
  }
}

export class MessageRepository {
  constructor(private readonly database: LocalDatabase) {}

  async deleteSyntheticDuplicate(ownerId: string, message: CanonicalMessage) {
    if (message.id.startsWith('hub_')) return
    await this.database.run(
      `DELETE FROM cached_messages
       WHERE owner_id = ? AND conversation_id = ? AND server_id GLOB 'hub_*'
         AND sender = ? AND text = ? AND sent_at = ?
         AND (
           (attachment_json IS NULL AND ? IS NULL)
           OR (? IS NOT NULL AND json_extract(attachment_json, '$.id') = json_extract(?, '$.id'))
         )`,
      [
        ownerId,
        message.conversation_id,
        message.sender,
        message.text,
        message.sent_at,
        message.attachment ? JSON.stringify(message.attachment) : null,
        message.attachment ? JSON.stringify(message.attachment) : null,
        message.attachment ? JSON.stringify(message.attachment) : null,
      ],
    )
  }

  async deleteSyntheticDuplicates(ownerId: string, messages: CanonicalMessage[]) {
    const rows = messages
      .filter((message) => !message.id.startsWith('hub_'))
      .map((message) => ({
        conversation_id: message.conversation_id,
        sender: message.sender,
        text: message.text,
        sent_at: message.sent_at,
        attachment_id: message.attachment?.id ?? null,
      }))
    for (const batch of batches(rows)) {
      await this.database.run(
        `DELETE FROM cached_messages
         WHERE owner_id = ? AND server_id GLOB 'hub_*'
           AND EXISTS (
             SELECT 1 FROM json_each(?) AS duplicate
             WHERE duplicate.conversation_id = cached_messages.conversation_id
               AND duplicate.sender = cached_messages.sender
               AND duplicate.text = cached_messages.text
               AND duplicate.sent_at = cached_messages.sent_at
               AND (
                 (duplicate.attachment_id IS NULL AND cached_messages.attachment_json IS NULL)
                 OR (duplicate.attachment_id IS NOT NULL
                   AND json_extract(cached_messages.attachment_json, '$.id') = duplicate.attachment_id)
               )
           )`,
        [ownerId, JSON.stringify(batch)],
      )
    }
  }

  async upsert(
    ownerId: string,
    message: CanonicalMessage,
    syncedAt: string,
    syncVersion = 0,
    force = false,
  ) {
    await this.upsertMany(ownerId, [message], syncedAt, syncVersion, force)
  }

  async upsertMany(
    ownerId: string,
    messages: CanonicalMessage[],
    syncedAt: string,
    syncVersion = 0,
    force = false,
    syncVersions?: number[],
  ) {
    for (const [batchIndex, batch] of batches(messages).entries()) {
      const rows = batch.map((message, index) => ({
        owner_id: ownerId,
        server_id: message.id,
        conversation_id: message.conversation_id,
        client_mutation_id: message.client_mutation_id,
        sender: message.sender,
        sender_id: message.sender_id,
        text: message.text,
        attachment_json: message.attachment ? JSON.stringify(message.attachment) : null,
        sent_at: message.sent_at,
        created_at: message.created_at,
        updated_at: message.updated_at,
        deleted_at: message.deleted_at,
        delivery_status: message.delivery_status,
        synced_at: syncedAt,
        cache_status: 'synced',
        sync_version: syncVersion,
        force: force ? 1 : 0,
      }))
      await this.database.run(
        `INSERT INTO cached_messages (
          owner_id, server_id, conversation_id, client_mutation_id, sender,
          sender_id, text, attachment_json, sent_at, created_at, updated_at,
          deleted_at, delivery_status, synced_at, cache_status, sync_version
        ) SELECT
          json_extract(value, '$.owner_id'), json_extract(value, '$.server_id'),
          json_extract(value, '$.conversation_id'), json_extract(value, '$.client_mutation_id'),
          json_extract(value, '$.sender'), json_extract(value, '$.sender_id'),
          json_extract(value, '$.text'), json_extract(value, '$.attachment_json'),
          json_extract(value, '$.sent_at'), json_extract(value, '$.created_at'),
          json_extract(value, '$.updated_at'), json_extract(value, '$.deleted_at'),
          json_extract(value, '$.delivery_status'), json_extract(value, '$.synced_at'),
          json_extract(value, '$.cache_status'), json_extract(value, '$.sync_version')
        FROM json_each(?)
        WHERE TRUE
        ON CONFLICT(owner_id, server_id) DO UPDATE SET
          conversation_id = excluded.conversation_id,
          client_mutation_id = excluded.client_mutation_id,
          sender = excluded.sender,
          sender_id = excluded.sender_id,
          text = excluded.text,
          attachment_json = excluded.attachment_json,
          sent_at = excluded.sent_at,
          created_at = excluded.created_at,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          delivery_status = excluded.delivery_status,
          synced_at = excluded.synced_at,
          cache_status = excluded.cache_status,
          sync_version = excluded.sync_version
        WHERE ${force ? 'TRUE' : 'FALSE'} OR (cached_messages.deleted_at IS NULL
          AND (excluded.updated_at > cached_messages.updated_at
            OR (excluded.updated_at = cached_messages.updated_at
              AND excluded.sync_version >= cached_messages.sync_version)))
          OR (cached_messages.deleted_at IS NOT NULL
          AND (excluded.updated_at > cached_messages.updated_at
            OR (excluded.updated_at = cached_messages.updated_at
              AND excluded.sync_version > cached_messages.sync_version)))`,
        [JSON.stringify(rows)],
      )
    }
  }

  async markDeleted(
    ownerId: string,
    id: string,
    deletedAt: string,
    syncedAt: string,
    syncVersion = 0,
  ) {
    await this.database.run(
      `UPDATE cached_messages
       SET deleted_at = ?, updated_at = ?, synced_at = ?, cache_status = 'deleted', sync_version = ?
       WHERE owner_id = ? AND server_id = ?
         AND (? > updated_at OR (? = updated_at AND ? > sync_version))`,
      [deletedAt, deletedAt, syncedAt, syncVersion, ownerId, id, deletedAt, deletedAt, syncVersion],
    )
  }

  async markDeletedMany(
    ownerId: string,
    deletions: { id: string; deletedAt: string; syncVersion?: number }[],
    syncedAt: string,
  ) {
    for (const batch of batches(
      deletions.map((deletion) => ({ ...deletion, syncVersion: deletion.syncVersion ?? 0 })),
    )) {
      await this.database.run(
        `UPDATE cached_messages
         SET deleted_at = json_extract(change.value, '$.deletedAt'),
             updated_at = json_extract(change.value, '$.deletedAt'),
             synced_at = ?, cache_status = 'deleted',
             sync_version = json_extract(change.value, '$.syncVersion')
         FROM json_each(?) AS change
         WHERE cached_messages.owner_id = ?
           AND cached_messages.server_id = json_extract(change.value, '$.id')
           AND (json_extract(change.value, '$.deletedAt') > cached_messages.updated_at
             OR (json_extract(change.value, '$.deletedAt') = cached_messages.updated_at
               AND json_extract(change.value, '$.syncVersion') > cached_messages.sync_version))`,
        [syncedAt, JSON.stringify(batch), ownerId],
      )
    }
  }

  async markMissingDeleted(
    ownerId: string,
    conversationId: string,
    retainedIds: string[],
    deletedAt: string,
    syncedAt: string,
  ) {
    await this.database.run(
      `UPDATE cached_messages
       SET deleted_at = ?, updated_at = MAX(updated_at, ?), synced_at = ?, cache_status = 'deleted',
           sync_version = sync_version + 1
       WHERE owner_id = ? AND conversation_id = ? AND deleted_at IS NULL
         AND server_id NOT IN (SELECT value FROM json_each(?))`,
      [deletedAt, deletedAt, syncedAt, ownerId, conversationId, JSON.stringify(retainedIds)],
    )
  }

  async list(
    ownerId: string,
    conversationId: string,
    options: { cursor?: string; before?: string; limit?: number } = {},
  ) {
    const limit = Math.min(Math.max(options.limit || 50, 1), 200)
    const offset = parseOffset(options.cursor)
    const conditions = ['owner_id = ?', 'conversation_id = ?', 'deleted_at IS NULL']
    const params: SqlValue[] = [ownerId, conversationId]
    if (options.before) {
      conditions.push(
        `(sent_at, server_id) < (
          SELECT sent_at, server_id FROM cached_messages
          WHERE owner_id = ? AND server_id = ?
        )`,
      )
      params.push(ownerId, options.before)
    }
    params.push(limit + 1, offset)
    const rows = await this.database.all<MessageRow>(
      `SELECT * FROM cached_messages
       WHERE ${conditions.join(' AND ')}
       ORDER BY sent_at DESC, server_id DESC
       LIMIT ? OFFSET ?`,
      params,
    )
    const hasMore = rows.length > limit
    const items = rows.slice(0, limit).reverse().map(toMessage)
    const nextOffset = offset + items.length
    return {
      items,
      next_cursor: hasMore ? `offset_${nextOffset}` : null,
      has_more: hasMore,
    }
  }
}

export class SyncStateRepository {
  constructor(private readonly database: LocalDatabase) {}

  async get(ownerId: string, dataset: string) {
    return this.database.get<{
      owner_id: string
      dataset: string
      cursor: string | null
      last_synced_at: string | null
      status: string
    }>('SELECT * FROM sync_state WHERE owner_id = ? AND dataset = ?', [ownerId, dataset])
  }

  async upsert(
    ownerId: string,
    dataset: string,
    values: { cursor?: string | null; lastSyncedAt?: string | null; status?: string },
  ) {
    await this.database.run(
      `INSERT INTO sync_state (owner_id, dataset, cursor, last_synced_at, status)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(owner_id, dataset) DO UPDATE SET
         cursor = excluded.cursor,
         last_synced_at = excluded.last_synced_at,
         status = excluded.status`,
      [
        ownerId,
        dataset,
        values.cursor ?? null,
        values.lastSyncedAt ?? null,
        values.status ?? 'idle',
      ],
    )
  }
}

export class OrderRepository {
  constructor(private readonly database: LocalDatabase) {}

  async upsert(ownerId: string, order: Order, syncedAt: string) {
    await this.upsertMany(ownerId, [order], syncedAt)
  }

  async upsertMany(ownerId: string, orders: Order[], syncedAt: string) {
    for (const batch of batches(orders)) {
      const rows = batch.map((order) => ({
        owner_id: ownerId,
        server_id: order.id,
        code: order.code,
        customer_name: order.customer_name,
        status: order.status,
        payment_status: order.payment_status,
        total_amount: order.total.amount,
        currency: order.total.currency,
        payload_json: JSON.stringify(order),
        created_at: order.created_at,
        updated_at: order.updated_at,
        deleted_at: order.deleted_at,
        synced_at: syncedAt,
      }))
      await this.database.run(
        `INSERT INTO cached_orders (
          owner_id, server_id, code, customer_name, status, payment_status,
          total_amount, currency, payload_json, created_at, updated_at, deleted_at, synced_at
        ) SELECT
          json_extract(value, '$.owner_id'), json_extract(value, '$.server_id'),
          json_extract(value, '$.code'), json_extract(value, '$.customer_name'),
          json_extract(value, '$.status'), json_extract(value, '$.payment_status'),
          json_extract(value, '$.total_amount'), json_extract(value, '$.currency'),
          json_extract(value, '$.payload_json'), json_extract(value, '$.created_at'),
          json_extract(value, '$.updated_at'), json_extract(value, '$.deleted_at'),
          json_extract(value, '$.synced_at')
        FROM json_each(?)
        WHERE TRUE
        ON CONFLICT(owner_id, server_id) DO UPDATE SET
          code = excluded.code, customer_name = excluded.customer_name,
          status = excluded.status, payment_status = excluded.payment_status,
          total_amount = excluded.total_amount, currency = excluded.currency,
          payload_json = excluded.payload_json, created_at = excluded.created_at,
          updated_at = excluded.updated_at, deleted_at = excluded.deleted_at,
          synced_at = excluded.synced_at
        WHERE excluded.updated_at >= cached_orders.updated_at`,
        [JSON.stringify(rows)],
      )
    }
  }

  async markDeleted(ownerId: string, id: string, deletedAt: string, syncedAt: string) {
    await this.database.run(
      'UPDATE cached_orders SET deleted_at = ?, updated_at = ?, synced_at = ? WHERE owner_id = ? AND server_id = ?',
      [deletedAt, deletedAt, syncedAt, ownerId, id],
    )
  }

  async get(ownerId: string, id: string) {
    const row = await this.database.get<OrderRow>(
      'SELECT * FROM cached_orders WHERE owner_id = ? AND server_id = ? AND deleted_at IS NULL',
      [ownerId, id],
    )
    return row ? toOrder(row) : null
  }

  async list(
    ownerId: string,
    options: { cursor?: string; limit?: number; status?: Order['status']; search?: string } = {},
  ) {
    const limit = Math.min(Math.max(options.limit || 30, 1), 100)
    const offset = parseOffset(options.cursor)
    const conditions = ['owner_id = ?', 'deleted_at IS NULL']
    const params: SqlValue[] = [ownerId]
    if (options.status) {
      conditions.push('status = ?')
      params.push(options.status)
    }
    const search = options.search?.trim()
    if (search) {
      conditions.push("(code LIKE ? ESCAPE '\\' OR customer_name LIKE ? ESCAPE '\\')")
      const pattern = `%${escapeLike(search)}%`
      params.push(pattern, pattern)
    }
    params.push(limit + 1, offset)
    const rows = await this.database.all<OrderRow>(
      `SELECT * FROM cached_orders WHERE ${conditions.join(' AND ')} ORDER BY updated_at DESC, server_id DESC LIMIT ? OFFSET ?`,
      params,
    )
    const hasMore = rows.length > limit
    const items = rows.slice(0, limit).map(toOrder)
    return {
      items,
      next_cursor: hasMore ? `offset_${offset + items.length}` : null,
      has_more: hasMore,
    }
  }
}

export class ProductRepository {
  constructor(private readonly database: LocalDatabase) {}

  async upsert(ownerId: string, product: Product, syncedAt: string) {
    await this.upsertMany(ownerId, [product], syncedAt)
  }

  async upsertMany(ownerId: string, products: Product[], syncedAt: string) {
    for (const batch of batches(products)) {
      const rows = batch.map((product) => ({
        owner_id: ownerId,
        server_id: product.id,
        title: product.title,
        slug: product.slug,
        status: product.status,
        price_amount: product.price.amount,
        currency: product.price.currency,
        inventory_quantity: product.inventory_quantity,
        payload_json: JSON.stringify(product),
        updated_at: product.updated_at,
        deleted_at: product.deleted_at,
        synced_at: syncedAt,
      }))
      await this.database.run(
        `INSERT INTO cached_products (
          owner_id, server_id, title, slug, status, price_amount, currency,
          inventory_quantity, payload_json, updated_at, deleted_at, synced_at
        ) SELECT
          json_extract(value, '$.owner_id'), json_extract(value, '$.server_id'),
          json_extract(value, '$.title'), json_extract(value, '$.slug'),
          json_extract(value, '$.status'), json_extract(value, '$.price_amount'),
          json_extract(value, '$.currency'), json_extract(value, '$.inventory_quantity'),
          json_extract(value, '$.payload_json'), json_extract(value, '$.updated_at'),
          json_extract(value, '$.deleted_at'), json_extract(value, '$.synced_at')
        FROM json_each(?)
        WHERE TRUE
        ON CONFLICT(owner_id, server_id) DO UPDATE SET
          title = excluded.title, slug = excluded.slug, status = excluded.status,
          price_amount = excluded.price_amount, currency = excluded.currency,
          inventory_quantity = excluded.inventory_quantity,
          payload_json = excluded.payload_json, updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at, synced_at = excluded.synced_at
        WHERE excluded.updated_at >= cached_products.updated_at`,
        [JSON.stringify(rows)],
      )
    }
  }

  async markDeleted(ownerId: string, id: string, deletedAt: string, syncedAt: string) {
    await this.database.run(
      'UPDATE cached_products SET deleted_at = ?, updated_at = ?, synced_at = ? WHERE owner_id = ? AND server_id = ?',
      [deletedAt, deletedAt, syncedAt, ownerId, id],
    )
  }

  async get(ownerId: string, id: string) {
    const row = await this.database.get<ProductRow>(
      'SELECT * FROM cached_products WHERE owner_id = ? AND server_id = ? AND deleted_at IS NULL',
      [ownerId, id],
    )
    return row ? toProduct(row) : null
  }

  async list(
    ownerId: string,
    options: { cursor?: string; limit?: number; search?: string; status?: Product['status'] } = {},
  ) {
    const limit = Math.min(Math.max(options.limit || 30, 1), 100)
    const offset = parseOffset(options.cursor)
    const conditions = ['owner_id = ?', 'deleted_at IS NULL']
    const params: SqlValue[] = [ownerId]
    if (options.status) {
      conditions.push('status = ?')
      params.push(options.status)
    }
    const search = options.search?.trim()
    if (search) {
      conditions.push("(title LIKE ? ESCAPE '\\' OR slug LIKE ? ESCAPE '\\')")
      const pattern = `%${escapeLike(search)}%`
      params.push(pattern, pattern)
    }
    params.push(limit + 1, offset)
    const rows = await this.database.all<ProductRow>(
      `SELECT * FROM cached_products WHERE ${conditions.join(' AND ')} ORDER BY updated_at DESC, server_id DESC LIMIT ? OFFSET ?`,
      params,
    )
    const hasMore = rows.length > limit
    const items = rows.slice(0, limit).map(toProduct)
    return {
      items,
      next_cursor: hasMore ? `offset_${offset + items.length}` : null,
      has_more: hasMore,
    }
  }
}

export const ACCOUNTING_CACHE_RETENTION_DAYS = 30

export type AccountingSearchEncoder = (ownerId: string, value: string) => Promise<string>

export interface AccountingRepositoryOptions {
  cipher?: PayloadCipher
  retentionDays?: number
  now?: () => Date
  searchEncoder?: AccountingSearchEncoder
}

async function encodeAccountingSearch(ownerId: string, value: string) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Accounting cache requires a search encoder on this platform.')
  }
  const input = new TextEncoder().encode(
    `superapp.accounting.search.v1\0${ownerId}\0${value}`,
  )
  const digest = await globalThis.crypto.subtle.digest('SHA-256', input)
  return Array.from(new Uint8Array(digest).slice(0, 12), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

function createAccountSearchText(encoder: AccountingSearchEncoder) {
  const characters = new Map<string, string>()
  return async (ownerId: string, value: string) => {
    let encoded = ''
    for (const character of value.toLocaleLowerCase('fa')) {
      let token = characters.get(character)
      if (!token) {
        token = await encoder(ownerId, character)
        characters.set(character, token)
      }
      encoded += token
    }
    return encoded
  }
}

function dateBoundary(value: string | undefined, endOfDay: boolean) {
  const trimmed = value?.trim()
  if (!trimmed) return undefined
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
  const normalized = dateOnly
    ? `${trimmed}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`
    : trimmed
  const timestamp = Date.parse(normalized)
  if (
    !Number.isFinite(timestamp) ||
    (dateOnly && new Date(timestamp).toISOString().slice(0, 10) !== trimmed)
  ) {
    throw new Error('Accounting date range is invalid.')
  }
  return new Date(timestamp).toISOString()
}

export class AccountingRepository {
  private readonly cipher?: PayloadCipher
  private readonly retentionDays: number
  private readonly now: () => Date
  private readonly searchEncoder?: AccountingSearchEncoder
  private readonly encodeSearchText: (ownerId: string, value: string) => Promise<string>

  constructor(
    private readonly database: LocalDatabase,
    options: AccountingRepositoryOptions = {},
  ) {
    this.cipher = options.cipher
    this.retentionDays = Math.min(
      Math.max(options.retentionDays ?? ACCOUNTING_CACHE_RETENTION_DAYS, 1),
      365,
    )
    this.now = options.now || (() => new Date())
    this.searchEncoder = options.searchEncoder
    this.encodeSearchText = createAccountingSearchText(options.searchEncoder || encodeAccountingSearch)
  }

  private requireCipher() {
    if (!this.cipher) throw new Error('Encrypted accounting cache requires a PayloadCipher.')
    return this.cipher
  }

  private expiresAt() {
    return new Date(this.now().getTime() + this.retentionDays * 24 * 60 * 60 * 1000).toISOString()
  }

  async purgeExpired(ownerId: string) {
    const now = this.now().toISOString()
    await this.database.run(
      'DELETE FROM cached_accounting_documents WHERE owner_id = ? AND expires_at <= ?',
      [ownerId, now],
    )
    await this.database.run(
      "DELETE FROM cached_reports WHERE owner_id = ? AND report_key LIKE 'accounting:%' AND expires_at <= ?",
      [ownerId, now],
    )
  }

  async upsert(ownerId: string, document: AccountingDocument, syncedAt: string) {
    await this.upsertMany(ownerId, [document], syncedAt)
  }

  async upsertMany(ownerId: string, documents: AccountingDocument[], syncedAt: string) {
    const cipher = this.requireCipher()
    const rows = []
    for (const document of documents) {
      rows.push({
        owner_id: ownerId,
        server_id: document.id,
        issued_at: document.issued_at,
        updated_at: document.updated_at,
        deleted_at: document.deleted_at,
        synced_at: syncedAt,
        expires_at: this.expiresAt(),
        payload_ciphertext: await cipher.encrypt(JSON.stringify(document)),
        document_type: document.type,
        document_status: document.status,
        search_code: await this.encodeSearchText(ownerId, document.code),
        search_counterparty_name: await this.encodeSearchText(ownerId, document.counterparty_name),
        search_description: await this.encodeSearchText(ownerId, document.description),
      })
    }
    for (const batch of batches(rows)) {
      await this.database.run(
        `INSERT INTO cached_accounting_documents (
          owner_id, server_id, issued_at, updated_at, deleted_at, synced_at, expires_at,
          payload_ciphertext, document_type, document_status, search_code,
          search_counterparty_name, search_description
        ) SELECT
          json_extract(value, '$.owner_id'), json_extract(value, '$.server_id'),
          json_extract(value, '$.issued_at'), json_extract(value, '$.updated_at'),
          json_extract(value, '$.deleted_at'), json_extract(value, '$.synced_at'),
          json_extract(value, '$.expires_at'), json_extract(value, '$.payload_ciphertext'),
          json_extract(value, '$.document_type'), json_extract(value, '$.document_status'),
          json_extract(value, '$.search_code'), json_extract(value, '$.search_counterparty_name'),
          json_extract(value, '$.search_description')
        FROM json_each(?)
        WHERE TRUE
        ON CONFLICT(owner_id, server_id) DO UPDATE SET
          issued_at = excluded.issued_at,
          updated_at = excluded.updated_at,
          deleted_at = excluded.deleted_at,
          synced_at = excluded.synced_at,
          expires_at = excluded.expires_at,
          payload_ciphertext = excluded.payload_ciphertext,
          document_type = excluded.document_type,
          document_status = excluded.document_status,
          search_code = excluded.search_code,
          search_counterparty_name = excluded.search_counterparty_name,
          search_description = excluded.search_description
        WHERE excluded.updated_at >= cached_accounting_documents.updated_at`,
        [JSON.stringify(batch)],
      )
    }
  }

  async markDeleted(ownerId: string, id: string, deletedAt: string, syncedAt: string) {
    await this.database.run(
      `UPDATE cached_accounting_documents
       SET deleted_at = ?, updated_at = ?, synced_at = ?, expires_at = ?
       WHERE owner_id = ? AND server_id = ? AND ? >= updated_at`,
      [deletedAt, deletedAt, syncedAt, this.expiresAt(), ownerId, id, deletedAt],
    )
  }

  async get(ownerId: string, id: string) {
    await this.purgeExpired(ownerId)
    const row = await this.database.get<AccountingRow>(
      'SELECT * FROM cached_accounting_documents WHERE owner_id = ? AND server_id = ? AND deleted_at IS NULL',
      [ownerId, id],
    )
    if (!row) return null
    return JSON.parse(
      await this.requireCipher().decrypt(row.payload_ciphertext),
    ) as AccountingDocument
  }

  async list(
    ownerId: string,
    options: {
      cursor?: string
      limit?: number
      search?: string
      type?: AccountingDocument['type']
      status?: AccountingDocument['status']
      issued_from?: string
      issued_to?: string
    } = {},
  ) {
    await this.purgeExpired(ownerId)
    const requestedLimit = Number(options.limit)
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(Math.floor(requestedLimit), 1), 100)
      : 30
    const offset = parseOffset(options.cursor)
    const conditions = ['owner_id = ?', 'deleted_at IS NULL']
    const params: SqlValue[] = [ownerId]
    const from = dateBoundary(options.issued_from, false)
    const to = dateBoundary(options.issued_to, true)
    if (from && to && Date.parse(from) > Date.parse(to)) {
      throw new Error('Accounting date range is invalid.')
    }
    if (from) {
      conditions.push('issued_at >= ?')
      params.push(from)
    }
    if (to) {
      conditions.push('issued_at <= ?')
      params.push(to)
    }
    if (options.type) {
      conditions.push('document_type = ?')
      params.push(options.type)
    }
    if (options.status) {
      conditions.push('document_status = ?')
      params.push(options.status)
    }
    const search = options.search?.trim()
    if (search) {
      const encodedSearch = await this.encodeSearchText(ownerId, search)
      const pattern = `%${escapeLike(encodedSearch)}%`
      conditions.push(
        "(search_code LIKE ? ESCAPE '\\' OR search_counterparty_name LIKE ? ESCAPE '\\' OR search_description LIKE ? ESCAPE '\\')",
      )
      params.push(pattern, pattern, pattern)
    }
    params.push(limit + 1, offset)
    const rows = await this.database.all<AccountingRow>(
      `SELECT * FROM cached_accounting_documents
       WHERE ${conditions.join(' AND ')}
       ORDER BY issued_at DESC, server_id DESC
       LIMIT ? OFFSET ?`,
      params,
    )
    const cipher = this.requireCipher()
    const items: AccountingDocument[] = []
    for (const row of rows.slice(0, limit)) {
      items.push(JSON.parse(await cipher.decrypt(row.payload_ciphertext)) as AccountingDocument)
    }
    const hasMore = rows.length > limit
    const nextOffset = offset + items.length
    return {
      items,
      next_cursor: hasMore ? `offset_${nextOffset}` : null,
      has_more: hasMore,
    }
  }

  async getDashboard(ownerId: string): Promise<AccountingDashboard | null> {
    await this.purgeExpired(ownerId)
    const row = await this.database.get<{ payload_json: string }>(
      "SELECT payload_json FROM cached_reports WHERE owner_id = ? AND report_key = 'accounting:dashboard'",
      [ownerId],
    )
    if (!row) return null
    return JSON.parse(await this.requireCipher().decrypt(row.payload_json)) as AccountingDashboard
  }

  async saveDashboard(
    ownerId: string,
    dashboard: AccountingDashboard,
    syncedAt = this.now().toISOString(),
  ) {
    const payloadJson = await this.requireCipher().encrypt(JSON.stringify(dashboard))
    await this.database.transaction(async (transaction) => {
      await new AccountingRepository(transaction, {
        cipher: this.cipher,
        retentionDays: this.retentionDays,
        now: this.now,
        searchEncoder: this.searchEncoder,
      }).purgeExpired(ownerId)
      await transaction.run(
        `INSERT INTO cached_reports (owner_id, report_key, payload_json, updated_at, synced_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(owner_id, report_key) DO UPDATE SET
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at,
           synced_at = excluded.synced_at,
           expires_at = excluded.expires_at
         WHERE excluded.updated_at >= cached_reports.updated_at`,
        [
          ownerId,
          'accounting:dashboard',
          payloadJson,
          dashboard.updated_at,
          syncedAt,
          this.expiresAt(),
        ],
      )
      await new SyncStateRepository(transaction).upsert(ownerId, 'accounting:dashboard', {
        lastSyncedAt: syncedAt,
        status: 'success',
      })
    })
  }

  async saveDocuments(
    ownerId: string,
    documents: AccountingDocument[],
    syncedAt = this.now().toISOString(),
  ) {
    await this.database.transaction(async (transaction) => {
      const repository = new AccountingRepository(transaction, {
        cipher: this.cipher,
        retentionDays: this.retentionDays,
        now: this.now,
        searchEncoder: this.searchEncoder,
      })
      await repository.purgeExpired(ownerId)
      await repository.upsertMany(ownerId, documents, syncedAt)
      await new SyncStateRepository(transaction).upsert(ownerId, 'accounting:documents', {
        lastSyncedAt: syncedAt,
        status: 'success',
      })
    })
  }

  getSyncState(ownerId: string, dataset: string) {
    return new SyncStateRepository(this.database).get(ownerId, dataset)
  }

  async clear(ownerId: string) {
    await this.database.transaction(async (transaction) => {
      await transaction.run('DELETE FROM cached_accounting_documents WHERE owner_id = ?', [ownerId])
      await transaction.run(
        "DELETE FROM cached_reports WHERE owner_id = ? AND report_key LIKE 'accounting:%'",
        [ownerId],
      )
      await transaction.run(
        "DELETE FROM sync_state WHERE owner_id = ? AND dataset LIKE 'accounting:%'",
        [ownerId],
      )
    })
  }
}

export class AppSettingsRepository {
  constructor(private readonly database: LocalDatabase) {}

  async set<T>(ownerId: string, key: string, value: T) {
    const updatedAt = new Date().toISOString()
    await this.database.run(
      `INSERT INTO app_settings (owner_id, key, value_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(owner_id, key) DO UPDATE SET
         value_json = excluded.value_json, updated_at = excluded.updated_at`,
      [ownerId, key, JSON.stringify(value), updatedAt],
    )
  }

  async get<T>(ownerId: string, key: string): Promise<T | null> {
    const row = await this.database.get<{ value_json: string }>(
      'SELECT value_json FROM app_settings WHERE owner_id = ? AND key = ?',
      [ownerId, key],
    )
    return row ? (JSON.parse(row.value_json) as T) : null
  }
}
