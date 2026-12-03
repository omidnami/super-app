import { createConfiguredAdminNotificationApi } from '@superapp/api-client'

export const notificationApi = createConfiguredAdminNotificationApi(
  process.env.EXPO_PUBLIC_PLANET_API_URL,
)
