import { useEffect, useState, type ReactNode } from 'react'
import { ArrowDownLeft, ArrowUpRight, FileText, RefreshCw, Scale, Wallet } from 'lucide-react'
import type { AccountingApi } from '@superapp/api-client'
import type { AccountingDashboard, AccountingDocument } from '@superapp/chat-contracts'
import {
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_STATUS_OPTIONS,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_TYPE_OPTIONS,
  useAccounting,
  type AccountingCache,
  type AccountingResource,
} from '@superapp/accounting'
import { useTheme } from '@superapp/theme'
import { formatMoney } from '../src/format'
import {
  Badge,
  Button,
  Card,
  MoneyText,
  PersianDateText,
  SearchBar,
  Select,
  Tabs,
  TextField,
} from './primitives'
import { EmptyState, ErrorState, OfflineBanner, Skeleton, SyncStatusBar } from './feedback'
import { InfiniteList } from './lists'
import { StaleDataBadge } from './chat'
import { ModuleHero } from './module'

export interface AccountingScreenProps {
  api: AccountingApi
  ownerId: string
  accessToken?: string
  cache?: AccountingCache
  isOnline?: boolean
  canRead: boolean
}

function ResourceState<T>({
  resource,
  onRetry,
  children,
}: {
  resource: AccountingResource<T>
  onRetry: () => void
  children: (data: T) => ReactNode
}) {
  if (resource.status === 'loading' || resource.status === 'idle') {
    return (
      <div className="accounting-loading">
        <Skeleton width="60%" height={24} />
        <Skeleton width="100%" height={80} />
        <Skeleton width="100%" height={80} />
      </div>
    )
  }
  if (resource.status === 'error') {
    return (
      <ErrorState message={resource.error || 'دریافت داده مالی ناموفق بود.'} onRetry={onRetry} />
    )
  }
  if (!resource.data) return null
  return <>{children(resource.data)}</>
}

function AccountingSyncStatus({
  resource,
  onRetry,
}: {
  resource: AccountingResource<unknown>
  onRetry: () => void
}) {
  const { tokens } = useTheme()
  const status =
    resource.status === 'loading' || resource.status === 'idle'
      ? 'syncing'
      : resource.status === 'error'
        ? 'error'
        : resource.dataSource === 'cache'
          ? 'stale'
          : 'success'
  return (
    <div className="accounting-sync" style={{ gap: tokens.spacing.xs }}>
      <SyncStatusBar
        status={status}
        lastSyncedAt={resource.lastSyncedAt || undefined}
        onPress={onRetry}
      />
      <StaleDataBadge stale={resource.dataSource === 'cache'} />
    </div>
  )
}

function dateError(value?: string) {
  if (!value) return undefined
  const timestamp = Date.parse(`${value}T00:00:00.000Z`)
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== value
  ) {
    return 'تاریخ باید با قالب YYYY-MM-DD باشد.'
  }
  return undefined
}

function DocumentFilters({ accounting }: { accounting: ReturnType<typeof useAccounting> }) {
  const { filters } = accounting
  const fromError = dateError(filters.issued_from)
  const toError = dateError(filters.issued_to)
  const rangeError =
    !fromError && !toError && filters.issued_from && filters.issued_to
      ? filters.issued_from > filters.issued_to
        ? 'تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد.'
        : undefined
      : undefined
  return (
    <div className="module-filter-card">
      <div className="module-toolbar">
        <strong style={{ fontSize: 14 }}>فیلتر اسناد مالی</strong>
        <span className="module-muted-note">جستجو، نوع، وضعیت و بازهٔ زمانی</span>
      </div>
      <SearchBar
        value={filters.search || ''}
        onChangeText={(search) => accounting.setFilters({ search })}
        placeholder="جستجوی کد، طرف حساب یا توضیح..."
      />
      <div className="accounting-filter-row">
        <Select
          label="نوع سند"
          value={filters.type || ''}
          options={DOCUMENT_TYPE_OPTIONS}
          placeholder="همه انواع"
          onChange={(type) =>
            accounting.setFilters({
              type: (type || undefined) as AccountingDocument['type'] | undefined,
            })
          }
        />
        <Select
          label="وضعیت سند"
          value={filters.status || ''}
          options={DOCUMENT_STATUS_OPTIONS}
          placeholder="همه وضعیت‌ها"
          onChange={(status) =>
            accounting.setFilters({
              status: (status || undefined) as AccountingDocument['status'] | undefined,
            })
          }
        />
      </div>
      <div className="accounting-filter-row">
        <TextField
          label="از تاریخ"
          value={filters.issued_from || ''}
          onChangeText={(issued_from) => accounting.setFilters({ issued_from })}
          placeholder="YYYY-MM-DD"
          error={fromError || rangeError}
        />
        <TextField
          label="تا تاریخ"
          value={filters.issued_to || ''}
          onChangeText={(issued_to) => accounting.setFilters({ issued_to })}
          placeholder="YYYY-MM-DD"
          error={toError || rangeError}
        />
      </div>
    </div>
  )
}

