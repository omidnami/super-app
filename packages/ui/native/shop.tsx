import { useState, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Text } from './text'
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right'
import ChevronLeft from 'lucide-react-native/icons/chevron-left'
import Eye from 'lucide-react-native/icons/eye'
import TrendingUp from 'lucide-react-native/icons/trending-up'
import Users from 'lucide-react-native/icons/users'
import ReceiptText from 'lucide-react-native/icons/receipt-text'
import RefreshCw from 'lucide-react-native/icons/refresh-cw'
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
import { mixColors } from '@superapp/design-tokens'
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
      <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
        {label}
      </Text>
      <Text style={{ ...tokens.typography.title, color: tokens.color.textPrimary, marginTop: 4 }}>
        {value}
      </Text>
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
    <Card onPress={onPress}>
      <View style={styles.rowBetween}>
        <Text style={{ ...tokens.typography.title, color: tokens.color.textPrimary }}>
          {order.code}
        </Text>
        <Badge label={ORDER_STATUS_LABELS[order.status]} tone="primary" />
      </View>
      <Text style={{ ...tokens.typography.body, color: tokens.color.textSecondary }}>
        {order.customer_name}
      </Text>
      <View style={styles.rowBetween}>
        <MoneyText amount={order.total.amount} currency={order.total.currency} />
        <PersianDateText value={order.created_at} />
      </View>
      <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
        {PAYMENT_STATUS_LABELS[order.payment_status]}
      </Text>
    </Card>
  )
}

export function ProductCard({ product, onPress }: { product: Product; onPress: () => void }) {
  const { tokens } = useTheme()
  return (
    <Card onPress={onPress}>
      <View style={styles.rowBetween}>
        <Text
          numberOfLines={2}
          style={{ ...tokens.typography.title, color: tokens.color.textPrimary, flex: 1 }}
        >
          {product.title}
        </Text>
        <InventoryBadge quantity={product.inventory_quantity} />
      </View>
      <View style={styles.rowBetween}>
        <MoneyText amount={product.price.amount} currency={product.price.currency} />
        <Badge label={PRODUCT_STATUS_LABELS[product.status]} />
      </View>
    </Card>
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
      <View style={{ gap: 12 }}>
        <Skeleton width="60%" height={24} />
        <Skeleton width="100%" height={80} />
        <Skeleton width="100%" height={80} />
      </View>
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
    <View style={{ gap: tokens.spacing.xs }}>
      <SyncStatusBar
        status={status}
        lastSyncedAt={resource.lastSyncedAt || undefined}
        onPress={onRetry}
      />
      {resource.dataSource === 'cache' ? <Badge label="داده قدیمی" tone="warning" /> : null}
    </View>
  )
}

function ShopPanelLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { tokens } = useTheme()
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.panelLink}>
      <Text style={[styles.panelLinkText, { color: tokens.color.primary }]}>{label}</Text>
      <ChevronLeft color={tokens.color.primary} size={14} />
    </Pressable>
  )
}

function ShopFeedRow({
  title,
  subtitle,
  badge,
  side,
  onPress,
}: {
  title: string
  subtitle: string
  badge?: ReactNode
  side: ReactNode
  onPress: () => void
}) {
  const { tokens } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.feedRow, { borderBottomColor: tokens.color.border }]}
    >
      <View style={styles.feedCopy}>
        <View style={styles.feedTitleRow}>
          <Text numberOfLines={1} style={[styles.feedTitle, { color: tokens.color.textPrimary }]}>
            {title}
          </Text>
          {badge}
        </View>
        <Text numberOfLines={1} style={[styles.feedSubtitle, { color: tokens.color.textTertiary }]}>
          {subtitle}
        </Text>
      </View>
      <View style={styles.feedSide}>{side}</View>
    </Pressable>
  )
}

