import { useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  Eye,
  Package,
  ReceiptText,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react'
import type { ShopApi } from '@superapp/api-client'
import type { Order, Product } from '@superapp/chat-contracts'
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_LABELS,
  PRODUCT_STATUS_LABELS,
  PRODUCT_STATUS_OPTIONS,
  useShop,
  type ShopCache,
  type ShopResource,
} from '@superapp/shop'
import { useTheme } from '@superapp/theme'
import { formatMoney, formatPersianDate } from '../src/format'
import {
  Badge,
  Button,
  Card,
  MoneyText,
  PersianDateText,
  SearchBar,
  Select,
  Tabs,
} from './primitives'
import { EmptyState, ErrorState, OfflineBanner, Skeleton, SyncStatusBar } from './feedback'
import { InfiniteList } from './lists'
import { ModulePanel } from './module'
import {
  ShopCampaignsPanel,
  ShopCampaignsScreen,
  ShopCartsPanel,
  ShopCartsScreen,
  ShopFunnelCard,
  ShopOpsGrid,
  ShopPreviewNote,
  ShopQuestionsScreen,
  ShopReportsScreen,
  ShopRequestsScreen,
  ShopSalesChart,
  ShopSupportPanel,
  ShopTicketsScreen,
  type ShopOpsSection,
} from './shop-ops'
import { SHOP_DEMO_KPI } from '../src/shop-demo'

export interface ShopScreenProps {
  api: ShopApi
  ownerId: string
  accessToken?: string
  cache?: ShopCache
  isOnline?: boolean
  canRead: boolean
}

export function MetricCard({ label, value }: { label: string; value: ReactNode }) {
  const { tokens } = useTheme()
  return (
    <Card>
      <span className="shop-metric-label" style={{ color: tokens.color.textTertiary }}>
        {label}
      </span>
      <strong style={{ color: tokens.color.textPrimary }}>{value}</strong>
    </Card>
  )
}

export function InventoryBadge({ quantity }: { quantity: number }) {
  return (
    <Badge
      label={`موجودی: ${quantity.toLocaleString('fa-IR')}`}
      tone={quantity <= 3 ? 'danger' : quantity <= 5 ? 'warning' : 'success'}
    />
  )
}

export function OrderCard({ order, onPress }: { order: Order; onPress: () => void }) {
  const { tokens } = useTheme()
  return (
    <button type="button" className="shop-row" onClick={onPress}>
      <span
        className="shop-row-icon"
        style={{ background: 'color-mix(in srgb, var(--color-info) 11%, var(--color-surface))' }}
      >
        <ReceiptText size={20} color={tokens.color.info} />
      </span>
      <span className="shop-row-copy">
        <span className="shop-row-title">
          <strong style={{ color: tokens.color.textPrimary }}>{order.code}</strong>
          <Badge label={ORDER_STATUS_LABELS[order.status]} tone="primary" />
        </span>
        <span className="shop-row-subtitle" style={{ color: tokens.color.textSecondary }}>
          {order.customer_name}
        </span>
        <span className="shop-row-meta">
          <MoneyText amount={order.total.amount} currency={order.total.currency} />
          <PersianDateText value={order.created_at} />
        </span>
        <span className="shop-row-caption" style={{ color: tokens.color.textTertiary }}>
          {PAYMENT_STATUS_LABELS[order.payment_status]} ·{' '}
          {order.lines.length.toLocaleString('fa-IR')} قلم
        </span>
      </span>
    </button>
  )
}

export function ProductCard({ product, onPress }: { product: Product; onPress: () => void }) {
  const { tokens } = useTheme()
  return (
    <button type="button" className="shop-row" onClick={onPress}>
      <span
        className="shop-row-icon"
        style={{
          background: 'color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))',
        }}
      >
        <Package size={20} color={tokens.color.warning} />
      </span>
      <span className="shop-row-copy">
        <span className="shop-row-title">
          <strong style={{ color: tokens.color.textPrimary }}>{product.title}</strong>
          <InventoryBadge quantity={product.inventory_quantity} />
        </span>
        <span className="shop-row-meta">
          <MoneyText amount={product.price.amount} currency={product.price.currency} />
          <Badge label={PRODUCT_STATUS_LABELS[product.status]} />
        </span>
        <span className="shop-row-caption" style={{ color: tokens.color.textTertiary }}>
          {product.variants.length.toLocaleString('fa-IR')} تنوع · به‌روزرسانی{' '}
          {formatPersianDate(product.updated_at)}
        </span>
      </span>
    </button>
  )
}