export function AccountingDocumentCard({
  document,
  onPress,
}: {
  document: AccountingDocument
  onPress: () => void
}) {
  const { tokens } = useTheme()
  return (
    <Card onPress={onPress}>
      <div className="entity-card">
        <span
          className="entity-icon"
          style={{
            background: 'color-mix(in srgb, var(--color-success) 11%, var(--color-surface))',
          }}
        >
          <FileText size={20} color={tokens.color.success} />
        </span>
        <div className="entity-copy">
          <div className="entity-title-row">
            <strong style={{ color: tokens.color.textPrimary }}>{document.code}</strong>
            <Badge
              label={DOCUMENT_STATUS_LABELS[document.status]}
              tone={
                document.status === 'confirmed'
                  ? 'success'
                  : document.status === 'cancelled'
                    ? 'danger'
                    : 'warning'
              }
            />
          </div>
          <span className="entity-subtitle" style={{ color: tokens.color.textSecondary }}>
            {document.counterparty_name}
          </span>
          <div className="entity-meta">
            <MoneyText amount={document.total.amount} currency={document.total.currency} />
            <PersianDateText value={document.issued_at} />
          </div>
          <span className="entity-caption" style={{ color: tokens.color.textTertiary }}>
            {DOCUMENT_TYPE_LABELS[document.type]}
          </span>
        </div>
      </div>
    </Card>
  )
}

export const InvoiceCard = AccountingDocumentCard