function ShopDashboard({
  shop,
  onOpenSection,
}: {
  shop: ReturnType<typeof useShop>
  onOpenSection: (section: ShopOpsSection) => void
}) {
  const { tokens } = useTheme()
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
        <View style={{ gap: 12 }}>
          <ShopOpsGrid
            pendingOrders={data.pending_orders}
            lowStock={data.low_stock_products}
            onOpen={onOpenSection}
          />

          <View style={styles.kpiRow}>
            <View
              style={[
                styles.kpiCard,
                {
                  backgroundColor: mixColors(tokens.color.primary, tokens.color.surface, 0.93),
                  borderColor: mixColors(tokens.color.primary, tokens.color.surface, 0.82),
                },
              ]}
            >
              <View style={styles.kpiLabelRow}>
                <TrendingUp color={tokens.color.primary} size={12} />
                <Text style={[styles.kpiLabel, { color: tokens.color.textTertiary }]}>
                  فروش امروز
                </Text>
              </View>
              <Text numberOfLines={1} style={[styles.kpiValue, { color: tokens.color.primary }]}>
                {formatMoney(data.today_sales.amount)}
              </Text>
              <View style={styles.kpiTrendRow}>
                <ArrowUpRight color={tokens.color.success} size={11} />
                <Text style={[styles.kpiTrend, { color: tokens.color.success }]}>
                  {SHOP_DEMO_KPI.salesGrowth.toLocaleString('fa-IR')}٪
                </Text>
                <Text style={[styles.kpiCaption, { color: tokens.color.textTertiary }]}>
                  نسبت به دیروز
                </Text>
              </View>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: tokens.color.surface }]}>
              <View style={styles.kpiLabelRow}>
                <ReceiptText color={tokens.color.textTertiary} size={12} />
                <Text style={[styles.kpiLabel, { color: tokens.color.textTertiary }]}>
                  سفارش امروز
                </Text>
              </View>
              <Text style={[styles.kpiValue, { color: tokens.color.textPrimary }]}>
                {data.today_orders.toLocaleString('fa-IR')}
              </Text>
              <Text style={[styles.kpiCaption, { color: tokens.color.textTertiary }]}>
                {data.pending_orders.toLocaleString('fa-IR')} سفارش در انتظار بررسی
              </Text>
            </View>
          </View>

          <View style={styles.kpiRow}>
            <View style={[styles.kpiCard, { backgroundColor: tokens.color.surface }]}>
              <View style={styles.kpiLabelRow}>
                <Eye color={tokens.color.textTertiary} size={12} />
                <Text style={[styles.kpiLabel, { color: tokens.color.textTertiary }]}>
                  بازدید امروز
                </Text>
              </View>
              <Text style={[styles.kpiValue, { color: tokens.color.textPrimary }]}>
                {SHOP_DEMO_KPI.visits.toLocaleString('fa-IR')}
              </Text>
              <View style={styles.kpiTrendRow}>
                <ArrowUpRight color={tokens.color.success} size={11} />
                <Text style={[styles.kpiTrend, { color: tokens.color.success }]}>
                  {SHOP_DEMO_KPI.visitsGrowth.toLocaleString('fa-IR')}٪
                </Text>
                <Text style={[styles.kpiCaption, { color: tokens.color.textTertiary }]}>
                  نسبت به دیروز
                </Text>
              </View>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: tokens.color.surface }]}>
              <View style={styles.kpiLabelRow}>
                <Users color={tokens.color.textTertiary} size={12} />
                <Text style={[styles.kpiLabel, { color: tokens.color.textTertiary }]}>
                  افراد آنلاین
                </Text>
              </View>
              <Text style={[styles.kpiValue, { color: tokens.color.textPrimary }]}>
                {SHOP_DEMO_KPI.online.toLocaleString('fa-IR')}
              </Text>
              <View style={styles.kpiTrendRow}>
                <View style={[styles.liveDot, { backgroundColor: tokens.color.success }]} />
                <Text style={[styles.kpiCaption, { color: tokens.color.textTertiary }]}>
                  همین حالا در فروشگاه
                </Text>
              </View>
            </View>
          </View>

          <ModulePanel
            title="روند فروش"
            caption="فروش روزانه در ۷ روز گذشته"
            action={<ShopPanelLink label="گزارش کامل" onPress={() => onOpenSection('reports')} />}
          >
            <ShopSalesChart todayValue={data.today_sales.amount} />
          </ModulePanel>

          <ModulePanel title="مسیر قیف" caption="از بازدید تا خرید موفق">
            <ShopFunnelCard />
          </ModulePanel>

          <ShopSupportPanel onOpen={onOpenSection} />
          <ShopCartsPanel onOpenAll={() => onOpenSection('carts')} />
          <ShopCampaignsPanel onOpenAll={() => onOpenSection('campaigns')} />

          <ModulePanel
            title="آخرین سفارش‌ها"
            caption="برای دیدن جزئیات روی هر سفارش بزن"
            action={<ShopPanelLink label="همه سفارش‌ها" onPress={() => onOpenSection('orders')} />}
          >
            {ordersLoading ? (
              <View style={{ gap: 8 }}>
                <Skeleton width="100%" height={42} />
                <Skeleton width="100%" height={42} />
                <Skeleton width="100%" height={42} />
              </View>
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
              <View>
                {recentOrders.map((order) => (
                  <ShopFeedRow
                    key={order.id}
                    title={order.code}
                    badge={<Badge label={ORDER_STATUS_LABELS[order.status]} tone="primary" />}
                    subtitle={order.customer_name}
                    side={
                      <>
                        <MoneyText amount={order.total.amount} currency={order.total.currency} />
                        <PersianDateText value={order.created_at} />
                      </>
                    }
                    onPress={() => void shop.openOrder(order.id)}
                  />
                ))}
              </View>
            )}
          </ModulePanel>

          <ModulePanel
            title="کم‌موجودی"
            caption="محصولاتی که باید تأمین شوند"
            action={<ShopPanelLink label="همه محصولات" onPress={() => onOpenSection('products')} />}
          >
            {productsLoading ? (
              <View style={{ gap: 8 }}>
                <Skeleton width="100%" height={42} />
                <Skeleton width="100%" height={42} />
                <Skeleton width="100%" height={42} />
              </View>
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
              <View>
                {lowStockProducts.map((product) => (
                  <ShopFeedRow
                    key={product.id}
                    title={product.title}
                    badge={<InventoryBadge quantity={product.inventory_quantity} />}
                    subtitle={`${product.variants.length.toLocaleString('fa-IR')} تنوع`}
                    side={
                      <MoneyText amount={product.price.amount} currency={product.price.currency} />
                    }
                    onPress={() => void shop.openProduct(product.id)}
                  />
                ))}
              </View>
            )}
          </ModulePanel>

          <ShopPreviewNote>
            کارتابل، سبدها، کمپین‌ها و گزارش‌ها نمایشی‌اند؛ ثبت تغییرات به API نیاز دارد.
          </ShopPreviewNote>
        </View>
      )}
    </ResourceState>
  )
}

