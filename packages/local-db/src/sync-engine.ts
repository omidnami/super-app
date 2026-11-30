import type { CanonicalMessage, Conversation, SyncChange } from '@superapp/chat-contracts'
import type { LocalDatabase } from './database'
import type { PayloadCipher } from './payload-cipher'
import type { AccountingSearchEncoder } from './repositories'
import {
  AccountingRepository,
  ConversationRepository,
  MessageRepository,
  OrderRepository,
  ProductRepository,
  SyncStateRepository,
} from './repositories'

export interface ApplySyncResult {
  applied: number
  cursor: string
  syncedAt: string
}

export interface SyncEngineOptions {
  accountingCipher?: PayloadCipher
  accountingRetentionDays?: number
  accountingSearchEncoder?: AccountingSearchEncoder
}

export class SyncEngine {
  private readonly conversations: ConversationRepository
  private readonly messages: MessageRepository
  private readonly orders: OrderRepository
  private readonly products: ProductRepository
  private readonly accounting: AccountingRepository
  private readonly syncState: SyncStateRepository

  constructor(
    private readonly database: LocalDatabase,
    private readonly options: SyncEngineOptions = {},
  ) {
    this.conversations = new ConversationRepository(database)
    this.messages = new MessageRepository(database)
    this.orders = new OrderRepository(database)
    this.products = new ProductRepository(database)
    this.accounting = new AccountingRepository(database, {
      cipher: options.accountingCipher,
      retentionDays: options.accountingRetentionDays,
      searchEncoder: options.accountingSearchEncoder,
    })
    this.syncState = new SyncStateRepository(database)
  }

  async applyChatChanges(
    ownerId: string,
    changes: SyncChange[],
    nextCursor: string,
    syncedAt = new Date().toISOString(),
  ): Promise<ApplySyncResult> {
    return this.database.transaction(async (transaction) => {
      const conversations = new ConversationRepository(transaction)
      const messages = new MessageRepository(transaction)
      const syncState = new SyncStateRepository(transaction)

      for (let index = 0; index < changes.length; ) {
        const first = changes[index]!
        let end = index + 1
        while (end < changes.length) {
          const next = changes[end]!
          if (
            next.entity !== first.entity ||
            next.op !== first.op ||
            (first.op === 'upsert' && next.version !== first.version)
          ) {
            break
          }
          end += 1
        }
        const run = changes.slice(index, end)
        if (first.entity === 'conversation') {
          if (first.op === 'delete') {
            await conversations.markDeletedMany(
              ownerId,
              run.map((change) => ({
                id: change.id,
                deletedAt: change.deleted_at || change.updated_at,
                syncVersion: change.version,
              })),
              syncedAt,
            )
          } else {
            const items = run.map((change) => {
              if (!change.data) throw new Error(`Conversation ${change.id} has no data`)
              return change.data as Conversation
            })
            await conversations.upsertMany(ownerId, items, syncedAt, first.version)
          }
        } else if (first.op === 'delete') {
          await messages.markDeletedMany(
            ownerId,
            run.map((change) => ({
              id: change.id,
              deletedAt: change.deleted_at || change.updated_at,
              syncVersion: change.version,
            })),
            syncedAt,
          )
        } else {
          const items = run.map((change) => {
            if (!change.data) throw new Error(`Message ${change.id} has no data`)
            return change.data as CanonicalMessage
          })
          await messages.upsertMany(ownerId, items, syncedAt, first.version)
        }
        index = end
      }

      await syncState.upsert(ownerId, 'chat', {
        cursor: nextCursor,
        lastSyncedAt: syncedAt,
        status: 'success',
      })

      return { applied: changes.length, cursor: nextCursor, syncedAt }
    })
  }

  async applyShopSnapshot(
    ownerId: string,
    orders: Parameters<OrderRepository['upsert']>[1][],
    products: Parameters<ProductRepository['upsert']>[1][],
    nextCursor: string,
    syncedAt = new Date().toISOString(),
  ): Promise<ApplySyncResult> {
    return this.database.transaction(async (transaction) => {
      const ordersRepository = new OrderRepository(transaction)
      const productsRepository = new ProductRepository(transaction)
      const syncState = new SyncStateRepository(transaction)

      await ordersRepository.upsertMany(ownerId, orders, syncedAt)
      await productsRepository.upsertMany(ownerId, products, syncedAt)

      await syncState.upsert(ownerId, 'shop', {
        cursor: nextCursor,
        lastSyncedAt: syncedAt,
        status: 'success',
      })
      return { applied: orders.length + products.length, cursor: nextCursor, syncedAt }
    })
  }

  async applyAccountingSnapshot(
    ownerId: string,
    documents: Parameters<AccountingRepository['upsert']>[1][],
    nextCursor: string,
    syncedAt = new Date().toISOString(),
  ): Promise<ApplySyncResult> {
    return this.database.transaction(async (transaction) => {
      const accountingRepository = new AccountingRepository(transaction, {
        cipher: this.options.accountingCipher,
        retentionDays: this.options.accountingRetentionDays,
        searchEncoder: this.options.accountingSearchEncoder,
      })
      const syncState = new SyncStateRepository(transaction)

      await accountingRepository.purgeExpired(ownerId)
      await accountingRepository.upsertMany(ownerId, documents, syncedAt)

      await syncState.upsert(ownerId, 'accounting', {
        cursor: nextCursor,
        lastSyncedAt: syncedAt,
        status: 'success',
      })
      return { applied: documents.length, cursor: nextCursor, syncedAt }
    })
  }

  async getCursor(ownerId: string, dataset: string) {
    return this.syncState.get(ownerId, dataset)
  }
}