export function TransactionList({
  documents,
  onPress,
}: {
  documents: AccountingDocument[]
  onPress: (document: AccountingDocument) => void
}) {
  const { tokens } = useTheme()
  if (documents.length === 0) {
    return <EmptyState title="تراکنشی پیدا نشد" description="بازه یا فیلتر را تغییر دهید." />
  }
  return (
    <div className="accounting-transactions" aria-label="فهرست تراکنش‌های مالی">
      {documents.map((document) => (
        <Card key={document.id} onPress={() => onPress(document)}>
          <div className="entity-card">
            <span
              className="entity-icon"
              style={{
                background: 'color-mix(in srgb, var(--color-primary) 10%, var(--color-surface))',
              }}
            >
              <FileText size={18} color={tokens.color.primary} />
            </span>
            <div className="entity-copy">
              <div className="entity-title-row">
                <strong style={{ color: tokens.color.textPrimary }}>
                  {document.code} · {DOCUMENT_TYPE_LABELS[document.type]}
                </strong>
                <PersianDateText value={document.issued_at} />
              </div>
              <span className="entity-subtitle" style={{ color: tokens.color.textTertiary }}>
                {document.counterparty_name}
              </span>
              <MoneyText amount={document.total.amount} currency={document.total.currency} />
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

export function ReportTable({
  rows,
}: {
  rows: import('@superapp/accounting').AccountingReportRow[]
}) {
  return (
    <div className="accounting-table-wrap">
      <table className="accounting-table">
        <caption>گزارش تجمیعی اسناد مالی</caption>
        <thead>
          <tr>
            <th scope="col">نوع سند</th>
            <th scope="col">تعداد</th>
            <th scope="col">جمع مبلغ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.type}>
              <th scope="row">{DOCUMENT_TYPE_LABELS[row.type]}</th>
              <td>{row.count.toLocaleString('fa-IR')}</td>
              <td>
                <MoneyText amount={row.total.amount} currency={row.total.currency} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function AccountingDashboard({
  resource,
  onRetry,
}: {
  resource: AccountingResource<AccountingDashboard>
  onRetry: () => void
}) {
  const { tokens } = useTheme()
  return (
    <ResourceState resource={resource} onRetry={onRetry}>
      {(data) => (
        <div className="accounting-dashboard">
          <ModuleHero
            label="مانده فعلی"
            title={formatMoney(data.current_balance.amount)}
            description="جمع وضعیت مالی کسب‌وکار؛ همهٔ مبالغ از اسناد تأییدشده خوانده می‌شوند."
            icon={<Wallet />}
            stats={[
              {
                label: 'مبلغ قابل دریافت',
                value: formatMoney(data.total_receivable.amount),
              },
              {
                label: 'مبلغ قابل پرداخت',
                value: formatMoney(data.total_payable.amount),
              },
              {
                label: 'تعداد اسناد',
                value: data.documents_count.toLocaleString('fa-IR'),
              },
            ]}
          />

          <Card>
            <div className="module-section-title">
              <h3 style={{ color: tokens.color.textPrimary }}>
                <Scale size={17} /> مانده حساب‌ها
              </h3>
              <span>به‌روزرسانی خودکار از پلنت</span>
            </div>
            <div className="accounting-balances">
              {data.balances.map((balance) => (
                <div key={balance.account_id} className="accounting-balance-row">
                  <span
                    className="entity-icon"
                    style={{
                      background:
                        'color-mix(in srgb, var(--color-success) 10%, var(--color-surface))',
                    }}
                  >
                    <Wallet size={18} color={tokens.color.success} />
                  </span>
                  <div className="accounting-balance-copy">
                    <strong style={{ color: tokens.color.textPrimary }}>{balance.title}</strong>
                    <PersianDateText value={balance.updated_at} />
                  </div>
                  <MoneyText amount={balance.balance.amount} currency={balance.balance.currency} />
                </div>
              ))}
            </div>
          </Card>

          <div className="accounting-insight-grid">
            <div className="accounting-insight">
              <span className="accounting-insight-icon is-in">
                <ArrowDownLeft size={18} />
              </span>
              <div>
                <strong>دریافتنی‌ها</strong>
                <p>مبالغی که باید از مشتریان دریافت شود.</p>
              </div>
            </div>
            <div className="accounting-insight">
              <span className="accounting-insight-icon is-out">
                <ArrowUpRight size={18} />
              </span>
              <div>
                <strong>پرداختنی‌ها</strong>
                <p>تعهدهای مالی که در بازهٔ جاری سررسید می‌شوند.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </ResourceState>
  )
}

function DocumentList({ accounting }: { accounting: ReturnType<typeof useAccounting> }) {
  const { tokens } = useTheme()
  return (
    <div className="accounting-list" style={{ gap: tokens.spacing.md }}>
      <DocumentFilters accounting={accounting} />
      <ResourceState
        resource={accounting.documents}
        onRetry={() => void accounting.refreshDocuments()}
      >
        {(page) =>
          page.items.length === 0 ? (
            <EmptyState title="سندی پیدا نشد" description="بازه، نوع یا جستجو را تغییر دهید." />
          ) : (
            <InfiniteList
              items={page.items}
              keyExtractor={(document) => document.id}
              accessibilityLabel="فهرست اسناد مالی"
              renderItem={(document) => (
                <div className="accounting-item">
                  <AccountingDocumentCard
                    document={document}
                    onPress={() => void accounting.openDocument(document.id)}
                  />
                </div>
              )}
              hasMore={page.has_more}
              onEndReached={() => void accounting.loadMoreDocuments()}
            />
          )
        }
      </ResourceState>
      {accounting.documents.error && accounting.documents.data ? (
        <ErrorState
          message={accounting.documents.error}
          onRetry={() => void accounting.refreshDocuments()}
        />
      ) : null}
    </div>
  )
}

function FinancialReport({ accounting }: { accounting: ReturnType<typeof useAccounting> }) {
  const { tokens } = useTheme()
  return (
    <div className="accounting-report">
      <DocumentFilters accounting={accounting} />
      <ResourceState resource={accounting.report} onRetry={() => void accounting.refreshReport()}>
        {(report) => (
          <div className="accounting-report-content">
            <Card>
              <div className="module-toolbar">
                <strong style={{ color: tokens.color.textPrimary, fontSize: 14 }}>
                  گزارش تجمیعی
                </strong>
                <span className="module-muted-note">
                  <span>زمان تهیه گزارش</span> <PersianDateText value={report.generatedAt} />
                </span>
              </div>
              <ReportTable rows={report.rows} />
            </Card>
            <div className="module-section-title">
              <h3 style={{ color: tokens.color.textPrimary }}>آخرین تراکنش‌ها</h3>
              <span>نمایش سریع اسناد این گزارش</span>
            </div>
            <TransactionList
              documents={report.items}
              onPress={(document) => void accounting.openDocument(document.id)}
            />
          </div>
        )}
      </ResourceState>
    </div>
  )
}

function DocumentDetail({ document }: { document: AccountingDocument }) {
  const { tokens } = useTheme()
  return (
    <>
      <div className="detail-summary">
        <span className="detail-summary-icon">
          <FileText size={24} />
        </span>
        <div className="detail-summary-copy">
          <h2 style={{ color: tokens.color.textPrimary }}>{document.code}</h2>
          <span style={{ color: tokens.color.textSecondary }}>{document.counterparty_name}</span>
          <div className="detail-summary-meta">
            <Badge label={DOCUMENT_TYPE_LABELS[document.type]} tone="primary" />
            <Badge
              label={DOCUMENT_STATUS_LABELS[document.status]}
              tone={
                document.status === 'confirmed'
                  ? 'success'
                  : document.status === 'cancelled'
                    ? 'danger'
                    : 'warning'
              }
            />
          </div>
        </div>
        <strong className="detail-amount" style={{ color: tokens.color.textPrimary }}>
          <MoneyText amount={document.total.amount} currency={document.total.currency} />
        </strong>
      </div>
      <Card>
        <div className="accounting-detail">
          <div className="detail-meta-grid">
            <div>
              <span>تاریخ صدور</span>
              <strong>
                <PersianDateText value={document.issued_at} />
              </strong>
            </div>
            <div>
              <span>آخرین به‌روزرسانی</span>
              <strong>
                <PersianDateText value={document.updated_at} />
              </strong>
            </div>
          </div>
          <p style={{ color: tokens.color.textPrimary }}>{document.description}</p>
        </div>
      </Card>
    </>
  )
}

export function AccountingScreen({
  api,
  ownerId,
  accessToken,
  cache,
  isOnline = true,
  canRead,
}: AccountingScreenProps) {
  const { tokens } = useTheme()
  const [tab, setTab] = useState<'dashboard' | 'documents' | 'report'>('dashboard')
  const accounting = useAccounting({ api, ownerId, accessToken, cache, isOnline, enabled: canRead })
  const { refreshReport } = accounting
  const resource =
    tab === 'dashboard'
      ? accounting.dashboard
      : tab === 'documents'
        ? accounting.documents
        : accounting.report
  const refreshActive = () => {
    if (tab === 'dashboard') return accounting.refreshDashboard()
    if (tab === 'documents') return accounting.refreshDocuments()
    return accounting.refreshReport()
  }
  const retryDetail = () => {
    if (accounting.detail.id) void accounting.openDocument(accounting.detail.id)
  }

  useEffect(() => {
    if (tab === 'report') void refreshReport()
  }, [refreshReport, tab])

  if (!canRead) {
    return (
      <ErrorState
        title="دسترسی مالی مجاز نیست"
        message="مجوز accounting.read برای مشاهده داده‌های مالی لازم است."
      />
    )
  }

  if (accounting.detail.id) {
    return (
      <section
        className="accounting-screen module-page"
        style={{ gap: tokens.spacing.md }}
        aria-label="جزئیات سند مالی"
      >
        <div className="module-toolbar">
          <Button label="بازگشت به حسابداری" variant="secondary" onPress={accounting.closeDetail} />
          <Badge label="سند مالی" tone="neutral" />
        </div>
        <AccountingSyncStatus resource={accounting.detail} onRetry={retryDetail} />
        <OfflineBanner
          visible={!isOnline && accounting.detail.dataSource === 'cache'}
          onRetry={retryDetail}
        />
        {accounting.detail.status === 'loading' ? (
          <Skeleton width="100%" height={180} />
        ) : accounting.detail.status === 'error' ? (
          <ErrorState
            message={accounting.detail.error || 'دریافت سند مالی ناموفق بود.'}
            onRetry={retryDetail}
          />
        ) : accounting.detail.data ? (
          <DocumentDetail document={accounting.detail.data} />
        ) : (
          <EmptyState title="سندی پیدا نشد" />
        )}
      </section>
    )
  }

  return (
    <section
      className="accounting-screen module-page"
      style={{ gap: tokens.spacing.md }}
      aria-label="حسابداری فقط‌خواندنی"
    >
      <AccountingSyncStatus resource={resource} onRetry={() => void refreshActive()} />
      <OfflineBanner
        visible={!isOnline && resource.dataSource === 'cache'}
        onRetry={() => void refreshActive()}
      />
      <div className="module-tabs-bar accounting-tabs">
        <Tabs
          items={[
            { value: 'dashboard', label: 'داشبورد' },
            { value: 'documents', label: 'اسناد' },
            { value: 'report', label: 'گزارش' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <div className="module-tabs-actions">
          <span className="module-muted-note">داده مالی فقط‌خواندنی</span>
          <Badge label="بدون عملیات نوشتن" tone="neutral" />
          <Button
            label="به‌روزرسانی"
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={14} />}
            onPress={() => void refreshActive()}
          />
        </div>
      </div>
      {tab === 'dashboard' ? (
        <AccountingDashboard
          resource={accounting.dashboard}
          onRetry={() => void accounting.refreshDashboard()}
        />
      ) : tab === 'documents' ? (
        <DocumentList accounting={accounting} />
      ) : (
        <FinancialReport accounting={accounting} />
      )}
    </section>
  )
}