function OrderList({ shop }: { shop: ReturnType<typeof useShop> }) {
  const { tokens } = useTheme()
  return (
    <View style={{ gap: tokens.spacing.sm }}>
      <ModulePanel title="فیلتر سفارش‌ها" caption="جستجو بر اساس کد یا نام مشتری">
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
      </ModulePanel>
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
                <View style={{ marginBottom: tokens.spacing.sm }}>
                  <OrderCard order={order} onPress={() => void shop.openOrder(order.id)} />
                </View>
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
    </View>
  )
}

function ProductList({ shop }: { shop: ReturnType<typeof useShop> }) {
  const { tokens } = useTheme()
  return (
    <View style={{ gap: tokens.spacing.sm }}>
      <ModulePanel title="فیلتر محصولات" caption="نام یا شناسهٔ محصول را جستجو کن">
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
      </ModulePanel>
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
                <View style={{ marginBottom: tokens.spacing.sm }}>
                  <ProductCard
                    product={product}
                    onPress={() => void shop.openProduct(product.id)}
                  />
                </View>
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
    </View>
  )
}

function OrderDetail({ order }: { order: Order }) {
  const { tokens } = useTheme()
  const [status, setStatus] = useState<Order['status']>(order.status)
  const [savedStatus, setSavedStatus] = useState<Order['status'] | null>(null)
  const displayStatus = savedStatus ?? order.status
  return (
    <View style={{ gap: 12 }}>
      <Card>
        <View style={{ gap: tokens.spacing.sm }}>
          <Text style={{ ...tokens.typography.title, color: tokens.color.textPrimary }}>
            {order.code}
          </Text>
          <Text style={{ ...tokens.typography.body, color: tokens.color.textSecondary }}>
            {order.customer_name}
          </Text>
          <View style={styles.rowBetween}>
            <MoneyText amount={order.total.amount} currency={order.total.currency} />
            <Badge label={ORDER_STATUS_LABELS[displayStatus]} tone="primary" />
          </View>
          <Badge label={PAYMENT_STATUS_LABELS[order.payment_status]} />
          <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
            ثبت: {formatPersianDate(order.created_at)} · به‌روزرسانی:{' '}
            {formatPersianDate(order.updated_at)}
          </Text>
          {order.lines.map((line) => (
            <View key={`${line.product_id}-${line.variant_title}`} style={styles.line}>
              <Text style={{ ...tokens.typography.body, color: tokens.color.textPrimary }}>
                {line.title} · {line.variant_title}
              </Text>
              <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
                {line.quantity.toLocaleString('fa-IR')} ×{' '}
                {line.unit_price.amount.toLocaleString('fa-IR')} تومان
              </Text>
            </View>
          ))}
        </View>
      </Card>
      <Card>
        <View style={{ gap: tokens.spacing.sm }}>
          <Text style={{ ...tokens.typography.title, color: tokens.color.textPrimary }}>
            بررسی و تغییر وضعیت
          </Text>
          <Select
            label="وضعیت سفارش"
            value={status}
            options={ORDER_STATUS_OPTIONS}
            onChange={(value) => setStatus(value as Order['status'])}
          />
          <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
            {savedStatus
              ? `وضعیت به «${ORDER_STATUS_LABELS[savedStatus]}» تغییر کرد (پیش‌نمایش).`
              : 'تغییر وضعیت پس از اتصال API سفارش‌ها ثبت می‌شود.'}
          </Text>
          <Button
            label="ثبت وضعیت"
            disabled={status === displayStatus}
            onPress={() => setSavedStatus(status)}
          />
        </View>
      </Card>
    </View>
  )
}