function ResourceState<T>({
  resource,
  onRetry,
  children,
}: {
  resource: ShopResource<T>
  onRetry: () => void
  children: (data: T) => ReactNode
}) {
  if (resource.status === 'loading' || resource.status === 'idle') {
    return (
      <div className="shop-loading">
        <Skeleton width="60%" height={24} />
        <Skeleton width="100%" height={80} />
        <Skeleton width="100%" height={80} />
      </div>
    )
  }
  if (resource.status === 'error') {
    return <ErrorState message={resource.error || 'دریافت داده ناموفق بود.'} onRetry={onRetry} />
  }
  if (!resource.data) return null
  return <>{children(resource.data)}</>
}

function ShopSyncStatus({
  resource,
  onRetry,
}: {
  resource: ShopResource<unknown>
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
    <div className="shop-sync" style={{ gap: tokens.spacing.xs }}>
      <SyncStatusBar
        status={status}
        lastSyncedAt={resource.lastSyncedAt || undefined}
        onPress={onRetry}
      />
      {resource.dataSource === 'cache' ? <Badge label="داده قدیمی" tone="warning" /> : null}
    </div>
  )
}

function ShopDashboard({
  shop,
  onOpenSection,
}: {
  shop: ReturnType<typeof useShop>
  onOpenSection: (section: ShopOpsSection) => void
}) {
  const recentOrders = shop.orders.data?.items.slice(0, 4) ?? []
  const lowStockProducts = (shop.products.data?.items ?? [])
    .filter((product) => product.inventory_quantity <= 5)
    .sort((left, right) => left.inventory_quantity - right.inventory_quantity)
    .slice(0, 4)
  const ordersLoading = shop.orders.status === 'loading' || shop.orders.status === 'idle'
  const productsLoading = shop.products.status === 'loading' || shop.products.status === 'idle'

  return (
    <ResourceState resource={shop.dashboard} onRetry={() => void shop.refreshDashboard()}>
      {(data) => (
        <div className="shop-dashboard-stack">
          <ShopOpsGrid
            pendingOrders={data.pending_orders}
            lowStock={data.low_stock_products}
            onOpen={onOpenSection}
          />

          <div className="shop-kpi-grid" aria-label="خلاصه فروش">
            <article className="shop-kpi shop-kpi-primary">
              <span className="shop-kpi-label">
                <TrendingUp size={12} /> فروش امروز
              </span>
              <strong className="shop-kpi-value">{formatMoney(data.today_sales.amount)}</strong>
              <span className="shop-kpi-caption">
                <span className="shop-kpi-trend">
                  <ArrowUpRight size={11} />
                  {SHOP_DEMO_KPI.salesGrowth.toLocaleString('fa-IR')}٪
                </span>
                نسبت به دیروز
              </span>
            </article>
            <article className="shop-kpi">
              <span className="shop-kpi-label">
                <ReceiptText size={12} /> سفارش امروز
              </span>
              <strong className="shop-kpi-value">
                {data.today_orders.toLocaleString('fa-IR')}
              </strong>
              <span className="shop-kpi-caption">
                {data.pending_orders.toLocaleString('fa-IR')} سفارش در انتظار بررسی
              </span>
            </article>
            <article className="shop-kpi">
              <span className="shop-kpi-label">
                <Eye size={12} /> بازدید امروز
              </span>
              <strong className="shop-kpi-value">
                {SHOP_DEMO_KPI.visits.toLocaleString('fa-IR')}
              </strong>
              <span className="shop-kpi-caption">
                <span className="shop-kpi-trend">
                  <ArrowUpRight size={11} />
                  {SHOP_DEMO_KPI.visitsGrowth.toLocaleString('fa-IR')}٪
                </span>
                نسبت به دیروز
              </span>
            </article>
            <article className="shop-kpi">
              <span className="shop-kpi-label">
                <Users size={12} /> افراد آنلاین
              </span>
              <strong className="shop-kpi-value">
                {SHOP_DEMO_KPI.online.toLocaleString('fa-IR')}
              </strong>
              <span className="shop-kpi-caption">
                <i className="shop-live-dot" /> همین حالا در فروشگاه
              </span>
            </article>
          </div>

          <div className="shop-dashboard-grid">
            <ModulePanel
              title="روند فروش"
              caption="فروش روزانه در ۷ روز گذشته"
              action={
                <button
                  type="button"
                  className="shop-panel-link"
                  onClick={() => onOpenSection('reports')}
                >
                  گزارش کامل
                  <ChevronLeft size={14} />
                </button>
              }
            >
              <ShopSalesChart todayValue={data.today_sales.amount} />
            </ModulePanel>
            <ModulePanel title="مسیر قیف" caption="از بازدید تا خرید موفق">
              <ShopFunnelCard />
            </ModulePanel>
          </div>

          <ShopSupportPanel onOpen={onOpenSection} />

          <div className="shop-dashboard-grid">
            <ShopCartsPanel onOpenAll={() => onOpenSection('carts')} />
            <ShopCampaignsPanel onOpenAll={() => onOpenSection('campaigns')} />
          </div>

          <div className="shop-dashboard-grid">
            <ModulePanel
              title="آخرین سفارش‌ها"
              caption="برای دیدن جزئیات روی هر سفارش بزن"
              action={
                <button
                  type="button"
                  className="shop-panel-link"
                  onClick={() => onOpenSection('orders')}
                >
                  همه سفارش‌ها
                  <ChevronLeft size={14} />
                </button>
              }
            >
              {ordersLoading ? (
                <div className="shop-feed-skeleton" aria-hidden="true">
                  <Skeleton width="100%" height={42} />
                  <Skeleton width="100%" height={42} />
                  <Skeleton width="100%" height={42} />
                </div>
              ) : shop.orders.status === 'error' ? (
                <EmptyState
                  title="دریافت سفارش‌ها ناموفق بود"
                  description={shop.orders.error || undefined}
                  actionLabel="تلاش دوباره"
                  onAction={() => void shop.refreshOrders()}
                />
              ) : recentOrders.length === 0 ? (
                <EmptyState
                  title="سفارشی ثبت نشده"
                  description="سفارش‌های جدید اینجا نمایش داده می‌شوند."
                />
              ) : (
                <div className="shop-feed">
                  {recentOrders.map((order) => (
                    <button
                      type="button"
                      key={order.id}
                      className="shop-feed-row"
                      onClick={() => void shop.openOrder(order.id)}
                    >
                      <span className="shop-feed-copy">
                        <span className="shop-feed-title">
                          <strong>{order.code}</strong>
                          <Badge label={ORDER_STATUS_LABELS[order.status]} tone="primary" />
                        </span>
                        <span className="shop-feed-subtitle">{order.customer_name}</span>
                      </span>
                      <span className="shop-feed-side">
                        <MoneyText amount={order.total.amount} currency={order.total.currency} />
                        <PersianDateText value={order.created_at} />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </ModulePanel>

            <ModulePanel
              title="کم‌موجودی"
              caption="محصولاتی که باید تأمین شوند"
              action={
                <button
                  type="button"
                  className="shop-panel-link"
                  onClick={() => onOpenSection('products')}
                >
                  همه محصولات
                  <ChevronLeft size={14} />
                </button>
              }
            >
              {productsLoading ? (
                <div className="shop-feed-skeleton" aria-hidden="true">
                  <Skeleton width="100%" height={42} />
                  <Skeleton width="100%" height={42} />
                  <Skeleton width="100%" height={42} />
                </div>
              ) : shop.products.status === 'error' ? (
                <EmptyState
                  title="دریافت محصولات ناموفق بود"
                  description={shop.products.error || undefined}
                  actionLabel="تلاش دوباره"
                  onAction={() => void shop.refreshProducts()}
                />
              ) : lowStockProducts.length === 0 ? (
                <EmptyState
                  title="موجودی همه محصولات کافی است"
                  description="محصولی با موجودی کمتر از ۵ عدد وجود ندارد."
                />
              ) : (
                <div className="shop-feed">
                  {lowStockProducts.map((product) => (
                    <button
                      type="button"
                      key={product.id}
                      className="shop-feed-row"
                      onClick={() => void shop.openProduct(product.id)}
                    >
                      <span className="shop-feed-copy">
                        <span className="shop-feed-title">
                          <strong>{product.title}</strong>
                          <InventoryBadge quantity={product.inventory_quantity} />
                        </span>
                        <span className="shop-feed-subtitle">
                          {product.variants.length.toLocaleString('fa-IR')} تنوع
                        </span>
                      </span>
                      <span className="shop-feed-side">
                        <MoneyText
                          amount={product.price.amount}
                          currency={product.price.currency}
                        />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </ModulePanel>
          </div>

          <ShopPreviewNote>
            کارتابل، سبدها، کمپین‌ها و گزارش‌ها نمایشی‌اند؛ ثبت تغییرات به API نیاز دارد.
          </ShopPreviewNote>
        </div>
      )}
    </ResourceState>
  )
}

function OrderList({ shop }: { shop: ReturnType<typeof useShop> }) {
  const { tokens } = useTheme()
  return (
    <div className="shop-list" style={{ gap: tokens.spacing.md }}>
      <div className="module-filter-card">
        <div className="module-toolbar">
          <strong style={{ color: tokens.color.textPrimary, fontSize: 14 }}>فیلتر سفارش‌ها</strong>
          <span style={{ color: tokens.color.textTertiary, fontSize: 10 }}>
            جستجو بر اساس کد یا نام مشتری
          </span>
        </div>
        <SearchBar
          value={shop.orderFilters.search || ''}
          onChangeText={(search) => shop.setOrderFilters({ search })}
          placeholder="جستجوی کد یا مشتری..."
        />
        <Select
          label="وضعیت سفارش"
          value={shop.orderFilters.status || ''}
          options={ORDER_STATUS_OPTIONS}
          placeholder="همه وضعیت‌ها"
          onChange={(status) =>
            shop.setOrderFilters({ status: (status || undefined) as Order['status'] | undefined })
          }
        />
      </div>
      <ResourceState resource={shop.orders} onRetry={() => void shop.refreshOrders()}>
        {(page) =>
          page.items.length === 0 ? (
            <EmptyState title="سفارشی پیدا نشد" description="فیلتر یا جستجو را تغییر دهید." />
          ) : (
            <InfiniteList
              items={page.items}
              keyExtractor={(order) => order.id}
              accessibilityLabel="فهرست سفارش‌ها"
              renderItem={(order) => (
                <div className="shop-item">
                  <OrderCard order={order} onPress={() => void shop.openOrder(order.id)} />
                </div>
              )}
              hasMore={page.has_more}
              onEndReached={() => void shop.loadMoreOrders()}
            />
          )
        }
      </ResourceState>
      {shop.orders.error && shop.orders.data ? (
        <ErrorState message={shop.orders.error} onRetry={() => void shop.refreshOrders()} />
      ) : null}
    </div>
  )
}

function ProductList({ shop }: { shop: ReturnType<typeof useShop> }) {
  const { tokens } = useTheme()
  return (
    <div className="shop-list" style={{ gap: tokens.spacing.md }}>
      <div className="module-filter-card">
        <div className="module-toolbar">
          <strong style={{ color: tokens.color.textPrimary, fontSize: 14 }}>فیلتر محصولات</strong>
          <span style={{ color: tokens.color.textTertiary, fontSize: 10 }}>
            نام یا شناسهٔ محصول را جستجو کن
          </span>
        </div>
        <SearchBar
          value={shop.productFilters.search || ''}
          onChangeText={(search) => shop.setProductFilters({ search })}
          placeholder="جستجوی نام یا Slug..."
        />
        <Select
          label="وضعیت محصول"
          value={shop.productFilters.status || ''}
          options={PRODUCT_STATUS_OPTIONS}
          placeholder="همه وضعیت‌ها"
          onChange={(status) =>
            shop.setProductFilters({
              status: (status || undefined) as Product['status'] | undefined,
            })
          }
        />
      </div>
      <ResourceState resource={shop.products} onRetry={() => void shop.refreshProducts()}>
        {(page) =>
          page.items.length === 0 ? (
            <EmptyState title="محصولی پیدا نشد" description="فیلتر یا جستجو را تغییر دهید." />
          ) : (
            <InfiniteList
              items={page.items}
              keyExtractor={(product) => product.id}
              accessibilityLabel="فهرست محصولات"
              renderItem={(product) => (
                <div className="shop-item">
                  <ProductCard
                    product={product}
                    onPress={() => void shop.openProduct(product.id)}
                  />
                </div>
              )}
              hasMore={page.has_more}
              onEndReached={() => void shop.loadMoreProducts()}
            />
          )
        }
      </ResourceState>
      {shop.products.error && shop.products.data ? (
        <ErrorState message={shop.products.error} onRetry={() => void shop.refreshProducts()} />
      ) : null}
    </div>
  )
}

function OrderDetail({ order }: { order: Order }) {
  const { tokens } = useTheme()
  const [status, setStatus] = useState<Order['status']>(order.status)
  const [savedStatus, setSavedStatus] = useState<Order['status'] | null>(null)
  const displayStatus = savedStatus ?? order.status
  return (
    <>
      <div className="detail-summary">
        <span className="detail-summary-icon">
          <ReceiptText size={24} />
        </span>
        <div className="detail-summary-copy">
          <h2 style={{ color: tokens.color.textPrimary }}>{order.code}</h2>
          <span style={{ color: tokens.color.textSecondary }}>{order.customer_name}</span>
          <div className="detail-summary-meta">
            <Badge label={ORDER_STATUS_LABELS[displayStatus]} tone="primary" />
            <Badge label={PAYMENT_STATUS_LABELS[order.payment_status]} />
          </div>
        </div>
        <strong className="detail-amount" style={{ color: tokens.color.textPrimary }}>
          <MoneyText amount={order.total.amount} currency={order.total.currency} />
        </strong>
      </div>
      <Card>
        <div className="shop-detail">
          <div className="detail-meta-grid">
            <div>
              <span>ثبت سفارش</span>
              <strong>{formatPersianDate(order.created_at)}</strong>
            </div>
            <div>
              <span>آخرین به‌روزرسانی</span>
              <strong>{formatPersianDate(order.updated_at)}</strong>
            </div>
            <div>
              <span>تعداد اقلام</span>
              <strong>{order.lines.length.toLocaleString('fa-IR')} قلم</strong>
            </div>
          </div>
          {order.lines.map((line) => (
            <div key={`${line.product_id}-${line.variant_title}`} className="shop-line">
              <strong style={{ color: tokens.color.textPrimary }}>
                {line.title} · {line.variant_title}
              </strong>
              <span style={{ color: tokens.color.textTertiary }}>
                {line.quantity.toLocaleString('fa-IR')} ×{' '}
                {line.unit_price.amount.toLocaleString('fa-IR')} تومان
              </span>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <div className="shop-detail">
          <strong style={{ color: tokens.color.textPrimary }}>بررسی و تغییر وضعیت</strong>
          <Select
            label="وضعیت سفارش"
            value={status}
            options={ORDER_STATUS_OPTIONS}
            onChange={(value) => setStatus(value as Order['status'])}
          />
          <div className="shop-detail-actions">
            <span style={{ color: tokens.color.textTertiary }}>
              {savedStatus
                ? `وضعیت به «${ORDER_STATUS_LABELS[savedStatus]}» تغییر کرد (پیش‌نمایش).`
                : 'تغییر وضعیت پس از اتصال API سفارش‌ها ثبت می‌شود.'}
            </span>
            <Button
              label="ثبت وضعیت"
              disabled={status === displayStatus}
              onPress={() => setSavedStatus(status)}
            />
          </div>
        </div>
      </Card>
    </>
  )
}

function ProductDetail({ product }: { product: Product }) {
  const { tokens } = useTheme()
  return (
    <>
      <div className="detail-summary">
        <span className="detail-summary-icon">
          <Package size={24} />
        </span>
        <div className="detail-summary-copy">
          <h2 style={{ color: tokens.color.textPrimary }}>{product.title}</h2>
          <span style={{ color: tokens.color.textSecondary }}>{product.slug}</span>
          <div className="detail-summary-meta">
            <Badge label={PRODUCT_STATUS_LABELS[product.status]} />
            <InventoryBadge quantity={product.inventory_quantity} />
          </div>
        </div>
        <strong className="detail-amount" style={{ color: tokens.color.textPrimary }}>
          <MoneyText amount={product.price.amount} currency={product.price.currency} />
        </strong>
      </div>
      <Card>
        <div className="shop-detail">
          <span className="shop-caption" style={{ color: tokens.color.textTertiary }}>
            به‌روزرسانی {formatPersianDate(product.updated_at)}
          </span>
          {product.variants.map((variant) => (
            <div key={variant.id} className="shop-line">
              <strong style={{ color: tokens.color.textPrimary }}>{variant.title}</strong>
              <MoneyText amount={variant.price.amount} currency={variant.price.currency} />
              <span style={{ color: tokens.color.textTertiary }}>
                {variant.sku} · {variant.inventory_quantity.toLocaleString('fa-IR')} عدد
              </span>
            </div>
          ))}
        </div>
      </Card>
    </>
  )
}

export function ShopScreen({
  api,
  ownerId,
  accessToken,
  cache,
  isOnline = true,
  canRead,
}: ShopScreenProps) {
  const { tokens } = useTheme()
  const [tab, setTab] = useState<'dashboard' | 'orders' | 'products'>('dashboard')
  const [section, setSection] = useState<ShopOpsSection | null>(null)
  const shop = useShop({ api, ownerId, accessToken, cache, isOnline, enabled: canRead })
  const resource =
    tab === 'dashboard' ? shop.dashboard : tab === 'orders' ? shop.orders : shop.products
  const openSection = (next: ShopOpsSection) => {
    if (next === 'orders') {
      setTab('orders')
      setSection(null)
      return
    }
    if (next === 'products') {
      setTab('products')
      setSection(null)
      return
    }
    setSection(next)
  }
  const backToShop = () => setSection(null)
  const retryDetail = () => {
    if (shop.detail.kind === 'order' && shop.detail.id) void shop.openOrder(shop.detail.id)
    if (shop.detail.kind === 'product' && shop.detail.id) void shop.openProduct(shop.detail.id)
  }

  if (!canRead) {
    return (
      <ErrorState title="دسترسی مجاز نیست" message="مجوز shop.read برای مشاهده فروشگاه لازم است." />
    )
  }

  if (shop.detail.kind) {
    return (
      <section
        className="shop-screen module-page"
        style={{ gap: tokens.spacing.md }}
        aria-label="جزئیات فروشگاه"
      >
        <div className="module-toolbar">
          <Button label="بازگشت به فروشگاه" variant="secondary" onPress={shop.closeDetail} />
          <Badge
            label={shop.detail.kind === 'order' ? 'پیش‌نمایش وضعیت' : 'جزئیات محصول'}
            tone="neutral"
          />
        </div>
        <ShopSyncStatus resource={shop.detail} onRetry={retryDetail} />
        <OfflineBanner
          visible={!isOnline && shop.detail.dataSource === 'cache'}
          onRetry={retryDetail}
        />
        {shop.detail.status === 'loading' ? (
          <Skeleton width="100%" height={180} />
        ) : shop.detail.status === 'error' ? (
          <ErrorState message={shop.detail.error || 'دریافت جزئیات ناموفق بود.'} />
        ) : shop.detail.kind === 'order' && shop.detail.data ? (
          <OrderDetail order={shop.detail.data as Order} />
        ) : shop.detail.kind === 'product' && shop.detail.data ? (
          <ProductDetail product={shop.detail.data as Product} />
        ) : (
          <EmptyState title="موردی پیدا نشد" />
        )}
      </section>
    )
  }

  if (section === 'tickets') return <ShopTicketsScreen onBack={backToShop} />
  if (section === 'questions') return <ShopQuestionsScreen onBack={backToShop} />
  if (section === 'requests') return <ShopRequestsScreen onBack={backToShop} />
  if (section === 'carts') return <ShopCartsScreen onBack={backToShop} />
  if (section === 'campaigns') return <ShopCampaignsScreen onBack={backToShop} />
  if (section === 'reports') {
    return <ShopReportsScreen dashboard={shop.dashboard.data} onBack={backToShop} />
  }

  return (
    <section
      className="shop-screen module-page"
      style={{ gap: tokens.spacing.md }}
      aria-label="مرکز عملیات فروشگاه"
    >
      <ShopSyncStatus resource={resource} onRetry={() => void shop.refreshAll()} />
      <OfflineBanner
        visible={!isOnline && resource.dataSource === 'cache'}
        onRetry={() => void shop.refreshAll()}
      />
      <div className="module-tabs-bar shop-tabs">
        <Tabs
          items={[
            { value: 'dashboard', label: 'داشبورد' },
            { value: 'orders', label: 'سفارش‌ها' },
            { value: 'products', label: 'محصولات' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <div className="module-tabs-actions">
          <Badge label="پیش‌نمایش عملیات" tone="neutral" />
          <Button
            label="به‌روزرسانی"
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={14} />}
            onPress={() => void shop.refreshAll()}
          />
        </div>
      </div>
      {tab === 'dashboard' ? (
        <ShopDashboard shop={shop} onOpenSection={openSection} />
      ) : tab === 'orders' ? (
        <OrderList shop={shop} />
      ) : (
        <ProductList shop={shop} />
      )}
    </section>
  )
}