function ProductDetail({ product }: { product: Product }) {
  const { tokens } = useTheme()
  return (
    <Card>
      <View style={{ gap: tokens.spacing.sm }}>
        <Text style={{ ...tokens.typography.title, color: tokens.color.textPrimary }}>
          {product.title}
        </Text>
        <View style={styles.rowBetween}>
          <MoneyText amount={product.price.amount} currency={product.price.currency} />
          <InventoryBadge quantity={product.inventory_quantity} />
        </View>
        <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
          {product.slug} · به‌روزرسانی {formatPersianDate(product.updated_at)}
        </Text>
        {product.variants.map((variant) => (
          <View key={variant.id} style={styles.line}>
            <Text style={{ ...tokens.typography.body, color: tokens.color.textPrimary }}>
              {variant.title}
            </Text>
            <MoneyText amount={variant.price.amount} currency={variant.price.currency} />
            <Text style={{ ...tokens.typography.caption, color: tokens.color.textTertiary }}>
              {variant.sku} · {variant.inventory_quantity.toLocaleString('fa-IR')} عدد
            </Text>
          </View>
        ))}
      </View>
    </Card>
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
  const scroll = (content: ReactNode) => (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ gap: tokens.spacing.md, paddingBottom: 28 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {content}
    </ScrollView>
  )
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
    return scroll(
      <View style={{ gap: tokens.spacing.md }}>
        <View style={styles.rowBetween}>
          <Button label="بازگشت به فروشگاه" variant="secondary" onPress={shop.closeDetail} />
          <Badge
            label={shop.detail.kind === 'order' ? 'پیش‌نمایش وضعیت' : 'جزئیات محصول'}
            tone="neutral"
          />
        </View>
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
      </View>,
    )
  }

  if (section === 'tickets') return scroll(<ShopTicketsScreen onBack={backToShop} />)
  if (section === 'questions') return scroll(<ShopQuestionsScreen onBack={backToShop} />)
  if (section === 'requests') return scroll(<ShopRequestsScreen onBack={backToShop} />)
  if (section === 'carts') return scroll(<ShopCartsScreen onBack={backToShop} />)
  if (section === 'campaigns') return scroll(<ShopCampaignsScreen onBack={backToShop} />)
  if (section === 'reports') {
    return scroll(<ShopReportsScreen dashboard={shop.dashboard.data} onBack={backToShop} />)
  }

  return scroll(
    <View style={{ gap: tokens.spacing.md }}>
      <ShopSyncStatus resource={resource} onRetry={() => void shop.refreshAll()} />
      <OfflineBanner
        visible={!isOnline && resource.dataSource === 'cache'}
        onRetry={() => void shop.refreshAll()}
      />
      <View style={styles.rowBetween}>
        <Badge label="پیش‌نمایش عملیات" tone="neutral" />
        <Button
          label="به‌روزرسانی"
          variant="secondary"
          size="sm"
          icon={<RefreshCw color={tokens.color.textPrimary} size={14} />}
          onPress={() => void shop.refreshAll()}
        />
      </View>
      <Tabs
        items={[
          { value: 'dashboard', label: 'داشبورد' },
          { value: 'orders', label: 'سفارش‌ها' },
          { value: 'products', label: 'محصولات' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'dashboard' ? (
        <ShopDashboard shop={shop} onOpenSection={openSection} />
      ) : tab === 'orders' ? (
        <OrderList shop={shop} />
      ) : (
        <ProductList shop={shop} />
      )}
    </View>,
  )
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  metrics: { gap: 10 },
  metricWide: { width: '100%' },
  metricRow: { flexDirection: 'row', gap: 8 },
  metricItem: { flex: 1 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: {
    flex: 1,
    gap: 3,
    minWidth: 0,
    padding: 12,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 18,
  },
  kpiLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kpiLabel: { fontSize: 10, fontWeight: '600', textAlign: 'right' },
  kpiValue: { fontSize: 18, fontWeight: '800', textAlign: 'right' },
  kpiCaption: { fontSize: 9, textAlign: 'right' },
  kpiTrendRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 2 },
  kpiTrend: { fontSize: 9, fontWeight: '800' },
  liveDot: { width: 6, height: 6, borderRadius: 999 },
  panelLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  panelLinkText: { fontSize: 10, fontWeight: '700' },
  feedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 52,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  feedCopy: { flex: 1, gap: 2, minWidth: 0 },
  feedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  feedTitle: { flexShrink: 1, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  feedSubtitle: { fontSize: 10, textAlign: 'right' },
  feedSide: { alignItems: 'flex-end', flexShrink: 0, gap: 2 },
  line: { gap: 4, paddingTop: 8 },
})
